import * as vscode from 'vscode';
import type { TestCaseIr, KeywordCall } from '../types/ir';
import { mergeRobotSections, robotToIr } from './robotSync';
import { findStep } from '../editors/mutations';
import { applyIrChange } from '../editors/applyIrChange';

/** Paired .robot path for a .tcase file (same basename). */
export function robotPathForTcase(tcaseUri: vscode.Uri): vscode.Uri {
  return tcaseUri.with({ path: tcaseUri.path.replace(/\.tcase$/i, '.robot') });
}

export async function syncIrToRobot(tcaseUri: vscode.Uri, ir: TestCaseIr): Promise<void> {
  const robotUri = robotPathForTcase(tcaseUri);
  let existing = '';
  try {
    existing = (await vscode.workspace.fs.readFile(robotUri)).toString();
  } catch {
    existing = '';
  }
  const text = mergeRobotSections(existing, ir);
  await vscode.workspace.fs.writeFile(robotUri, Buffer.from(text, 'utf8'));
}

export async function syncRobotToIr(tcaseUri: vscode.Uri): Promise<{ ir: TestCaseIr; warnings: string[] }> {
  const robotUri = robotPathForTcase(tcaseUri);
  const robotText = (await vscode.workspace.fs.readFile(robotUri)).toString();
  const tcaseText = (await vscode.workspace.fs.readFile(tcaseUri)).toString();
  const baseIr = JSON.parse(tcaseText) as TestCaseIr;
  const result = robotToIr(robotText, baseIr);
  await writeTcase(tcaseUri, result.ir);
  return result;
}

export async function writeTcase(tcaseUri: vscode.Uri, ir: TestCaseIr): Promise<void> {
  const text = JSON.stringify(ir, null, 2) + '\n';
  await vscode.workspace.fs.writeFile(tcaseUri, Buffer.from(text, 'utf8'));
}

export async function applyKeywordUpdate(
  tcaseUri: vscode.Uri,
  stepId: string,
  keywordCall: KeywordCall
): Promise<TestCaseIr> {
  return applyIrChange(tcaseUri, (ir) => {
    const step = findStep(ir, stepId);
    if (step) {
      step.keywordCall = keywordCall;
    }
  });
}
