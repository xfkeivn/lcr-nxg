import * as vscode from 'vscode';
import type { ResourceElementRef } from '../resources/types';
import {
  findResourceManifests,
  iconForKind,
  loadAlias,
  loadElementsForAlias,
  loadManifest,
  typeLabel,
} from '../resources/resourceLoader';

type NodeKind =
  | 'root'
  | 'manifest'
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
    } else if (nodeKind === 'manifest') {
      this.iconPath = new vscode.ThemeIcon('folder-library');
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
          new ResourceTreeItem('empty', 'root', '未找到 resources/resources.json', vscode.TreeItemCollapsibleState.None),
        ];
      }
      return manifests.map((uri) => {
        const label = vscode.workspace.asRelativePath(vscode.Uri.joinPath(uri, '..'));
        return new ResourceTreeItem(
          `manifest:${uri.toString()}`,
          'manifest',
          label,
          vscode.TreeItemCollapsibleState.Expanded,
          uri
        );
      });
    }

    if (element.nodeKind === 'manifest' && element.manifestUri) {
      const { manifest } = await loadManifest(element.manifestUri);
      return Object.keys(manifest.aliases).map((aliasName) => {
        const cfg = manifest.aliases[aliasName];
        return new ResourceTreeItem(
          `alias:${element.manifestUri!.toString()}:${aliasName}`,
          'alias',
          `${aliasName} (${typeLabel(cfg.type)})`,
          vscode.TreeItemCollapsibleState.Expanded,
          element.manifestUri,
          aliasName
        );
      });
    }

    if (element.nodeKind === 'alias' && element.manifestUri && element.aliasName) {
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
            element.aliasName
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
