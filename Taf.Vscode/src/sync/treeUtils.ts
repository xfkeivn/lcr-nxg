import type { StepNodeType, TestStep } from '../types/ir';

export const END_SUFFIX = '__end';

const BLOCK_TYPES: StepNodeType[] = ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'];

export function isEndMarkerId(id: string): boolean {
  return id.endsWith(END_SUFFIX);
}

export function blockIdFromEnd(id: string): string {
  return id.slice(0, -END_SUFFIX.length);
}

export function isBlockStep(step: TestStep): boolean {
  return BLOCK_TYPES.includes(step.nodeType);
}

export function findStepParent(
  steps: TestStep[],
  id: string,
  parent: TestStep[] | null = null
): { container: TestStep[]; index: number; parent: TestStep[] | null; step: TestStep } | null {
  const idx = steps.findIndex((s) => s.id === id);
  if (idx >= 0) {
    return { container: steps, index: idx, parent, step: steps[idx] };
  }
  for (const s of steps) {
    if (s.children) {
      const found = findStepParent(s.children, id, s.children);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function cloneSteps(steps: TestStep[]): TestStep[] {
  return steps.map((s) => ({
    ...s,
    children: s.children ? cloneSteps(s.children) : s.children,
  }));
}

function replaceContainer(
  steps: TestStep[],
  oldContainer: TestStep[],
  newContainer: TestStep[]
): TestStep[] {
  if (steps === oldContainer) {
    return newContainer;
  }
  return steps.map((s) =>
    s.children ? { ...s, children: replaceContainer(s.children, oldContainer, newContainer) } : s
  );
}

function setChildrenAt(
  steps: TestStep[],
  blockId: string,
  children: TestStep[]
): TestStep[] {
  return steps.map((s) => {
    if (s.id === blockId) {
      return { ...s, children };
    }
    if (s.children) {
      return { ...s, children: setChildrenAt(s.children, blockId, children) };
    }
    return s;
  });
}

function extractStep(steps: TestStep[], id: string): { steps: TestStep[]; step: TestStep | null } {
  const loc = findStepParent(steps, id);
  if (!loc) {
    return { steps, step: null };
  }
  const container = [...loc.container];
  const [step] = container.splice(loc.index, 1);
  const newSteps = loc.parent === null ? container : replaceContainer(steps, loc.container, container);
  return { steps: newSteps, step };
}

function insertAt(
  steps: TestStep[],
  container: TestStep[],
  index: number,
  step: TestStep
): TestStep[] {
  const next = [...container];
  next.splice(index, 0, step);
  if (container === steps) {
    return next;
  }
  return replaceContainer(steps, container, next);
}

function insertIntoBlockChildren(
  steps: TestStep[],
  blockId: string,
  index: number,
  step: TestStep
): TestStep[] {
  const block = findStepParent(steps, blockId);
  if (!block) {
    return steps;
  }
  const children = [...(block.step.children ?? [])];
  children.splice(index, 0, step);
  return setChildrenAt(steps, blockId, children);
}

function resolveDropTarget(
  steps: TestStep[],
  targetId: string,
  position: 'before' | 'after'
): { mode: 'container'; container: TestStep[]; index: number } | { mode: 'block'; blockId: string; index: number } | null {
  if (isEndMarkerId(targetId)) {
    const blockId = blockIdFromEnd(targetId);
    if (!findStepParent(steps, blockId)) {
      return null;
    }
    if (position === 'before') {
      const block = findStepParent(steps, blockId)!;
      return { mode: 'block', blockId, index: block.step.children?.length ?? 0 };
    }
    const block = findStepParent(steps, blockId)!;
    return { mode: 'container', container: block.container, index: block.index + 1 };
  }

  const dst = findStepParent(steps, targetId);
  if (!dst) {
    return null;
  }

  if (isBlockStep(dst.step) && position === 'after') {
    return { mode: 'block', blockId: dst.step.id, index: 0 };
  }

  return {
    mode: 'container',
    container: dst.container,
    index: position === 'before' ? dst.index : dst.index + 1,
  };
}

function containsId(steps: TestStep[], id: string): boolean {
  for (const s of steps) {
    if (s.id === id) {
      return true;
    }
    if (s.children && containsId(s.children, id)) {
      return true;
    }
  }
  return false;
}

/** Move step before/after target row (supports virtual END rows and block children). */
export function moveStepRelative(
  steps: TestStep[],
  stepId: string,
  targetId: string,
  position: 'before' | 'after'
): { steps: TestStep[]; changed: boolean } {
  if (stepId === targetId || isEndMarkerId(stepId)) {
    return { steps, changed: false };
  }

  const rawTargetId = isEndMarkerId(targetId) ? blockIdFromEnd(targetId) : targetId;
  if (stepId === rawTargetId) {
    return { steps, changed: false };
  }

  const srcLoc = findStepParent(steps, stepId);
  if (!srcLoc) {
    return { steps, changed: false };
  }

  if (srcLoc.step.children && containsId(srcLoc.step.children, rawTargetId)) {
    return { steps, changed: false };
  }

  if (isBlockStep(srcLoc.step) && (rawTargetId === srcLoc.step.id || containsId(srcLoc.step.children ?? [], rawTargetId))) {
    const targetInOwnBlock =
      rawTargetId === srcLoc.step.id ||
      (srcLoc.step.children?.some((c) => c.id === rawTargetId) ?? false) ||
      (isEndMarkerId(targetId) && blockIdFromEnd(targetId) === srcLoc.step.id);
    if (targetInOwnBlock && position === 'after' && rawTargetId === srcLoc.step.id) {
      return { steps, changed: false };
    }
  }

  const extracted = extractStep(steps, stepId);
  if (!extracted.step) {
    return { steps, changed: false };
  }

  const target = resolveDropTarget(extracted.steps, targetId, position);
  if (!target) {
    return { steps, changed: false };
  }

  let result: TestStep[];
  if (target.mode === 'block') {
    result = insertIntoBlockChildren(extracted.steps, target.blockId, target.index, extracted.step);
  } else {
    result = insertAt(extracted.steps, target.container, target.index, extracted.step);
  }

  return { steps: result, changed: true };
}

export function reorderAmongSiblings(
  steps: TestStep[],
  stepId: string,
  targetStepId: string
): { steps: TestStep[]; changed: boolean } {
  return moveStepRelative(steps, stepId, targetStepId, 'before');
}
