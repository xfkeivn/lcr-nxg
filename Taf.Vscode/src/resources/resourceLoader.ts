import * as vscode from 'vscode';
import * as path from 'path';
import { getResourceTypeDef } from '../config/configLoader';
import { loadManifestFile } from './resourceManager';
import type {
  A2lIndex,
  DbcIndex,
  LdfIndex,
  LoadedResourceAlias,
  OdxIndex,
  ResourceElementRef,
  ResourceElementKind,
  UnifiedResourcesManifest,
} from './types';
import { entryToAliasConfig } from './types';
import { resolveKeywordMapping } from './keywordMapping';
const MANIFEST_NAME = 'resources.json';

export async function findResourceManifests(): Promise<vscode.Uri[]> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) {
    return [];
  }
  const uris: vscode.Uri[] = [];
  for (const folder of folders) {
    const pattern = new vscode.RelativePattern(folder, `**/${MANIFEST_NAME}`);
    const found = await vscode.workspace.findFiles(pattern, '**/node_modules/**', 30);
    uris.push(...found);
  }
  return uris;
}

export async function loadManifest(manifestUri: vscode.Uri): Promise<{
  manifest: UnifiedResourcesManifest;
  resourcesDir: string;
  label: string;
}> {
  const manifest = await loadManifestFile(manifestUri);
  const resourcesDir = path.dirname(manifestUri.fsPath);
  const label = path.basename(resourcesDir);
  return { manifest, resourcesDir, label };
}

export async function loadAlias(manifestUri: vscode.Uri, aliasName: string): Promise<LoadedResourceAlias | null> {
  const { manifest, resourcesDir } = await loadManifest(manifestUri);
  const entry = manifest.entries[aliasName];
  if (!entry) {
    return null;
  }
  const config = entryToAliasConfig(entry);
  if (!config.file?.trim()) {
    return null;
  }  return {
    alias: aliasName,
    config,
    resourcesDir,
    filePath: path.join(resourcesDir, config.file),
    indexPath: path.join(resourcesDir, config.index ?? `${config.file}.index.json`),
  };
}

async function readJson<T>(filePath: string): Promise<T> {
  const uri = vscode.Uri.file(filePath);
  const text = (await vscode.workspace.fs.readFile(uri)).toString();
  return JSON.parse(text) as T;
}

export async function loadElementsForAlias(
  manifestUri: vscode.Uri,
  aliasName: string
): Promise<ResourceElementRef[]> {
  const loaded = await loadAlias(manifestUri, aliasName);
  if (!loaded) {
    return [];
  }
  const { config, alias } = loaded;
  const channel = config.channel ?? '${CAN.Ch0}';

  switch (config.type) {
    case 'dbc': {
      const index = await readJson<DbcIndex>(loaded.indexPath);
      const elements: ResourceElementRef[] = [];
      for (const msg of index.messages) {
        const msgMapping = resolveKeywordMapping('dbc', 'message', {
          alias,
          channel,
          message: msg.name,
        });
        elements.push({
          alias,
          elementPath: msg.name,
          fullAlias: `${alias}.${msg.name}`,
          kind: 'message',
          library: msgMapping?.library ?? 'CAN',
          keyword: msgMapping?.keyword ?? 'Send Message',
          defaultArgs: msgMapping?.argTemplate ?? [channel, `\${${alias}.${msg.name}}`, ''],
          summary: `ID ${msg.id}`,
        });
        for (const sig of msg.signals) {
          const sigMapping = resolveKeywordMapping('dbc', 'signal', {
            alias,
            channel,
            message: msg.name,
            signal: sig.name,
          });
          elements.push({
            alias,
            elementPath: `${msg.name}.${sig.name}`,
            fullAlias: `${alias}.${msg.name}.${sig.name}`,
            kind: 'signal',
            library: sigMapping?.library ?? 'CAN',
            keyword: sigMapping?.keyword ?? 'Assert Signal',
            defaultArgs:
              sigMapping?.argTemplate ?? [
                channel,
                `\${${alias}.${msg.name}}`,
                `\${${alias}.${msg.name}.${sig.name}}`,
                '> 0',
              ],
            summary: sig.unit ? `${sig.unit}` : sig.comment,
          });
        }
      }
      return elements;
    }
    case 'ldf': {
      const index = await readJson<LdfIndex>(loaded.indexPath);
      const elements: ResourceElementRef[] = [];
      for (const frame of index.frames) {
        for (const sig of frame.signals) {
          const sigMapping = resolveKeywordMapping('ldf', 'signal', {
            alias,
            channel: config.channel ?? '${LIN.Ch0}',
            frame: frame.name,
            signal: sig.name,
          });
          elements.push({
            alias,
            elementPath: `${frame.name}.${sig.name}`,
            fullAlias: `${alias}.${frame.name}.${sig.name}`,
            kind: 'signal',
            library: sigMapping?.library ?? 'LIN',
            keyword: sigMapping?.keyword ?? 'Assert Signal',
            defaultArgs:
              sigMapping?.argTemplate ?? [
                config.channel ?? '${LIN.Ch0}',
                frame.name,
                `\${${alias}.${frame.name}.${sig.name}}`,
                '> 0',
              ],
            summary: sig.unit,
          });
        }
      }
      return elements;
    }
    case 'odx': {
      const index = await readJson<OdxIndex>(loaded.indexPath);
      const elements: ResourceElementRef[] = [];
      for (const svc of index.services) {
        elements.push({
          alias,
          elementPath: `Svc_${svc.name}`,
          fullAlias: `${alias}.Svc_${svc.name}`,
          kind: 'service',
          library: 'UDS',
          keyword: mapOdxServiceKeyword(svc.name),
          defaultArgs: svc.defaultArgs ?? [`\${${alias}.Svc_${svc.name}}`],
          summary: `SID ${svc.sid}`,
        });
      }
      for (const did of index.dids) {
        elements.push({
          alias,
          elementPath: `DID_${did.name}`,
          fullAlias: `${alias}.DID_${did.name}`,
          kind: 'did',
          library: 'UDS',
          keyword: 'Read Data By Identifier',
          defaultArgs: [`\${${alias}.DID_${did.name}}`],
          summary: `${did.id}${did.length ? ` (${did.length}B)` : ''}`,
        });
      }
      for (const dtc of index.dtcs) {
        elements.push({
          alias,
          elementPath: `DTC_${dtc.name}`,
          fullAlias: `${alias}.DTC_${dtc.name}`,
          kind: 'dtc',
          library: 'UDS',
          keyword: 'Read DTC',
          defaultArgs: [`\${${alias}.DTC_${dtc.name}}`],
          summary: dtc.description,
        });
      }
      for (const rt of index.routines) {
        elements.push({
          alias,
          elementPath: `Routine_${rt.name}`,
          fullAlias: `${alias}.Routine_${rt.name}`,
          kind: 'routine',
          library: 'UDS',
          keyword: 'Routine Control',
          defaultArgs: [`\${${alias}.Routine_${rt.name}}`, '0x01', ''],
          summary: rt.id,
        });
      }
      return elements;
    }
    case 'a2l': {
      const index = await readJson<A2lIndex>(loaded.indexPath);
      const elements: ResourceElementRef[] = [];
      for (const c of index.characteristics) {
        elements.push({
          alias,
          elementPath: c.name,
          fullAlias: `${alias}.${c.name}`,
          kind: 'characteristic',
          library: 'XCP',
          keyword: 'Write Variable',
          defaultArgs: [`\${${alias}.${c.name}}`, '0'],
          summary: c.unit ?? c.type,
        });
      }
      for (const m of index.measurements) {
        elements.push({
          alias,
          elementPath: m.name,
          fullAlias: `${alias}.${m.name}`,
          kind: 'measurement',
          library: 'XCP',
          keyword: 'Read Variable',
          defaultArgs: [`\${${alias}.${m.name}}`],
          summary: m.unit ?? m.type,
        });
      }
      return elements;
    }
    case 'someip':
      return [];
    case 'dds':
      return [];
    default:
      return [];
  }
}

function mapOdxServiceKeyword(name: string): string {
  const map: Record<string, string> = {
    DiagnosticSessionControl: 'Diagnostic Session Control',
    ReadDTCInformation: 'Read DTC',
    ClearDiagnosticInformation: 'Clear DTC',
    ReadDataByIdentifier: 'Read Data By Identifier',
    WriteDataByIdentifier: 'Write Data By Identifier',
    RoutineControl: 'Routine Control',
    SecurityAccess: 'Security Access',
  };
  return map[name] ?? name.replace(/([A-Z])/g, ' $1').trim();
}

export function iconForKind(kind: ResourceElementKind): vscode.ThemeIcon {
  switch (kind) {
    case 'signal':
      return new vscode.ThemeIcon('pulse');
    case 'message':
    case 'frame':
      return new vscode.ThemeIcon('mail');
    case 'service':
      return new vscode.ThemeIcon('server');
    case 'did':
      return new vscode.ThemeIcon('database');
    case 'dtc':
      return new vscode.ThemeIcon('warning');
    case 'routine':
      return new vscode.ThemeIcon('run-all');
    case 'characteristic':
    case 'measurement':
      return new vscode.ThemeIcon('graph');
    default:
      return new vscode.ThemeIcon('file');
  }
}

export function typeLabel(type: string): string {
  return getResourceTypeDef(type)?.label ?? type.toUpperCase();
}