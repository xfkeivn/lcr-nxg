import type { TestCaseIr } from '../types/ir';

export type StepSourceMap = Record<string, number>;
export type LineToStepMap = Record<number, string>;

export function buildLineToStepMap(sourceMap: StepSourceMap): LineToStepMap {
  const inverted: LineToStepMap = {};
  for (const [stepId, line] of Object.entries(sourceMap)) {
    inverted[line] = stepId;
  }
  return inverted;
}

export function getSourceMapFromIr(ir: TestCaseIr): StepSourceMap {
  const map = ir.metadata?.sourceMap;
  if (map && typeof map === 'object') {
    return map as StepSourceMap;
  }
  return {};
}

export function stepIdForRobotLine(
  line: number,
  sourceMap: StepSourceMap,
  robotPath?: string,
  eventSource?: string
): string | undefined {
  if (eventSource && robotPath) {
    const norm = (p: string) => p.replace(/\\/g, '/').toLowerCase();
    if (norm(eventSource) !== norm(robotPath)) {
      return undefined;
    }
  }
  for (const [stepId, mappedLine] of Object.entries(sourceMap)) {
    if (mappedLine === line) {
      return stepId;
    }
  }
  return undefined;
}
