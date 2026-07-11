import * as vscode from 'vscode';
import { getResourceTypesCatalog } from '../config/configLoader';
import {
  findResourceManifests,
  loadManifestFile,
} from '../resources/resourceManager';
import {
  iconForKind,
  loadElementsForAlias,
  typeLabel,
} from '../resources/resourceLoader';
import type { ResourceCategory, ResourceElementRef, ResourceEntry } from '../resources/types';
import { bindingSummary, hasDatabaseFile, isDatabaseResource } from '../resources/types';
import { resourceElementRef, resourceItemRef } from '../resources/selection';

type NodeKind =
  | 'hint'
  | 'category'
  | 'resource'
  | 'dbCategory'
  | 'message'
  | 'frame'
  | 'element';

const CATEGORY_ORDER: ResourceCategory[] = ['network', 'diagnostic', 'measurement', 'third_party'];

export class ResourceTreeItem extends vscode.TreeItem {
  constructor(
    public readonly nodeId: string,
    public readonly nodeKind: NodeKind,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly manifestUri?: vscode.Uri,
    public readonly entryName?: string,
    public readonly entry?: ResourceEntry,
    public readonly element?: ResourceElementRef,
    public readonly categoryName?: string,
    public readonly categoryId?: ResourceCategory
  ) {
    super(label, collapsibleState);
    if (element && nodeKind === 'element') {
      this.iconPath = iconForKind(element.kind);
      this.description = element.fullAlias;
      this.tooltip = `${element.fullAlias}\n${element.library}.${element.keyword}\n${element.summary ?? ''}`;
      this.contextValue = 'resourceElement';
      this.command = {
        command: 'taf.insertResourceElement',
        title: 'Insert Resource Element',
        arguments: [resourceElementRef(element)],
      };
    } else if (nodeKind === 'resource' && entryName && entry) {
      this.iconPath = iconForResourceEntry(entry);
      this.contextValue = 'resourceEntry';
      this.command = {
        command: 'taf.selectResource',
        title: 'Select Resource',
        arguments: [resourceItemRef(manifestUri!, entryName!, entry!)],
      };
      const bind = bindingSummary(entry);
      if (isDatabaseResource(entry)) {
        this.description = hasDatabaseFile(entry)
          ? `${typeLabel(entry.type)} · ${entry.file}`
          : `${typeLabel(entry.type)} · 未绑定文件`;
      } else {
        this.description = bind || typeLabel(entry.type);
      }
    } else if (nodeKind === 'category') {
      this.iconPath = iconForCategory(categoryId!);
      this.contextValue = 'resourceCategory';
    } else if (nodeKind === 'hint') {
      this.iconPath = new vscode.ThemeIcon('info');
    } else if (nodeKind === 'dbCategory') {
      this.iconPath = new vscode.ThemeIcon('folder');
    }
  }
}

function iconForCategory(category: ResourceCategory): vscode.ThemeIcon {
  switch (category) {
    case 'network':
      return new vscode.ThemeIcon('globe');
    case 'diagnostic':
      return new vscode.ThemeIcon('server-environment');
    case 'measurement':
      return new vscode.ThemeIcon('tools');
    case 'third_party':
      return new vscode.ThemeIcon('extensions');
    default:
      return new vscode.ThemeIcon('folder');
  }
}

function iconForResourceEntry(entry: ResourceEntry): vscode.ThemeIcon {
  if (entry.type === 'dbc' || entry.type === 'can_channel') {
    return new vscode.ThemeIcon('circuit-board');
  }
  if (entry.type === 'ldf' || entry.type === 'lin_channel') {
    return new vscode.ThemeIcon('plug');
  }
  if (entry.type === 'odx' || entry.type === 'doip') {
    return new vscode.ThemeIcon('server-environment');
  }
  if (entry.type === 'a2l') {
    return new vscode.ThemeIcon('graph-line');
  }
  if (entry.type === 'pwm') {
    return new vscode.ThemeIcon('pulse');
  }
  if (entry.type === 'power_supply') {
    return new vscode.ThemeIcon('zap');
  }
  return new vscode.ThemeIcon('symbol-variable');
}

function categoryLabel(category: ResourceCategory): string {
  return getResourceTypesCatalog().categories.find((c) => c.id === category)?.label ?? category;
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
        return [hintItem('暂无资源，点击 + 添加')];
      }
      const manifestUri = manifests[0];
      const manifest = await loadManifestFile(manifestUri);
      const entries = Object.entries(manifest.entries);
      if (!entries.length) {
        return [hintItem('暂无资源，点击 + 添加')];
      }

      const categories = CATEGORY_ORDER.filter((cat) =>
        entries.some(([, e]) => e.category === cat)
      );
      return categories.map(
        (cat) =>
          new ResourceTreeItem(
            `cat:${manifestUri.toString()}:${cat}`,
            'category',
            categoryLabel(cat),
            vscode.TreeItemCollapsibleState.Expanded,
            manifestUri,
            undefined,
            undefined,
            undefined,
            undefined,
            cat
          )
      );
    }

    if (element.nodeKind === 'category' && element.manifestUri && element.categoryId) {
      const manifest = await loadManifestFile(element.manifestUri);
      return Object.entries(manifest.entries)
        .filter(([, e]) => e.category === element.categoryId)
        .map(([name, entry]) =>
          resourceItem(element.manifestUri!, name, entry, isDatabaseResource(entry) && hasDatabaseFile(entry))
        );
    }

    if (element.nodeKind === 'resource' && element.manifestUri && element.entryName && element.entry) {
      if (!isDatabaseResource(element.entry) || !hasDatabaseFile(element.entry)) {
        return [];
      }
      return buildDatabaseCategories(element);
    }

    if (element.nodeKind === 'dbCategory' && element.manifestUri && element.entryName) {
      return buildDatabaseChildren(element);
    }

    if (element.nodeKind === 'message' && element.manifestUri && element.entryName) {
      const all = await loadElementsForAlias(element.manifestUri, element.entryName);
      const msgName = typeof element.label === 'string' ? element.label : '';
      return all
        .filter((el) => el.kind === 'signal' && el.elementPath.startsWith(`${msgName}.`))
        .map((el) => elementLeaf(element, el, 'sig'));
    }

    if (element.nodeKind === 'frame' && element.manifestUri && element.entryName) {
      const all = await loadElementsForAlias(element.manifestUri, element.entryName);
      const frameName = typeof element.label === 'string' ? element.label : '';
      return all
        .filter((el) => el.kind === 'signal' && el.elementPath.startsWith(`${frameName}.`))
        .map((el) => elementLeaf(element, el, 'sig'));
    }

    return [];
  }
}

function hintItem(text: string): ResourceTreeItem {
  return new ResourceTreeItem('hint', 'hint', text, vscode.TreeItemCollapsibleState.None);
}

function resourceItem(
  manifestUri: vscode.Uri,
  name: string,
  entry: ResourceEntry,
  expanded: boolean
): ResourceTreeItem {
  return new ResourceTreeItem(
    `res:${manifestUri.toString()}:${name}`,
    'resource',
    name,
    expanded ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None,
    manifestUri,
    name,
    entry
  );
}

function buildDatabaseCategories(element: ResourceTreeItem): ResourceTreeItem[] {
  const type = element.entry!.type;
  const base = element.nodeId;
  const uri = element.manifestUri!;
  const name = element.entryName!;
  const entry = element.entry!;

  if (type === 'dbc') {
    return [
      dbCategory(base, uri, name, entry, 'Messages / Signals', 'Messages'),
    ];
  }
  if (type === 'ldf') {
    return [dbCategory(base, uri, name, entry, 'Frames / Signals', 'Frames')];
  }
  if (type === 'odx') {
    return ['Services', 'DIDs', 'DTCs', 'Routines'].map((cat) =>
      dbCategory(base, uri, name, entry, cat, cat)
    );
  }
  if (type === 'a2l') {
    return ['Characteristics', 'Measurements'].map((cat) =>
      dbCategory(base, uri, name, entry, cat, cat)
    );
  }
  if (type === 'someip') {
    return ['Services', 'Events', 'Fields'].map((cat) =>
      dbCategory(base, uri, name, entry, cat, cat)
    );
  }
  if (type === 'dds') {
    return ['Topics', 'Types'].map((cat) => dbCategory(base, uri, name, entry, cat, cat));
  }
  return [];
}

function dbCategory(
  base: string,
  uri: vscode.Uri,
  entryName: string,
  entry: ResourceEntry,
  label: string,
  catName: string
): ResourceTreeItem {
  return new ResourceTreeItem(
    `${base}:cat:${catName}`,
    'dbCategory',
    label,
    vscode.TreeItemCollapsibleState.Expanded,
    uri,
    entryName,
    entry,
    undefined,
    catName
  );
}

async function buildDatabaseChildren(element: ResourceTreeItem): Promise<ResourceTreeItem[]> {
  const all = await loadElementsForAlias(element.manifestUri!, element.entryName!);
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
    return [...messages.entries()].map(([msgName, signals]) => {
      const msgEl = all.find((e) => e.kind === 'message' && e.elementPath === msgName);
      return new ResourceTreeItem(
        `${element.nodeId}:msg:${msgName}`,
        'message',
        msgName,
        signals.length ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None,
        element.manifestUri,
        element.entryName,
        element.entry,
        msgEl
      );
    });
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
    return [...frames.keys()].map((frameName) =>
      new ResourceTreeItem(
        `${element.nodeId}:frame:${frameName}`,
        'frame',
        frameName,
        vscode.TreeItemCollapsibleState.Expanded,
        element.manifestUri,
        element.entryName,
        element.entry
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
    .map((el) => elementLeaf(element, el, 'el'));
}

function elementLeaf(parent: ResourceTreeItem, el: ResourceElementRef, prefix: string): ResourceTreeItem {
  const short = el.elementPath.split('.').pop() ?? el.elementPath;
  const label = el.summary ? `${short} — ${el.summary}` : short;
  return new ResourceTreeItem(
    `${parent.nodeId}:${prefix}:${el.fullAlias}`,
    'element',
    label,
    vscode.TreeItemCollapsibleState.None,
    parent.manifestUri,
    parent.entryName,
    parent.entry,
    el
  );
}
