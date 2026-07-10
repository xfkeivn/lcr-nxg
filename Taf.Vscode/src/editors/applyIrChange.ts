import * as vscode from 'vscode';
import type { TestCaseIr } from '../types/ir';
import { syncIrToRobot } from '../sync/syncEngine';
import { refreshSequencePanel } from '../editors/SequenceEditorPanel';

export async function applyIrChange(
  tcaseUri: vscode.Uri,
  mutator: (ir: TestCaseIr) => void,
  options: { refreshPanel?: boolean; syncRobot?: boolean } = {}
): Promise<TestCaseIr> {
  const { refreshPanel = true, syncRobot = true } = options;
  const text = (await vscode.workspace.fs.readFile(tcaseUri)).toString();
  const ir = JSON.parse(text) as TestCaseIr;
  mutator(ir);
  const out = JSON.stringify(ir, null, 2) + '\n';
  await vscode.workspace.fs.writeFile(tcaseUri, Buffer.from(out, 'utf8'));
  if (syncRobot) {
    await syncIrToRobot(tcaseUri, ir);
  }
  if (refreshPanel) {
    refreshSequencePanel(tcaseUri, ir);
  }
  return ir;
}
