import * as vscode from 'vscode';
import {
  findHardwareManifests,
  loadHardwareManifest,
} from '../hardware/hardwareManager';
import {
  HARDWARE_KIND_LABELS,
  HARDWARE_KIND_ORDER,
  type HardwareKind,
  type VirtualHardwareDevice,
} from '../hardware/types';
import { setHardwareSelection } from '../hardware/selection';

type NodeKind = 'category' | 'device' | 'hint';

export class HardwareTreeItem extends vscode.TreeItem {
  constructor(
    public readonly nodeId: string,
    public readonly nodeKind: NodeKind,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly manifestUri?: vscode.Uri,
    public readonly kind?: HardwareKind,
    public readonly device?: VirtualHardwareDevice
  ) {
    super(label, collapsibleState);
    if (nodeKind === 'category') {
      this.iconPath = iconForKind(kind!);
      this.contextValue = 'hardwareCategory';
    } else if (nodeKind === 'device' && device) {
      this.iconPath = iconForKind(device.kind);
      this.description = bindingSummary(device);
      this.tooltip = buildTooltip(device);
      this.contextValue = 'hardwareDevice';
      this.command = {
        command: 'taf.selectHardware',
        title: 'Select Hardware',
        arguments: [this],
      };
    } else if (nodeKind === 'hint') {
      this.iconPath = new vscode.ThemeIcon('info');
    }
  }
}

function iconForKind(kind: HardwareKind): vscode.ThemeIcon {
  switch (kind) {
    case 'can':
      return new vscode.ThemeIcon('circuit-board');
    case 'lin':
      return new vscode.ThemeIcon('plug');
    case 'power':
      return new vscode.ThemeIcon('zap');
    case 'analog':
      return new vscode.ThemeIcon('graph-line');
    case 'digital':
      return new vscode.ThemeIcon('symbol-boolean');
    case 'pwm':
      return new vscode.ThemeIcon('pulse');
    default:
      return new vscode.ThemeIcon('tools');
  }
}

function bindingSummary(device: VirtualHardwareDevice): string {
  const b = device.binding;
  if (b.physicalDevice && b.physicalChannel) {
    return `→ ${b.physicalDevice} / ${b.physicalChannel}`;
  }
  if (b.physicalDevice) {
    return `→ ${b.physicalDevice}`;
  }
  return '未绑定';
}

function buildTooltip(device: VirtualHardwareDevice): string {
  const lines = [
    `虚拟: ${device.name}`,
    `类型: ${HARDWARE_KIND_LABELS[device.kind]}`,
    `绑定: ${bindingSummary(device)}`,
  ];
  if (device.description) {
    lines.push(device.description);
  }
  return lines.join('\n');
}

export class HardwareTreeProvider implements vscode.TreeDataProvider<HardwareTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<HardwareTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor() {
    vscode.workspace.onDidCreateFiles(() => this.refresh());
    vscode.workspace.onDidDeleteFiles(() => this.refresh());
    vscode.workspace.onDidChangeWorkspaceFolders(() => this.refresh());
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: HardwareTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: HardwareTreeItem): Promise<HardwareTreeItem[]> {
    if (!element) {
      const manifests = await findHardwareManifests();
      if (!manifests.length) {
        return [
          new HardwareTreeItem('hint', 'hint', '暂无硬件配置，点击 + 添加虚拟硬件', vscode.TreeItemCollapsibleState.None),
        ];
      }
      const manifestUri = manifests[0];
      const manifest = await loadHardwareManifest(manifestUri);
      if (!manifest.devices.length) {
        return [
          new HardwareTreeItem('hint', 'hint', '暂无虚拟硬件，点击 + 添加', vscode.TreeItemCollapsibleState.None),
        ];
      }
      return HARDWARE_KIND_ORDER.filter((kind) =>
        manifest.devices.some((d) => d.kind === kind)
      ).map(
        (kind) =>
          new HardwareTreeItem(
            `cat:${kind}`,
            'category',
            HARDWARE_KIND_LABELS[kind],
            vscode.TreeItemCollapsibleState.Expanded,
            manifestUri,
            kind
          )
      );
    }

    if (element.nodeKind === 'category' && element.manifestUri && element.kind) {
      const manifest = await loadHardwareManifest(element.manifestUri);
      return manifest.devices
        .filter((d) => d.kind === element.kind)
        .map(
          (device) =>
            new HardwareTreeItem(
              `dev:${device.id}`,
              'device',
              device.name,
              vscode.TreeItemCollapsibleState.None,
              element.manifestUri,
              device.kind,
              device
            )
        );
    }

    return [];
  }
}

export function selectHardwareItem(item: HardwareTreeItem): void {
  if (item.device && item.manifestUri) {
    setHardwareSelection(item.device, item.manifestUri);
  }
}
