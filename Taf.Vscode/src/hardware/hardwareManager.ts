import * as vscode from 'vscode';
import type { HardwareManifest, VirtualHardwareDevice } from './types';

export function hardwareManifestUri(workspaceFolder: vscode.Uri): vscode.Uri {
  return vscode.Uri.joinPath(workspaceFolder, 'hardware', 'hardware.json');
}

export async function findHardwareManifests(): Promise<vscode.Uri[]> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) {
    return [];
  }
  const uris: vscode.Uri[] = [];
  for (const folder of folders) {
    const uri = hardwareManifestUri(folder.uri);
    try {
      await vscode.workspace.fs.stat(uri);
      uris.push(uri);
    } catch {
      // no manifest
    }
  }
  return uris;
}

export function emptyManifest(): HardwareManifest {
  return { version: '1.0', devices: [] };
}

export async function loadHardwareManifest(uri: vscode.Uri): Promise<HardwareManifest> {
  try {
    const text = (await vscode.workspace.fs.readFile(uri)).toString();
    return JSON.parse(text) as HardwareManifest;
  } catch {
    return emptyManifest();
  }
}

export async function saveHardwareManifest(uri: vscode.Uri, manifest: HardwareManifest): Promise<void> {
  const dir = vscode.Uri.joinPath(uri, '..');
  await vscode.workspace.fs.createDirectory(dir);
  const text = JSON.stringify(manifest, null, 2) + '\n';
  await vscode.workspace.fs.writeFile(uri, Buffer.from(text, 'utf8'));
}

export async function ensureHardwareManifest(workspaceFolder: vscode.Uri): Promise<vscode.Uri> {
  const uri = hardwareManifestUri(workspaceFolder);
  try {
    await vscode.workspace.fs.stat(uri);
  } catch {
    await saveHardwareManifest(uri, emptyManifest());
  }
  return uri;
}

export async function addDevice(uri: vscode.Uri, device: VirtualHardwareDevice): Promise<void> {
  const manifest = await loadHardwareManifest(uri);
  if (manifest.devices.some((d) => d.id === device.id)) {
    throw new Error(`设备 ID 已存在: ${device.id}`);
  }
  manifest.devices.push(device);
  await saveHardwareManifest(uri, manifest);
}

export async function updateDevice(uri: vscode.Uri, device: VirtualHardwareDevice): Promise<void> {
  const manifest = await loadHardwareManifest(uri);
  const idx = manifest.devices.findIndex((d) => d.id === device.id);
  if (idx < 0) {
    throw new Error(`设备不存在: ${device.id}`);
  }
  manifest.devices[idx] = device;
  await saveHardwareManifest(uri, manifest);
}

export async function removeDevice(uri: vscode.Uri, deviceId: string): Promise<void> {
  const manifest = await loadHardwareManifest(uri);
  manifest.devices = manifest.devices.filter((d) => d.id !== deviceId);
  await saveHardwareManifest(uri, manifest);
}

export async function getWorkspaceManifestUri(): Promise<vscode.Uri | undefined> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    return undefined;
  }
  return ensureHardwareManifest(folder.uri);
}
