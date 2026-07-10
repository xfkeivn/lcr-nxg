import type { TestStep } from '../types/ir';

export function findStepParent(
  steps: TestStep[],
  id: string,
  parent: TestStep[] | null = null
): { container: TestStep[]; index: number; parent: TestStep[] | null } | null {
  const idx = steps.findIndex((s) => s.id === id);
  if (idx >= 0) {
    return { container: steps, index: idx, parent };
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

/** Reorder among siblings; returns false if steps are not in the same container. */
export function reorderAmongSiblings(
  steps: TestStep[],
  stepId: string,
  targetStepId: string
): { steps: TestStep[]; changed: boolean } {
  if (stepId === targetStepId) {
    return { steps, changed: false };
  }

  const src = findStepParent(steps, stepId);
  const dst = findStepParent(steps, targetStepId);
  if (!src || !dst || src.container !== dst.container) {
    return { steps, changed: false };
  }

  const container = [...src.container];
  const from = src.index;
  let to = dst.index;
  const [item] = container.splice(from, 1);
  if (from < to) {
    to -= 1;
  }
  container.splice(to, 0, item);

  if (src.parent === null) {
    return { steps: container, changed: true };
  }

  return { steps: replaceContainer(steps, src.container, container), changed: true };
}

function replaceContainer(steps: TestStep[], oldContainer: TestStep[], newContainer: TestStep[]): TestStep[] {
  if (steps === oldContainer) {
    return newContainer;
  }
  return steps.map((s) =>
    s.children ? { ...s, children: replaceContainer(s.children, oldContainer, newContainer) } : s
  );
}
