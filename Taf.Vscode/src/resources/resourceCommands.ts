import * as vscode from 'vscode';
import * as path from 'path';
import type { ResourceTreeItem } from '../panels/ResourcesTreeProvider';
import type { ResourceAliasConfig, ResourceFileType } from './types';
import {
  addAlias,
  ensureResourcesManifest,
  loadManifestFile,
  removeAlias,
} from './resourceManager';
import { setResourceSelection, type ResourceSelection } from './selection';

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

const DEFAULT_CHANNEL: Partial<Record<ResourceProtocol, string>> = {
  CAN: '${CAN.Ch0}',
  LIN: '${LIN.Ch0}',
  UDS: '${UDS.Ecu0}',
  XCP: '${XCP.Ecu0}',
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

function defaultAliasName(protocol: ResourceProtocol, existing: string[]): string {
  let i = 1;
  let candidate = `${protocol}.Resource${i}`;
  while (existing.includes(candidate)) {
    i++;
    candidate = `${protocol}.Resource${i}`;
  }
  return candidate;
}

function buildDefaultConfig(protocol: ResourceProtocol): ResourceAliasConfig {
  const type = PROTOCOL_TO_FILE[protocol];
  const config: ResourceAliasConfig = {
    type,
    file: '',
    index: '',
    description: `${protocol} resource`,
  };
  const channel = DEFAULT_CHANNEL[protocol];
  if (channel) {
    config.channel = channel;
  }
  if (protocol === 'UDS') {
    config.variant = 'ECU';
  }
  if (protocol === 'CAN') {
    config.node = 'ECU';
  }
  return config;
}

export async function commandAddResource(): Promise<ResourceSelection | null> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    void vscode.window.showWarningMessage('请先打开工作区文件夹');
    return null;
  }

  const protocol = await vscode.window.showQuickPick(
    (['CAN', 'LIN', 'UDS', 'XCP', 'SOMEIP', 'DDS'] as ResourceProtocol[]).map((p) => ({
      label: p,
      description: protocolDescription(p),
      protocol: p,
    })),
    { placeHolder: '选择资源类型' }
  );
  if (!protocol) {
    return null;
  }

  const manifestUri = await ensureResourcesManifest(folder.uri);
  const manifest = await loadManifestFile(manifestUri);
  const existingAliases = Object.keys(manifest.aliases);

  const aliasName =
    (await vscode.window.showInputBox({
      prompt: '资源名称（别名）',
      value: defaultAliasName(protocol.protocol, existingAliases),
      validateInput: (v) => {
        const t = v.trim();
        if (!t) {
          return '名称不能为空';
        }
        if (existingAliases.includes(t)) {
          return '名称已存在';
        }
        if (!/^[\w.]+$/.test(t)) {
          return '名称仅允许字母、数字、下划线和点';
        }
        return undefined;
      },
    }))?.trim();
  if (!aliasName) {
    return null;
  }

  const config = buildDefaultConfig(protocol.protocol);
  await addAlias(manifestUri, aliasName, config);

  const sel = { aliasName, config, manifestUri };
  setResourceSelection(sel);
  void vscode.window.showInformationMessage(`已添加资源「${aliasName}」，请在 Resource Properties 中绑定文件`);
  return sel;
}

export async function commandDeleteResource(item?: ResourceTreeItem): Promise<void> {
  const aliasName = item?.aliasName;
  const manifestUri = item?.manifestUri;
  if (!aliasName || !manifestUri) {
    void vscode.window.showWarningMessage('请选择要删除的资源');
    return;
  }
  const ok = await vscode.window.showWarningMessage(`删除资源「${aliasName}」？`, { modal: true }, '删除');
  if (ok !== '删除') {
    return;
  }
  await removeAlias(manifestUri, aliasName);
  setResourceSelection(null);
  void vscode.window.showInformationMessage(`已删除资源: ${aliasName}`);
}

export function selectResourceItem(item: ResourceTreeItem): void {
  if (!item.aliasName || !item.manifestUri || !item.aliasConfig) {
    return;
  }
  setResourceSelection({
    aliasName: item.aliasName,
    config: item.aliasConfig,
    manifestUri: item.manifestUri,
  });
}

function protocolDescription(protocol: ResourceProtocol): string {
  switch (protocol) {
    case 'CAN':
      return 'DBC 数据库';
    case 'LIN':
      return 'LDF 数据库';
    case 'UDS':
      return 'ODX 诊断数据库';
    case 'XCP':
      return 'A2L 标定数据库';
    case 'SOMEIP':
      return 'SOME/IP 服务描述';
    case 'DDS':
      return 'DDS 主题/类型定义';
    default:
      return '';
  }
}

export async function bindResourceFile(
  manifestUri: vscode.Uri,
  aliasName: string,
  config: ResourceAliasConfig,
  sourceFile: vscode.Uri
): Promise<ResourceAliasConfig> {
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
    const indexText = JSON.stringify(emptyIndexForType(config.type), null, 2) + '\n';
    await vscode.workspace.fs.writeFile(indexUri, Buffer.from(indexText, 'utf8'));
  }

  return {
    ...config,
    file: fileName,
    index: indexName,
  };
}

export function protocolForFileType(type: ResourceFileType): ResourceProtocol | undefined {
  const entry = Object.entries(PROTOCOL_TO_FILE).find(([, t]) => t === type);
  return entry?.[0] as ResourceProtocol | undefined;
}

export function extensionsForConfig(config: ResourceAliasConfig): string[] {
  const protocol = protocolForFileType(config.type);
  return protocol ? PROTOCOL_EXTENSIONS[protocol] : ['*'];
}
