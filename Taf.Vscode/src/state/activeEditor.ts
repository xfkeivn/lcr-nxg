import * as vscode from 'vscode';

let activeTcaseUri: vscode.Uri | null = null;

export function setActiveTcaseUri(uri: vscode.Uri | null): void {
  activeTcaseUri = uri;
}

export function getActiveTcaseUri(): vscode.Uri | null {
  return activeTcaseUri;
}
