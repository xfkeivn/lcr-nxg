import * as vscode from 'vscode';
import type { StepStatus } from '../types/ir';

const panels = new Map<string, vscode.WebviewPanel>();

export function registerSequencePanel(tcaseUri: vscode.Uri, panel: vscode.WebviewPanel): void {
  panels.set(tcaseUri.toString(), panel);
}

export function unregisterSequencePanel(tcaseUri: vscode.Uri): void {
  panels.delete(tcaseUri.toString());
}

export function getSequencePanel(tcaseUri: vscode.Uri): vscode.WebviewPanel | undefined {
  return panels.get(tcaseUri.toString());
}

export function postExecState(tcaseUri: vscode.Uri, stepId: string, status: StepStatus): void {
  const panel = panels.get(tcaseUri.toString());
  panel?.webview.postMessage({ type: 'execState', stepId, status });
}

export function postExecClear(tcaseUri: vscode.Uri): void {
  const panel = panels.get(tcaseUri.toString());
  panel?.webview.postMessage({ type: 'execClear' });
}

export function postExecHighlight(tcaseUri: vscode.Uri, stepId: string): void {
  const panel = panels.get(tcaseUri.toString());
  panel?.webview.postMessage({ type: 'execHighlight', stepId });
}
