import type { WebviewApi } from 'vscode-webview';

declare function acquireVsCodeApi<T>(): WebviewApi<T>;

export interface VsCodeState {
  selectedStepId?: string;
  activeSection?: 'setup' | 'steps' | 'teardown';
}

const vscode = acquireVsCodeApi<VsCodeState>();

export function postMessage(message: unknown): void {
  vscode.postMessage(message);
}

export function getState(): VsCodeState | undefined {
  return vscode.getState();
}

export function setState(state: VsCodeState): void {
  vscode.setState(state);
}

export function onMessage(handler: (event: MessageEvent) => void): () => void {
  window.addEventListener('message', handler);
  return () => window.removeEventListener('message', handler);
}
