import * as vscode from 'vscode';
import * as path from 'path';
import { getResourceTypesCatalog } from '../config/configLoader';
import type { ResourceCategory, ResourceEntry, ResourceFileType, ResourceAliasConfig } from './types';
import {
  addEntry,
  defaultPropertiesForType,
  ensureResourcesManifest,
  loadManifestFile,
  removeEntry,
  suggestEntryName,
} from './resourceManager';
import { setResourceSelection, manifestUriFromRef, type ResourceItemRef, type ResourceSelection } from './selection';

export type ResourceProtocol = 'CAN' | 'LIN' | 'UDS' | 'XCP' | 'SOMEIP' | 'DDS';

export const PROTOCOL_TO_FILE: Record<ResourceProtocol, ResourceFileType> = {
  CAN: 'dbc',
  LIN: 'ldf',
  UDS: 'odx',
  XCP: 'a2l',
  SOMEIP: 'someip',
  DDS: 'dds',
};

export const PROTOCOL_EXTENSIONS: Record<ResourceProtocol, string[]> = {
  CAN: ['dbc'],
  LIN: ['ldf'],
  UDS: ['odx', 'xml'],
  XCP: ['a2l'],
  SOMEIP: ['arxml', 'json', 'xml'],
  DDS: ['xml', 'idl', 'json'],
};

export function emptyIndexForType(type: ResourceFileType): object {
  switch (type) {
    case 'dbc':
      return { messages: [] };
    case 'ldf':
      return { frames: [] };
    case 'odx':
      return { services: [], dids: [], dtcs: [], routines: [] };
    case 'a2l':
      return { characteristics: [], measurements: [] };
    case 'someip':
      return { services: [], events: [], fields: [] };
    case 'dds':
      return { topics: [], types: [] };
    default:
      return {};
  }
}

export async function commandAddResource(): Promise<ResourceSelection | null> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    void vscode.window.showWarningMessage('请先打开工作区文件夹');
    return null;
  }

  const catalog = getResourceTypesCatalog();
  const categoryPick = await vscode.window.showQuickPick(
    catalog.categories.map((c) => ({
      label: c.label,
      description: c.description,
      category: c.id as ResourceCategory,
    })),
    { placeHolder: '选择资源类别' }
  );
  if (!categoryPick) {
    return null;
  }

  const typePick = await vscode.window.showQuickPick(
    catalog.types
      .filter((t) => t.category === categoryPick.category)
      .map((t) => ({
        label: t.label,
        description: t.description,
        typeId: t.id,
      })),
    { placeHolder: '选择资源类型' }
  );
  if (!typePick) {
    return null;
  }

  const manifestUri = await ensureResourcesManifest(folder.uri);
  const manifest = await loadManifestFile(manifestUri);
  const existing = Object.keys(manifest.entries);

  const entryName =
    (await vscode.window.showInputBox({
      prompt: '资源名称（逻辑别名）',
      value: suggestEntryName(typePick.typeId, existing),
      validateInput: (v) => {
        const t = v.trim();
        if (!t) {
          return '名称不能为空';
        }
        if (existing.includes(t)) {
          return '名称已存在';
        }
        if (!/^[\w.]+$/.test(t)) {
          return '名称仅允许字母、数字、下划线和点';
        }
        return undefined;
      },
    }))?.trim();
  if (!entryName) {
    return null;
  }

  const typeDef = catalog.types.find((t) => t.id === typePick.typeId)!;
  const entry: ResourceEntry = {
    type: typePick.typeId,
    category: categoryPick.category,
    alias: entryName,
    description: typeDef.description,
    properties: defaultPropertiesForType(typePick.typeId),
    binding: {},
  };

  if (typeDef.defaultChannelVariable) {
    entry.properties = {
      ...entry.properties,
      channel: typeDef.defaultChannelVariable,
    };
  }

  await addEntry(manifestUri, entryName, entry);

  const sel = { entryName, entry, manifestUri };
  setResourceSelection(sel);
  void vscode.window.showInformationMessage(
    typeDef.fileExtensions?.length
      ? `已添加资源「${entryName}」，请在 Resource Properties 中绑定文件`
      : `已添加资源「${entryName}」，请在 Resource Properties 中配置参数`
  );
  return sel;
}

export async function commandDeleteResource(item?: ResourceItemRef): Promise<void> {
  const entryName = item?.entryName;
  const manifestUri = item ? manifestUriFromRef(item) : undefined;
  if (!entryName || !manifestUri) {
    void vscode.window.showWarningMessage('请选择要删除的资源');
    return;
  }
  const ok = await vscode.window.showWarningMessage(`删除资源「${entryName}」？`, { modal: true }, '删除');
  if (ok !== '删除') {
    return;
  }
  await removeEntry(manifestUri, entryName);
  setResourceSelection(null);
  void vscode.window.showInformationMessage(`已删除资源: ${entryName}`);
}

export function selectResourceItem(item: ResourceItemRef): void {
  if (!item.entryName || !item.manifestUri || !item.entry) {
    return;
  }
  setResourceSelection({
    entryName: item.entryName,
    entry: item.entry,
    manifestUri: manifestUriFromRef(item),
  });
}

export async function bindResourceFile(
  manifestUri: vscode.Uri,
  entryName: string,
  entry: ResourceEntry,
  sourceFile: vscode.Uri
): Promise<ResourceEntry> {
  const resourcesDir = path.dirname(manifestUri.fsPath);
  const fileName = path.basename(sourceFile.fsPath);
  const dest = vscode.Uri.file(path.join(resourcesDir, fileName));

  if (sourceFile.fsPath !== dest.fsPath) {
    const content = await vscode.workspace.fs.readFile(sourceFile);
    await vscode.workspace.fs.writeFile(dest, content);
  }

  const indexName = `${fileName}.index.json`;
  const indexUri = vscode.Uri.file(path.join(resourcesDir, indexName));
  try {
    await vscode.workspace.fs.stat(indexUri);
  } catch {
    const indexText = JSON.stringify(emptyIndexForType(entry.type as ResourceFileType), null, 2) + '\n';
    await vscode.workspace.fs.writeFile(indexUri, Buffer.from(indexText, 'utf8'));
  }

  return {
    ...entry,
    file: fileName,
    index: indexName,
  };
}

export function extensionsForEntry(entry: ResourceEntry): string[] {
  const def = getResourceTypesCatalog().types.find((t) => t.id === entry.type);
  if (def?.fileExtensions?.length) {
    return def.fileExtensions.map((e) => e.replace(/^\./, ''));
  }
  return ['*'];
}

export function extensionsForConfig(config: ResourceAliasConfig): string[] {
  const protocol = Object.entries(PROTOCOL_TO_FILE).find(([, t]) => t === config.type)?.[0] as
    | ResourceProtocol
    | undefined;
  return protocol ? PROTOCOL_EXTENSIONS[protocol] : ['*'];
}

export function protocolForFileType(type: ResourceFileType): ResourceProtocol | undefined {
  const entry = Object.entries(PROTOCOL_TO_FILE).find(([, t]) => t === type);
  return entry?.[0] as ResourceProtocol | undefined;
}
