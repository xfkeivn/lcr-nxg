import * as vscode from 'vscode';
import { getActiveTcaseUri } from '../state/activeEditor';
import { getSelectedStep } from '../state/selection';
import { applyIrChange } from '../editors/applyIrChange';
import {
  createKeywordStep,
  getSectionSteps,
  insertAfter,
  setSectionSteps,
} from '../editors/mutations';
import { resolveInsertAnchor } from '../editors/unifiedStepMove';
import { normalizeResourceElementRef, type ResourceElementItemRef } from './selection';

export async function insertResourceElement(arg: unknown): Promise<void> {
  const element = normalizeResourceElementRef(arg);
  if (!element) {
    void vscode.window.showWarningMessage('无法识别资源元素，请从 Resources 树重新选择');
    return;
  }

  const tcaseUri = getActiveTcaseUri();
  if (!tcaseUri) {
    void vscode.window.showWarningMessage('请先打开序列表编辑器');
    return;
  }

  const { stepId } = getSelectedStep();

  const args = element.defaultArgs.map((value) => ({
    value,
    valueType: (/^\$\{/.test(value) ? 'variable' : 'literal') as 'variable' | 'literal',
  }));

  await applyIrChange(tcaseUri, (ir) => {
    const anchor = resolveInsertAnchor(ir, stepId);
    const steps = getSectionSteps(ir, anchor.section);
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
    setSectionSteps(ir, anchor.section, insertAfter(steps, anchor.afterId, newStep));
  });

  void vscode.window.setStatusBarMessage(`已插入别名: ${element.fullAlias}`, 2500);
}

export type { ResourceElementItemRef };
