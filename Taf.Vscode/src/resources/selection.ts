import * as vscode from 'vscode';
import type { ResourceElementKind, ResourceEntry } from './types';

export interface ResourceSelection {
  entryName: string;
  entry: ResourceEntry;
  manifestUri: vscode.Uri;
}

/** Serializable tree command payload (no TreeItem circular refs). */
export interface ResourceItemRef {
  entryName: string;
  entry: ResourceEntry;
  manifestUri: string;
}

export function resourceItemRef(
  manifestUri: vscode.Uri,
  entryName: string,
  entry: ResourceEntry
): ResourceItemRef {
  return { entryName, entry, manifestUri: manifestUri.toString() };
}

export function manifestUriFromRef(ref: ResourceItemRef | ResourceSelection): vscode.Uri {
  return typeof ref.manifestUri === 'string' ? vscode.Uri.parse(ref.manifestUri) : ref.manifestUri;
}

/** Serializable tree command payload for resource element insert. */
export interface ResourceElementItemRef {
  alias: string;
  elementPath: string;
  fullAlias: string;
  kind: ResourceElementKind;
  library: string;
  keyword: string;
  defaultArgs: string[];
  summary?: string;
}

export function resourceElementRef(el: {
  alias: string;
  elementPath: string;
  fullAlias: string;
  kind: ResourceElementKind;
  library: string;
  keyword: string;
  defaultArgs?: string[];
  summary?: string;
}): ResourceElementItemRef {
  return {
    alias: el.alias,
    elementPath: el.elementPath,
    fullAlias: el.fullAlias,
    kind: el.kind,
    library: el.library,
    keyword: el.keyword,
    defaultArgs: el.defaultArgs ?? [],
    summary: el.summary,
  };
}

export function normalizeResourceElementRef(arg: unknown): ResourceElementItemRef | null {
  if (!arg || typeof arg !== 'object') {
    return null;
  }
  const record = arg as Record<string, unknown>;
  const nested =
    record.element && typeof record.element === 'object'
      ? (record.element as Record<string, unknown>)
      : record;
  if (!nested.fullAlias || !nested.library || !nested.keyword) {
    return null;
  }
  return {
    alias: String(nested.alias ?? ''),
    elementPath: String(nested.elementPath ?? ''),
    fullAlias: String(nested.fullAlias),
    kind: nested.kind as ResourceElementKind,
    library: String(nested.library),
    keyword: String(nested.keyword),
    defaultArgs: Array.isArray(nested.defaultArgs) ? nested.defaultArgs.map(String) : [],
    summary: nested.summary ? String(nested.summary) : undefined,
  };
}

let selection: ResourceSelection | null = null;

const onChangeEmitter = new vscode.EventEmitter<void>();
export const onResourceSelectionChanged = onChangeEmitter.event;

export function setResourceSelection(sel: ResourceSelection | null): void {
  selection = sel;
  onChangeEmitter.fire();
}

export function getResourceSelection(): ResourceSelection | null {
  return selection;
}
