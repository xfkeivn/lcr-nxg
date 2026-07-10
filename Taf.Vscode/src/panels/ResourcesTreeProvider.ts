import * as vscode from 'vscode';
import type { ResourceAliasConfig, ResourceElementRef } from '../resources/types';
import {
  findResourceManifests,
  isAliasBound,
  loadManifestFile,
} from '../resources/resourceManager';
import {
  iconForKind,
  loadAlias,
  loadElementsForAlias,
  typeLabel,
} from '../resources/resourceLoader';

type NodeKind =
  | 'root'
  | 'hint'
  | 'alias'
  | 'category'
  | 'message'
  | 'frame'
  | 'element';

export class ResourceTreeItem extends vscode.TreeItem {
  constructor(
    public readonly nodeId: string,
    public readonly nodeKind: NodeKind,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly manifestUri?: vscode.Uri,
    public readonly aliasName?: string,
    public readonly aliasConfig?: ResourceAliasConfig,
    public readonly element?: ResourceElementRef,
    public readonly categoryName?: string
  ) {
    super(label, collapsibleState);
    if (element) {
      this.iconPath = iconForKind(element.kind);
      this.description = element.fullAlias;
      this.tooltip = `${element.fullAlias}\n${element.library}.${element.keyword}\n${element.summary ?? ''}`;
      this.contextValue = 'resourceElement';
      this.command = {
        command: 'taf.insertResourceElement',
        title: 'Insert Resource Element',
        arguments: [element],
      };
    } else if (nodeKind === 'alias' && aliasName) {
      this.iconPath = iconForResourceType(aliasName);
      this.contextValue = 'resourceAlias';
      this.command = {
        command: 'taf.selectResource',
        title: 'Select Resource',
        arguments: [this],
      };
    } else if (nodeKind === 'hint') {
      this.iconPath = new vscode.ThemeIcon('info');
    } else if (nodeKind === 'category') {
      this.iconPath = new vscode.ThemeIcon('folder');
    }
  }
}

function iconForResourceType(alias: string): vscode.ThemeIcon {
  if (alias.startsWith('CAN.')) return new vscode.ThemeIcon('circuit-board');
  if (alias.startsWith('LIN.')) return new vscode.ThemeIcon('plug');
  if (alias.startsWith('UDS.')) return new vscode.ThemeIcon('server-environment');
  if (alias.startsWith('XCP.')) return new vscode.ThemeIcon('graph-line');
  if (alias.startsWith('SOMEIP.')) return new vscode.ThemeIcon('cloud');
  if (alias.startsWith('DDS.')) return new vscode.ThemeIcon('symbol-interface');
  return new vscode.ThemeIcon('file-binary');
}

export class ResourcesTreeProvider implements vscode.TreeDataProvider<ResourceTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<ResourceTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor() {
    vscode.workspace.onDidCreateFiles(() => this.refresh());
    vscode.workspace.onDidDeleteFiles(() => this.refresh());
    vscode.workspace.onDidChangeWorkspaceFolders(() => this.refresh());
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: ResourceTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: ResourceTreeItem): Promise<ResourceTreeItem[]> {
    if (!element) {
      const manifests = await findResourceManifests();
      if (!manifests.length) {
        return [
          new ResourceTreeItem(
            'hint',
            'hint',
            '暂无资源，点击 + 添加',
            vscode.TreeItemCollapsibleState.None
          ),
        ];
      }
      const manifestUri = manifests[0];
      const manifest = await loadManifestFile(manifestUri);
      const aliases = Object.entries(manifest.aliases);
      if (!aliases.length) {
        return [
          new ResourceTreeItem(
            'hint',
            'hint',
            '暂无资源，点击 + 添加',
            vscode.TreeItemCollapsibleState.None
          ),
        ];
      }
      return aliases.map(([aliasName, cfg]) =>
        new ResourceTreeItem(
          `alias:${manifestUri.toString()}:${aliasName}`,
          'alias',
          aliasName,
          isAliasBound(cfg)
            ? vscode.TreeItemCollapsibleState.Expanded
            : vscode.TreeItemCollapsibleState.None,
          manifestUri,
          aliasName,
          cfg
        )
      ).map((item) => {
        const cfg = item.aliasConfig!;
        item.description = isAliasBound(cfg)
          ? `${typeLabel(cfg.type)} · ${cfg.file}`
          : `${typeLabel(cfg.type)} · 未绑定文件`;
        return item;
      });
    }

    if (element.nodeKind === 'alias' && element.manifestUri && element.aliasName) {
      if (!element.aliasConfig || !isAliasBound(element.aliasConfig)) {
        return [];
      }
      const loaded = await loadAlias(element.manifestUri, element.aliasName);
      if (!loaded) {
        return [];
      }
      const type = loaded.config.type;
      if (type === 'dbc') {
        return [
          new ResourceTreeItem(
            `${element.nodeId}:cat:messages`,
            'category',
            'Messages / Signals',
            vscode.TreeItemCollapsibleState.Expanded,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig,
            undefined,
            'Messages'
          ),
        ];
      }
      if (type === 'ldf') {
        return [
          new ResourceTreeItem(
            `${element.nodeId}:cat:frames`,
            'category',
            'Frames / Signals',
            vscode.TreeItemCollapsibleState.Expanded,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig,
            undefined,
            'Frames'
          ),
        ];
      }
      if (type === 'odx') {
        return ['Services', 'DIDs', 'DTCs', 'Routines'].map(
          (cat) =>
            new ResourceTreeItem(
              `${element.nodeId}:cat:${cat}`,
              'category',
              cat,
              vscode.TreeItemCollapsibleState.Expanded,
              element.manifestUri,
              element.aliasName,
              element.aliasConfig,
              undefined,
              cat
            )
        );
      }
      if (type === 'a2l') {
        return ['Characteristics', 'Measurements'].map(
          (cat) =>
            new ResourceTreeItem(
              `${element.nodeId}:cat:${cat}`,
              'category',
              cat,
              vscode.TreeItemCollapsibleState.Expanded,
              element.manifestUri,
              element.aliasName,
              element.aliasConfig,
              undefined,
              cat
            )
        );
      }
      if (type === 'someip') {
        return ['Services', 'Events', 'Fields'].map(
          (cat) =>
            new ResourceTreeItem(
              `${element.nodeId}:cat:${cat}`,
              'category',
              cat,
              vscode.TreeItemCollapsibleState.Collapsed,
              element.manifestUri,
              element.aliasName,
              element.aliasConfig,
              undefined,
              cat
            )
        );
      }
      if (type === 'dds') {
        return ['Topics', 'Types'].map(
          (cat) =>
            new ResourceTreeItem(
              `${element.nodeId}:cat:${cat}`,
              'category',
              cat,
              vscode.TreeItemCollapsibleState.Collapsed,
              element.manifestUri,
              element.aliasName,
              element.aliasConfig,
              undefined,
              cat
            )
        );
      }
    }

    if (element.nodeKind === 'category' && element.manifestUri && element.aliasName) {
      const all = await loadElementsForAlias(element.manifestUri, element.aliasName);
      const catLabel = element.categoryName ?? '';

      if (catLabel === 'Messages') {
        const messages = new Map<string, ResourceElementRef[]>();
        for (const el of all) {
          if (el.kind === 'message') {
            messages.set(el.elementPath, []);
          } else if (el.kind === 'signal') {
            const [msgName] = el.elementPath.split('.');
            if (!messages.has(msgName)) {
              messages.set(msgName, []);
            }
            messages.get(msgName)!.push(el);
          }
        }
        const items: ResourceTreeItem[] = [];
        for (const [msgName, signals] of messages) {
          const msgEl = all.find((e) => e.kind === 'message' && e.elementPath === msgName);
          items.push(
            new ResourceTreeItem(
              `${element.nodeId}:msg:${msgName}`,
              'message',
              msgName,
              signals.length ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None,
              element.manifestUri,
              element.aliasName,
              element.aliasConfig,
              msgEl
            )
          );
        }
        return items;
      }

      if (catLabel === 'Frames') {
        const frames = new Map<string, ResourceElementRef[]>();
        for (const el of all.filter((e) => e.kind === 'signal')) {
          const [frameName] = el.elementPath.split('.');
          if (!frames.has(frameName)) {
            frames.set(frameName, []);
          }
          frames.get(frameName)!.push(el);
        }
        return [...frames.entries()].map(([frameName, _sigs]) =>
          new ResourceTreeItem(
            `${element.nodeId}:frame:${frameName}`,
            'frame',
            frameName,
            vscode.TreeItemCollapsibleState.Expanded,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig
          )
        );
      }

      const kindFilter: Record<string, ResourceElementRef['kind'][]> = {
        Services: ['service'],
        DIDs: ['did'],
        DTCs: ['dtc'],
        Routines: ['routine'],
        Characteristics: ['characteristic'],
        Measurements: ['measurement'],
      };
      const kinds = kindFilter[catLabel] ?? [];
      return all
        .filter((el) => kinds.includes(el.kind))
        .map((el) =>
          new ResourceTreeItem(
            `${element.nodeId}:el:${el.fullAlias}`,
            'element',
            formatElementLabel(el),
            vscode.TreeItemCollapsibleState.None,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig,
            el
          )
        );
    }

    if (element.nodeKind === 'message' && element.manifestUri && element.aliasName) {
      const all = await loadElementsForAlias(element.manifestUri, element.aliasName);
      const msgName = typeof element.label === 'string' ? element.label : '';
      return all
        .filter((el) => el.kind === 'signal' && el.elementPath.startsWith(`${msgName}.`))
        .map((el) =>
          new ResourceTreeItem(
            `${element.nodeId}:sig:${el.fullAlias}`,
            'element',
            el.elementPath.split('.').pop() ?? el.elementPath,
            vscode.TreeItemCollapsibleState.None,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig,
            el
          )
        );
    }

    if (element.nodeKind === 'frame' && element.manifestUri && element.aliasName) {
      const all = await loadElementsForAlias(element.manifestUri, element.aliasName);
      const frameName = typeof element.label === 'string' ? element.label : '';
      return all
        .filter((el) => el.kind === 'signal' && el.elementPath.startsWith(`${frameName}.`))
        .map((el) =>
          new ResourceTreeItem(
            `${element.nodeId}:sig:${el.fullAlias}`,
            'element',
            el.elementPath.split('.').pop() ?? el.elementPath,
            vscode.TreeItemCollapsibleState.None,
            element.manifestUri,
            element.aliasName,
            element.aliasConfig,
            el
          )
        );
    }

    return [];
  }
}

function formatElementLabel(el: ResourceElementRef): string {
  const short = el.elementPath.replace(/^(Svc_|DID_|DTC_|Routine_)/, '');
  if (el.summary) {
    return `${short} — ${el.summary}`;
  }
  return short;
}
