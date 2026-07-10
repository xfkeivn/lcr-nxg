import * as vscode from 'vscode';
import type { ResourceAliasConfig } from './types';

export interface ResourceSelection {
  aliasName: string;
  config: ResourceAliasConfig;
  manifestUri: vscode.Uri;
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
