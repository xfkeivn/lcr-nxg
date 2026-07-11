import * as vscode from 'vscode';
import { getResourceTypeDef } from '../config/configLoader';
import {
  hardwareManifestPathFromResources,
  mergeHardwareManifest,
  parseRawManifest,
  serializeManifest,
} from './manifestNormalize';
import type { ResourceEntry, UnifiedResourcesManifest } from './types';
import { EMPTY_MANIFEST } from './types';

export function resourcesManifestUri(workspaceFolder: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(workspaceFolder, 'resources', 'resources.json');
}

export async function findResourceManifests(): Promise<vscode.Uri[]> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) {
    return [];
  }
  const uris: vscode.Uri[] = [];
  for (const folder of folders) {
    const uri = resourcesManifestUri(folder.uri);
    try {
      await vscode.workspace.fs.stat(uri);
      uris.push(uri);
    } catch {
      // not created yet
    }
  }
  return uris;
}

export async function ensureResourcesManifest(workspaceFolder: vscode.Uri): Promise<vscode.Uri> {
  const resourcesDir = vscode.Uri.joinPath(workspaceFolder, 'resources');
  await vscode.workspace.fs.createDirectory(resourcesDir);
  const manifestUri = resourcesManifestUri(workspaceFolder);
  try {
    await vscode.workspace.fs.stat(manifestUri);
  } catch {
    await saveManifest(manifestUri, { ...EMPTY_MANIFEST });
  }
  return manifestUri;
}

async function readHardwareSidecar(manifestUri: vscode.Uri): Promise<object | null> {
  try {
    const hwPath = hardwareManifestPathFromResources(manifestUri);
    const text = (await vscode.workspace.fs.readFile(vscode.Uri.file(hwPath))).toString();
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function loadManifestFile(uri: vscode.Uri): Promise<UnifiedResourcesManifest> {
  try {
    const text = (await vscode.workspace.fs.readFile(uri)).toString();
    const manifest = parseRawManifest(JSON.parse(text));

    const hwRaw = await readHardwareSidecar(uri);
    if (hwRaw && mergeHardwareManifest(manifest, hwRaw as { devices?: import('../hardware/types').VirtualHardwareDevice[] })) {
      await saveManifest(uri, manifest);
    }

    return manifest;
  } catch {
    return { ...EMPTY_MANIFEST };
  }
}

export async function saveManifest(uri: vscode.Uri, manifest: UnifiedResourcesManifest): Promise<void> {
  const text = serializeManifest({
    schemaVersion: manifest.schemaVersion ?? '1.1',
    catalogVersion: manifest.catalogVersion ?? '1.0',
    entries: manifest.entries ?? {},
  });
  await vscode.workspace.fs.writeFile(uri, Buffer.from(text, 'utf8'));
}

export async function addEntry(
  manifestUri: vscode.Uri,
  entryName: string,
  entry: ResourceEntry
): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  manifest.entries[entryName] = { ...entry, alias: entry.alias ?? entryName };
  await saveManifest(manifestUri, manifest);
}

export async function updateEntry(
  manifestUri: vscode.Uri,
  entryName: string,
  entry: ResourceEntry
): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  if (!manifest.entries[entryName]) {
    throw new Error(`资源不存在: ${entryName}`);
  }
  manifest.entries[entryName] = { ...entry, alias: entry.alias ?? entryName };
  await saveManifest(manifestUri, manifest);
}

export async function removeEntry(manifestUri: vscode.Uri, entryName: string): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  delete manifest.entries[entryName];
  await saveManifest(manifestUri, manifest);
}

export function defaultPropertiesForType(typeId: string): Record<string, string | number | boolean> {
  const def = getResourceTypeDef(typeId);
  const props: Record<string, string | number | boolean> = {};
  for (const p of def?.parameters ?? []) {
    if (p.default !== undefined) {
      props[p.key] = p.default;
    }
  }
  return props;
}

export function suggestEntryName(typeId: string, existing: string[]): string {
  const def = getResourceTypeDef(typeId);
  const pattern = def?.namingPattern;
  if (pattern) {
    for (let i = 0; i < 100; i++) {
      const name = pattern.replace('{index}', String(i)).replace('{channel}', String(i));
      if (!existing.includes(name)) {
        return name;
      }
    }
  }
  const prefix = typeId.replace(/_/g, '.');
  let i = 1;
  let candidate = `${prefix}.${i}`;
  while (existing.includes(candidate)) {
    i++;
    candidate = `${prefix}.${i}`;
  }
  return candidate;
}
