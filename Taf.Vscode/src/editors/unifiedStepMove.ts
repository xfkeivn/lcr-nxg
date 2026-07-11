import type { TestCaseIr, TestStep } from '../types/ir';
import { deleteFromTree, findStepLocation, getSectionSteps, insertAfter, setSectionSteps, type StepSection } from './mutations';
import { isEndMarkerId, moveStepRelative } from '../sync/treeUtils';

export const SECTION_HEADER = {
  setup: '__section_setup',
  steps: '__section_steps',
  teardown: '__section_teardown',
} as const;

type ResolvedTarget = {
  section: StepSection;
  anchorId: string | null;
  position: 'before' | 'after';
};

function insertBeforeInTree(steps: TestStep[], beforeId: string, step: TestStep): TestStep[] {
  const idx = steps.findIndex((s) => s.id === beforeId);
  if (idx >= 0) {
    const next = [...steps];
    next.splice(idx, 0, step);
    return next;
  }
  return steps.map((s) =>
    s.children ? { ...s, children: insertBeforeInTree(s.children, beforeId, step) } : s
  );
}

function resolveUnifiedTarget(
  ir: TestCaseIr,
  targetId: string,
  position: 'before' | 'after'
): ResolvedTarget | null {
  if (targetId === SECTION_HEADER.setup) {
    if (position === 'before') {
      return null;
    }
    const first = ir.setup?.[0];
    return first
      ? { section: 'setup', anchorId: first.id, position: 'before' }
      : { section: 'setup', anchorId: null, position: 'after' };
  }

  if (targetId === SECTION_HEADER.steps) {
    if (position === 'before') {
      const lastSetup = ir.setup?.length ? ir.setup[ir.setup.length - 1] : undefined;
      return lastSetup
        ? { section: 'setup', anchorId: lastSetup.id, position: 'after' }
        : { section: 'setup', anchorId: null, position: 'after' };
    }
    const first = ir.steps[0];
    return first
      ? { section: 'steps', anchorId: first.id, position: 'before' }
      : { section: 'steps', anchorId: null, position: 'after' };
  }

  if (targetId === SECTION_HEADER.teardown) {
    if (position === 'before') {
      const lastMain = ir.steps.length ? ir.steps[ir.steps.length - 1] : undefined;
      return lastMain
        ? { section: 'steps', anchorId: lastMain.id, position: 'after' }
        : { section: 'steps', anchorId: null, position: 'after' };
    }
    const first = ir.teardown?.[0];
    return first
      ? { section: 'teardown', anchorId: first.id, position: 'before' }
      : { section: 'teardown', anchorId: null, position: 'after' };
  }

  if (isEndMarkerId(targetId)) {
    const blockId = targetId.replace(/__end$/, '');
    const loc = findStepLocation(ir, blockId);
    if (!loc) {
      return null;
    }
    return { section: loc.section, anchorId: targetId, position };
  }

  const loc = findStepLocation(ir, targetId);
  if (!loc) {
    return null;
  }
  return { section: loc.section, anchorId: targetId, position };
}

function insertIntoSection(
  steps: TestStep[],
  step: TestStep,
  target: ResolvedTarget
): TestStep[] {
  if (!target.anchorId) {
    return [...steps, step];
  }

  if (isEndMarkerId(target.anchorId)) {
    const withStep = [...steps, step];
    const result = moveStepRelative(withStep, step.id, target.anchorId, target.position);
    return result.changed ? result.steps : withStep;
  }

  if (target.position === 'before') {
    return insertBeforeInTree(steps, target.anchorId, step);
  }

  return insertAfter(steps, target.anchorId, step);
}

/** Move a step within unified setup → steps → teardown layout. */
export function moveStepUnified(
  ir: TestCaseIr,
  stepId: string,
  targetId: string,
  position: 'before' | 'after'
): boolean {
  if (isEndMarkerId(stepId)) {
    return false;
  }
  if (targetId === SECTION_HEADER.setup && position === 'before') {
    return false;
  }

  const srcLoc = findStepLocation(ir, stepId);
  if (!srcLoc) {
    return false;
  }

  const resolved = resolveUnifiedTarget(ir, targetId, position);
  if (!resolved) {
    return false;
  }

  if (srcLoc.section === resolved.section && !targetId.startsWith('__section_')) {
    const result = moveStepRelative(getSectionSteps(ir, srcLoc.section), stepId, targetId, position);
    if (result.changed) {
      setSectionSteps(ir, srcLoc.section, result.steps);
    }
    return result.changed;
  }

  const moving = srcLoc.step;
  setSectionSteps(ir, srcLoc.section, deleteFromTree(getSectionSteps(ir, srcLoc.section), stepId));

  let destSteps = getSectionSteps(ir, resolved.section);
  destSteps = insertIntoSection(destSteps, moving, resolved);
  setSectionSteps(ir, resolved.section, destSteps);
  return true;
}

export function cloneStepTree(step: TestStep): TestStep {
  const id = `step-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    ...structuredClone(step),
    id,
    metadata: { ...step.metadata, breakpoint: false },
    children: step.children?.map(cloneStepTree),
  };
}

export function collectStepsForIds(ir: TestCaseIr, stepIds: string[]): TestStep[] {
  const ordered: TestStep[] = [];
  const idSet = new Set(stepIds);
  for (const section of ['setup', 'steps', 'teardown'] as StepSection[]) {
    walkSection(getSectionSteps(ir, section), idSet, ordered);
  }
  return ordered;
}

function walkSection(steps: TestStep[], ids: Set<string>, out: TestStep[]): void {
  for (const step of steps) {
    if (ids.has(step.id)) {
      out.push(step);
    }
    if (step.children) {
      walkSection(step.children, ids, out);
    }
  }
}

export function pasteStepsIntoSection(
  ir: TestCaseIr,
  section: StepSection,
  afterId: string | null,
  steps: TestStep[]
): void {
  let current = getSectionSteps(ir, section);
  let anchor = afterId;
  for (const step of steps) {
    current = insertAfter(current, anchor, step);
    anchor = step.id;
  }
  setSectionSteps(ir, section, current);
}

export function sectionForStepId(ir: TestCaseIr, stepId: string): StepSection | null {
  return findStepLocation(ir, stepId)?.section ?? null;
}

/** Insert after selected step; if none selected, append to main steps section. */
export function resolveInsertAnchor(
  ir: TestCaseIr,
  afterId?: string | null
): { section: StepSection; afterId: string | null } {
  if (afterId) {
    const section = sectionForStepId(ir, afterId);
    if (section) {
      return { section, afterId };
    }
  }
  const mainSteps = getSectionSteps(ir, 'steps');
  return {
    section: 'steps',
    afterId: mainSteps.length > 0 ? mainSteps[mainSteps.length - 1]!.id : null,
  };
}
