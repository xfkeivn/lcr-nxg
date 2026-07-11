import * as vscode from 'vscode';
import { bindSequenceEditor } from './sequenceEditorCore';
import { getDistResourceRoots } from './webviewAssets';
import { getActiveTcaseUri, setActiveTcaseUri } from '../state/activeEditor';
import { registerSequencePanel, unregisterSequencePanel } from './sequenceEditorPanelRegistry';

const panelType = 'tafSequenceEditor';
const panels = new Map<string, vscode.WebviewPanel>();

export async function openSequenceEditorPanel(
  context: vscode.ExtensionContext,
  resource?: vscode.Uri
): Promise<void> {
  const uri = resource ?? vscode.window.activeTextEditor?.document.uri;
  if (!uri) {
    void vscode.window.showWarningMessage('请选择一个 .tcase 文件');
    return;
  }
  if (!uri.fsPath.toLowerCase().endsWith('.tcase')) {
    void vscode.window.showWarningMessage('仅支持 .tcase 文件');
    return;
  }

  const key = uri.toString();
  const existing = panels.get(key);
  if (existing) {
    existing.reveal(vscode.ViewColumn.Active);
    setActiveTcaseUri(uri);
    return;
  }

  const document = await vscode.workspace.openTextDocument(uri);

  const panel = vscode.window.createWebviewPanel(
    panelType,
    `序列表: ${vscode.workspace.asRelativePath(document.uri)}`,
    vscode.ViewColumn.Active,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: getDistResourceRoots(context.extensionUri),
    }
  );

  panels.set(key, panel);
  registerSequencePanel(uri, panel);
  panel.onDidDispose(() => {
    panels.delete(key);
    unregisterSequencePanel(uri);
    if (getActiveTcaseUri()?.toString() === key) {
      setActiveTcaseUri(null);
    }
  });

  setActiveTcaseUri(uri);
  bindSequenceEditor(context, panel, document);
  await vscode.window.showTextDocument(document, {
    viewColumn: panel.viewColumn,
    preserveFocus: true,
    preview: false,
  });
  void vscode.commands.executeCommand('taf.stepProperties.focus');
}

/** Refresh open sequence panel after external .tcase edit. */
export function refreshSequencePanel(tcaseUri: vscode.Uri, ir: unknown): void {
  const panel = panels.get(tcaseUri.toString());
  if (panel) {
    panel.webview.postMessage({ type: 'load', document: ir });
  }
}

/** Close sequence editor for a test case (e.g. after delete/rename). */
export function closeSequenceEditorPanel(tcaseUri: vscode.Uri): void {
  panels.get(tcaseUri.toString())?.dispose();
}
