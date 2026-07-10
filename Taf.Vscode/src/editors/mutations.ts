import type { Argument, KeywordCall, StepNodeType, TestCaseIr, TestStep } from '../types/ir';

export type StepSection = 'setup' | 'steps' | 'teardown' | 'meta';

export function getSectionSteps(ir: TestCaseIr, section: StepSection): TestStep[] {
  switch (section) {
    case 'setup':
      return ir.setup ?? [];
    case 'teardown':
      return ir.teardown ?? [];
    case 'meta':
      return [];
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
    case 'meta':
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
  if (afterId === null) {
    return [...steps, newStep];
  }

  const loc = findStepInTree(steps, afterId);
  if (!loc) {
    return [...steps, newStep];
  }

  if (isBlockStep(loc.step)) {
    const children = [...(loc.step.children ?? [])];
    children.push(newStep);
    return setChildrenAt(steps, loc.step.id, children);
  }

  const container = [...loc.container];
  container.splice(loc.index + 1, 0, newStep);
  return loc.parent === null ? container : replaceContainerInTree(steps, loc.container, container);
}

function findStepInTree(
  steps: TestStep[],
  id: string,
  container: TestStep[] = steps,
  parent: TestStep[] | null = null
): { container: TestStep[]; index: number; parent: TestStep[] | null; step: TestStep } | null {
  const idx = container.findIndex((s) => s.id === id);
  if (idx >= 0) {
    return { container, index: idx, parent, step: container[idx] };
  }
  for (const s of container) {
    if (s.children) {
      const found = findStepInTree(steps, id, s.children, s.children);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function setChildrenAt(steps: TestStep[], blockId: string, children: TestStep[]): TestStep[] {
  return steps.map((s) => {
    if (s.id === blockId) {
      return { ...s, children, metadata: { ...s.metadata, ui: { ...s.metadata?.ui, expanded: true } } };
    }
    if (s.children) {
      return { ...s, children: setChildrenAt(s.children, blockId, children) };
    }
    return s;
  });
}

function replaceContainerInTree(
  steps: TestStep[],
  oldContainer: TestStep[],
  newContainer: TestStep[]
): TestStep[] {
  if (steps === oldContainer) {
    return newContainer;
  }
  return steps.map((s) =>
    s.children ? { ...s, children: replaceContainerInTree(s.children, oldContainer, newContainer) } : s
  );
}

function isBlockStep(step: TestStep): boolean {
  return ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'].includes(step.nodeType);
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
  const id = `step-${Date.now()}`;
  if (nodeType === 'If') {
    return {
      id,
      nodeType: 'If',
      keywordCall: keywordCall ?? {
        library: 'BuiltIn',
        name: 'Run Keyword If',
        arguments: [{ value: '${condition}', valueType: 'expression' }],
      },
      children: [],
      metadata: { ui: { expanded: true } },
    };
  }
  if (nodeType === 'For') {
    return {
      id,
      nodeType: 'For',
      keywordCall: keywordCall ?? {
        library: 'BuiltIn',
        name: 'FOR',
        arguments: [
          { value: '${i}', valueType: 'variable' },
          { value: 'IN RANGE  3', valueType: 'literal' },
        ],
      },
      children: [],
      metadata: { ui: { expanded: true } },
    };
  }
  return {
    id,
    nodeType,
    keywordCall:
      keywordCall ??
      (nodeType === 'Keyword'
        ? { library: 'BuiltIn', name: 'Log', arguments: [{ value: 'New step', valueType: 'literal' }] }
        : undefined),
    children: ['Sequence'].includes(nodeType) ? [] : undefined,
    metadata: isBlockStep({ nodeType } as TestStep) ? { ui: { expanded: true } } : undefined,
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
