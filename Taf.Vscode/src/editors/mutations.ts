import type { Argument, KeywordCall, StepNodeType, TestCaseIr, TestStep } from '../types/ir';

export type StepSection = 'setup' | 'steps' | 'teardown';

export function getSectionSteps(ir: TestCaseIr, section: StepSection): TestStep[] {
  switch (section) {
    case 'setup':
      return ir.setup ?? [];
    case 'teardown':
      return ir.teardown ?? [];
    default:
      return ir.steps;
  }
}

export function setSectionSteps(ir: TestCaseIr, section: StepSection, steps: TestStep[]): void {
  switch (section) {
    case 'setup':
      ir.setup = steps;
      break;
    case 'teardown':
      ir.teardown = steps;
      break;
    default:
      ir.steps = steps;
  }
}

export interface StepLocation {
  section: StepSection;
  container: TestStep[];
  index: number;
  step: TestStep;
}

export function findStepLocation(ir: TestCaseIr, id: string): StepLocation | null {
  for (const section of ['setup', 'steps', 'teardown'] as StepSection[]) {
    const found = findInContainer(getSectionSteps(ir, section), id, section);
    if (found) {
      return found;
    }
  }
  return null;
}

function findInContainer(
  container: TestStep[],
  id: string,
  section: StepSection,
  parent: TestStep[] = container
): StepLocation | null {
  const index = container.findIndex((s) => s.id === id);
  if (index >= 0) {
    return { section, container: parent, index, step: container[index] };
  }
  for (const s of container) {
    if (s.children) {
      const found = findInContainer(s.children, id, section, s.children);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

export function findStep(ir: TestCaseIr, id: string): TestStep | null {
  return findStepLocation(ir, id)?.step ?? null;
}

export function insertAfter(
  steps: TestStep[],
  afterId: string | null,
  newStep: TestStep
): TestStep[] {
  const copy = [...steps];
  if (afterId === null) {
    copy.push(newStep);
    return copy;
  }
  const idx = copy.findIndex((s) => s.id === afterId);
  if (idx >= 0) {
    copy.splice(idx + 1, 0, newStep);
    return copy;
  }
  return copy.map((s) =>
    s.children ? { ...s, children: insertAfter(s.children, afterId, newStep) } : s
  );
}

export function deleteFromTree(steps: TestStep[], id: string): TestStep[] {
  return steps
    .filter((s) => s.id !== id)
    .map((s) => ({ ...s, children: s.children ? deleteFromTree(s.children, id) : undefined }));
}

export function moveInTree(steps: TestStep[], id: string, direction: 'up' | 'down'): TestStep[] {
  const copy = [...steps];
  const idx = copy.findIndex((s) => s.id === id);
  if (idx >= 0) {
    const swap = direction === 'up' ? idx - 1 : idx + 1;
    if (swap >= 0 && swap < copy.length) {
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
    }
    return copy;
  }
  return copy.map((s) => ({
    ...s,
    children: s.children ? moveInTree(s.children, id, direction) : undefined,
  }));
}

export function createStep(nodeType: StepNodeType, keywordCall?: KeywordCall): TestStep {
  return {
    id: `step-${Date.now()}`,
    nodeType,
    keywordCall:
      keywordCall ??
      (nodeType === 'Keyword'
        ? { library: 'BuiltIn', name: 'Log', arguments: [{ value: 'New step', valueType: 'literal' }] }
        : undefined),
    children: ['If', 'For', 'Sequence'].includes(nodeType) ? [] : undefined,
    metadata: { ui: { expanded: true } },
  };
}

export function createKeywordStep(library: string, name: string, args: Argument[] = []): TestStep {
  return createStep('Keyword', {
    library,
    name,
    arguments: args.length ? args : [{ value: '', valueType: 'literal' }],
  });
}

export function flattenSteps(steps: TestStep[]): TestStep[] {
  const out: TestStep[] = [];
  for (const s of steps) {
    out.push(s);
    if (s.children && (s.metadata?.ui?.expanded ?? true)) {
      out.push(...flattenSteps(s.children));
    }
  }
  return out;
}
