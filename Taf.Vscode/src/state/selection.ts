import * as vscode from 'vscode';

/** Shared selection state between sequence editor and Step Properties panel. */

let selectedStepId: string | null = null;
let selectedStep: unknown = null;

const onChangeEmitter = new vscode.EventEmitter<void>();
export const onSelectionChanged = onChangeEmitter.event;

export function setSelectedStep(stepId: string | null, step: unknown): void {
  selectedStepId = stepId;
  selectedStep = step;
  onChangeEmitter.fire();
}

export function getSelectedStep(): { stepId: string | null; step: unknown } {
  return { stepId: selectedStepId, step: selectedStep };
}
