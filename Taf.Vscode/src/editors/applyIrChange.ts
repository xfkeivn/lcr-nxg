import * as vscode from 'vscode';
import type { TestCaseIr } from '../types/ir';
import { syncIrToRobot } from '../sync/syncEngine';
import { refreshSequencePanel } from '../editors/SequenceEditorPanel';
import { getActiveTcaseUri } from '../state/activeEditor';

export async function replaceTcaseContent(tcaseUri: vscode.Uri, ir: TestCaseIr): Promise<boolean> {
  const doc = await vscode.workspace.openTextDocument(tcaseUri);
  const out = JSON.stringify(ir, null, 2) + '\n';
  if (doc.getText() === out) {
    return false;
  }

  const editor = vscode.window.visibleTextEditors.find(
    (e) => e.document.uri.toString() === tcaseUri.toString()
  );
  if (editor) {
    const fullRange = new vscode.Range(
      editor.document.positionAt(0),
      editor.document.positionAt(editor.document.getText().length)
    );
    return editor.edit((eb) => eb.replace(fullRange, out));
  }

  const edit = new vscode.WorkspaceEdit();
  const fullRange = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length));
  edit.replace(tcaseUri, fullRange, out);
  return vscode.workspace.applyEdit(edit);
}

export async function applyIrChange(
  tcaseUri: vscode.Uri,
  mutator: (ir: TestCaseIr) => void,
  options: { refreshPanel?: boolean; syncRobot?: boolean } = {}
): Promise<TestCaseIr> {
  const { refreshPanel = true, syncRobot = false } = options;
  const doc = await vscode.workspace.openTextDocument(tcaseUri);
  const ir = JSON.parse(doc.getText()) as TestCaseIr;
  mutator(ir);
  await replaceTcaseContent(tcaseUri, ir);
  if (syncRobot) {
    await syncIrToRobot(tcaseUri, ir);
  }
  if (refreshPanel) {
    refreshSequencePanel(tcaseUri, ir);
  }
  return ir;
}

export async function readTcaseIr(tcaseUri: vscode.Uri): Promise<TestCaseIr> {
  const doc = await vscode.workspace.openTextDocument(tcaseUri);
  return JSON.parse(doc.getText()) as TestCaseIr;
}

/** Save active .tcase when focus is on TAF webviews (sequence / step properties). */
export async function saveActiveTcase(): Promise<boolean> {
  const uri = getActiveTcaseUri();
  if (!uri) {
    return false;
  }
  const doc =
    vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString()) ??
    (await vscode.workspace.openTextDocument(uri));

  if (doc.isDirty) {
    return doc.save();
  }

  const active = vscode.window.activeTextEditor;
  if (active?.document.uri.toString() === uri.toString() && active.document.isDirty) {
    return active.document.save();
  }

  return false;
}

/** Panel / tab title prefix when .tcase has unsaved edits. */
export function tcaseTitleLabel(document: vscode.TextDocument, prefix = '序列表: '): string {
  const rel = vscode.workspace.asRelativePath(document.uri);
  return document.isDirty ? `● ${prefix}${rel}` : `${prefix}${rel}`;
}
