import * as vscode from 'vscode';
import { closeSequenceEditorPanel } from '../editors/SequenceEditorPanel';
import type { TestCaseItemRef } from '../panels/ProjectExplorerProvider';
import { readSuite, writeSuite } from './suiteManager';
import { syncIrToRobot } from '../sync/syncEngine';
import type { TestCaseIr } from '../types/ir';

async function deleteIfExists(uri: vscode.Uri): Promise<void> {
  try {
    await vscode.workspace.fs.delete(uri);
  } catch {
    /* ignore */
  }
}

function groupBySuite(refs: TestCaseItemRef[]): Map<string, TestCaseItemRef[]> {
  const map = new Map<string, TestCaseItemRef[]>();
  for (const ref of refs) {
    const list = map.get(ref.suiteJsonUri) ?? [];
    list.push(ref);
    map.set(ref.suiteJsonUri, list);
  }
  return map;
}

export function suggestUniqueTestId(base: string, existing: string[]): string {
  const taken = new Set(existing);
  if (!taken.has(base)) {
    return base;
  }
  let candidate = `${base}_copy`;
  if (!taken.has(candidate)) {
    return candidate;
  }
  let n = 2;
  while (taken.has(`${base}_copy${n}`)) {
    n++;
  }
  return `${base}_copy${n}`;
}

export async function deleteTestCases(refs: TestCaseItemRef[]): Promise<void> {
  const bySuite = groupBySuite(refs);
  for (const [suiteJsonUri, items] of bySuite) {
    const suiteUri = vscode.Uri.parse(suiteJsonUri);
    const suite = await readSuite(suiteUri);
    if (!suite) {
      continue;
    }

    const suiteDir = vscode.Uri.joinPath(suiteUri, '..');
    const idSet = new Set(items.map((i) => i.testId));

    for (const item of items) {
      const tcaseUri = vscode.Uri.parse(item.tcaseUri);
      const robotUri = vscode.Uri.joinPath(suiteDir, `${item.testId}.robot`);
      closeSequenceEditorPanel(tcaseUri);
      await deleteIfExists(tcaseUri);
      await deleteIfExists(robotUri);
    }

    suite.testCaseRefs = suite.testCaseRefs.filter((r) => !idSet.has(r.id));
    await writeSuite(suiteUri, suite);
  }
}

export async function duplicateTestCase(
  source: TestCaseItemRef,
  newTestId: string,
  newTitle: string
): Promise<vscode.Uri> {
  const suiteUri = vscode.Uri.parse(source.suiteJsonUri);
  const suite = await readSuite(suiteUri);
  if (!suite) {
    throw new Error('找不到 Test Suite');
  }
  if (suite.testCaseRefs.some((r) => r.id === newTestId)) {
    throw new Error(`Test Case ID 已存在: ${newTestId}`);
  }

  const suiteDir = vscode.Uri.joinPath(suiteUri, '..');
  const srcTcase = vscode.Uri.parse(source.tcaseUri);
  const ir = JSON.parse((await vscode.workspace.fs.readFile(srcTcase)).toString()) as TestCaseIr;
  ir.id = newTestId;
  ir.name = newTitle;

  const tcaseUri = vscode.Uri.joinPath(suiteDir, `${newTestId}.tcase`);
  const robotFile = `${newTestId}.robot`;

  await vscode.workspace.fs.writeFile(
    tcaseUri,
    Buffer.from(JSON.stringify(ir, null, 2) + '\n', 'utf8')
  );
  await syncIrToRobot(tcaseUri, ir);

  suite.testCaseRefs.push({ id: newTestId, file: robotFile, title: newTitle });
  await writeSuite(suiteUri, suite);
  return tcaseUri;
}

export async function renameTestCase(
  source: TestCaseItemRef,
  newTestId: string,
  newTitle: string
): Promise<vscode.Uri> {
  const suiteUri = vscode.Uri.parse(source.suiteJsonUri);
  const suite = await readSuite(suiteUri);
  if (!suite) {
    throw new Error('找不到 Test Suite');
  }

  const refIndex = suite.testCaseRefs.findIndex((r) => r.id === source.testId);
  if (refIndex < 0) {
    throw new Error(`Test Case 不在 Suite 中: ${source.testId}`);
  }

  if (newTestId !== source.testId && suite.testCaseRefs.some((r) => r.id === newTestId)) {
    throw new Error(`Test Case ID 已存在: ${newTestId}`);
  }

  const suiteDir = vscode.Uri.joinPath(suiteUri, '..');
  const oldTcase = vscode.Uri.parse(source.tcaseUri);
  const ir = JSON.parse((await vscode.workspace.fs.readFile(oldTcase)).toString()) as TestCaseIr;
  ir.id = newTestId;
  ir.name = newTitle;

  closeSequenceEditorPanel(oldTcase);

  if (newTestId !== source.testId) {
    const newTcase = vscode.Uri.joinPath(suiteDir, `${newTestId}.tcase`);
    await vscode.workspace.fs.writeFile(
      newTcase,
      Buffer.from(JSON.stringify(ir, null, 2) + '\n', 'utf8')
    );
    await syncIrToRobot(newTcase, ir);
    await deleteIfExists(oldTcase);
    await deleteIfExists(vscode.Uri.joinPath(suiteDir, `${source.testId}.robot`));
    suite.testCaseRefs[refIndex] = {
      id: newTestId,
      file: `${newTestId}.robot`,
      title: newTitle,
    };
    await writeSuite(suiteUri, suite);
    return newTcase;
  }

  await vscode.workspace.fs.writeFile(
    oldTcase,
    Buffer.from(JSON.stringify(ir, null, 2) + '\n', 'utf8')
  );
  await syncIrToRobot(oldTcase, ir);
  suite.testCaseRefs[refIndex] = {
    id: newTestId,
    file: `${newTestId}.robot`,
    title: newTitle,
  };
  await writeSuite(suiteUri, suite);
  return oldTcase;
}
