import * as vscode from 'vscode';
import { getActiveTcaseUri } from '../state/activeEditor';
import { getSelectedStep } from '../state/selection';
import { applyIrChange } from '../editors/applyIrChange';
import {
  createKeywordStep,
  getSectionSteps,
  insertAfter,
  setSectionSteps,
  type StepSection,
} from '../editors/mutations';
import type { ResourceElementRef } from './types';

export async function insertResourceElement(element: ResourceElementRef): Promise<void> {
  const tcaseUri = getActiveTcaseUri();
  if (!tcaseUri) {
    void vscode.window.showWarningMessage('请先打开序列表编辑器');
    return;
  }

  const { stepId } = getSelectedStep();
  const section: StepSection = 'steps';

  const args = element.defaultArgs.map((value) => ({
    value,
    valueType: (/^\$\{/.test(value) ? 'variable' : 'literal') as 'variable' | 'literal',
  }));

  await applyIrChange(tcaseUri, (ir) => {
    const steps = getSectionSteps(ir, section);
    const newStep = createKeywordStep(element.library, element.keyword, args);
    newStep.metadata = {
      ...newStep.metadata,
      resourceRef: {
        alias: element.fullAlias,
        kind: element.elementPath,
        elementKind: element.kind,
      },
    };
    if (element.summary) {
      newStep.comment = `${element.fullAlias} — ${element.summary}`;
    }
    setSectionSteps(ir, section, insertAfter(steps, stepId, newStep));
  });

  void vscode.window.setStatusBarMessage(`已插入别名: ${element.fullAlias}`, 2500);
}
