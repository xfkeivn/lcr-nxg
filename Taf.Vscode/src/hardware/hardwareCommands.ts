import * as vscode from 'vscode';
import type { HardwareTreeItem } from '../panels/HardwareTreeProvider';
import {
  addDevice,
  ensureHardwareManifest,
  getWorkspaceManifestUri,
  loadHardwareManifest,
  removeDevice,
} from './hardwareManager';
import {
  defaultProperties,
  defaultVirtualName,
  HARDWARE_KIND_LABELS,
  type HardwareKind,
  type VirtualHardwareDevice,
} from './types';
import { setHardwareSelection } from './selection';

const KIND_PICK: { label: string; hwKind: HardwareKind }[] = [
  { label: 'CAN 通道', hwKind: 'can' },
  { label: 'LIN 通道', hwKind: 'lin' },
  { label: '电源', hwKind: 'power' },
  { label: '模拟量', hwKind: 'analog' },
  { label: '数字量', hwKind: 'digital' },
  { label: 'PWM', hwKind: 'pwm' },
];

export async function commandAddHardware(): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    void vscode.window.showWarningMessage('请先打开工作区文件夹');
    return;
  }

  const picked = await vscode.window.showQuickPick(KIND_PICK, { placeHolder: '选择虚拟硬件类型' });
  if (!picked) {
    return;
  }

  const manifestUri = await ensureHardwareManifest(folder.uri);
  const manifest = await loadHardwareManifest(manifestUri);
  const existingNames = manifest.devices.map((d) => d.name);

  const name = await vscode.window.showInputBox({
    prompt: '虚拟硬件逻辑名称',
    value: defaultVirtualName(picked.hwKind, existingNames),
    validateInput: (v) => {
      const t = v.trim();
      if (!t) {
        return '名称不能为空';
      }
      if (existingNames.includes(t)) {
        return '名称已存在';
      }
      return undefined;
    },
  });
  if (!name?.trim()) {
    return;
  }

  const id = `${picked.hwKind}-${Date.now()}`;
  const device: VirtualHardwareDevice = {
    id,
    kind: picked.hwKind,
    name: name.trim(),
    description: `${HARDWARE_KIND_LABELS[picked.hwKind]} — ${name.trim()}`,
    properties: defaultProperties(picked.hwKind),
    binding: {},
  };

  try {
    await addDevice(manifestUri, device);
    setHardwareSelection(device, manifestUri);
    void vscode.window.showInformationMessage(`已添加虚拟硬件: ${device.name}`);
  } catch (e) {
    void vscode.window.showErrorMessage(`添加失败: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function commandDeleteHardware(item?: HardwareTreeItem): Promise<void> {
  if (!item?.device || !item.manifestUri) {
    void vscode.window.showWarningMessage('请选择要删除的虚拟硬件');
    return;
  }
  const ok = await vscode.window.showWarningMessage(
    `删除虚拟硬件「${item.device.name}」？`,
    { modal: true },
    '删除'
  );
  if (ok !== '删除') {
    return;
  }
  try {
    await removeDevice(item.manifestUri, item.device.id);
    setHardwareSelection(null, item.manifestUri);
    void vscode.window.showInformationMessage(`已删除: ${item.device.name}`);
  } catch (e) {
    void vscode.window.showErrorMessage(`删除失败: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function commandBindHardware(item?: HardwareTreeItem): Promise<void> {
  const device = item?.device;
  const manifestUri = item?.manifestUri ?? (await getWorkspaceManifestUri());
  if (!device || !manifestUri) {
    void vscode.window.showWarningMessage('请选择虚拟硬件');
    return;
  }
  setHardwareSelection(device, manifestUri);
  await vscode.commands.executeCommand('taf.hardwareProperties.focus');
}
