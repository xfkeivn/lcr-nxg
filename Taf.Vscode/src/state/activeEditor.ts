import * as vscode from 'vscode';

let activeTcaseUri: vscode.Uri | null = null;

const CONTEXT_HAS_ACTIVE = 'taf.hasActiveTcase';

export function setActiveTcaseUri(uri: vscode.Uri | null): void {
  activeTcaseUri = uri;
  void vscode.commands.executeCommand('setContext', CONTEXT_HAS_ACTIVE, Boolean(uri));
}

export function getActiveTcaseUri(): vscode.Uri | null {
  return activeTcaseUri;
}
