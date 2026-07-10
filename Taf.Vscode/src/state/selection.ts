import * as vscode from 'vscode';
import type { MetaField, StepColumnField, StepSection } from '../types/ir';

export type SelectionTarget =
  | { kind: 'step'; stepId: string; field: StepColumnField; section: StepSection }
  | { kind: 'meta'; field: MetaField };

let selection: SelectionTarget | null = null;
let selectedStep: unknown = null;

const onChangeEmitter = new vscode.EventEmitter<void>();
export const onSelectionChanged = onChangeEmitter.event;

export function setStepSelection(
  stepId: string,
  step: unknown,
  field: StepColumnField,
  section: StepSection
): void {
  selection = { kind: 'step', stepId, field, section };
  selectedStep = step;
  onChangeEmitter.fire();
}

export function setMetaSelection(field: MetaField): void {
  selection = { kind: 'meta', field };
  selectedStep = null;
  onChangeEmitter.fire();
}

export function clearSelection(): void {
  selection = null;
  selectedStep = null;
  onChangeEmitter.fire();
}

export function getSelection(): {
  selection: SelectionTarget | null;
  step: unknown;
} {
  return { selection, step: selectedStep };
}

/** @deprecated use getSelection */
export function getSelectedStep(): { stepId: string | null; step: unknown } {
  if (selection?.kind === 'step') {
    return { stepId: selection.stepId, step: selectedStep };
  }
  return { stepId: null, step: null };
}
