import * as vscode from 'vscode';
import type { ResourceAliasConfig, ResourcesManifest } from './types';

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
    await saveManifest(manifestUri, { aliases: {} });
  }
  return manifestUri;
}

export async function loadManifestFile(uri: vscode.Uri): Promise<ResourcesManifest> {
  try {
    const text = (await vscode.workspace.fs.readFile(uri)).toString();
    return JSON.parse(text) as ResourcesManifest;
  } catch {
    return { aliases: {} };
  }
}

export async function saveManifest(uri: vscode.Uri, manifest: ResourcesManifest): Promise<void> {
  const text = JSON.stringify(manifest, null, 2) + '\n';
  await vscode.workspace.fs.writeFile(uri, Buffer.from(text, 'utf8'));
}

export async function addAlias(
  manifestUri: vscode.Uri,
  aliasName: string,
  config: ResourceAliasConfig
): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  manifest.aliases[aliasName] = config;
  await saveManifest(manifestUri, manifest);
}

export async function updateAlias(
  manifestUri: vscode.Uri,
  aliasName: string,
  config: ResourceAliasConfig
): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  if (!manifest.aliases[aliasName]) {
    throw new Error(`资源不存在: ${aliasName}`);
  }
  manifest.aliases[aliasName] = config;
  await saveManifest(manifestUri, manifest);
}

export async function removeAlias(manifestUri: vscode.Uri, aliasName: string): Promise<void> {
  const manifest = await loadManifestFile(manifestUri);
  delete manifest.aliases[aliasName];
  await saveManifest(manifestUri, manifest);
}

export function isAliasBound(config: ResourceAliasConfig): boolean {
  return Boolean(config.file?.trim());
}
