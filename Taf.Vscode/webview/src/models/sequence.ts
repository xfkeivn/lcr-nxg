export type StepNodeType =
  | 'Keyword'
  | 'If'
  | 'ElseIf'
  | 'Else'
  | 'For'
  | 'While'
  | 'Sequence'
  | 'Setup'
  | 'Teardown'
  | 'Comment';

export type StepStatus = 'Normal' | 'Skip' | 'Pass' | 'Fail' | 'Running';

export interface Argument {
  name?: string;
  value: string;
  valueType?: 'literal' | 'variable' | 'expression';
}

export interface KeywordCall {
  library: string;
  name: string;
  arguments: Argument[];
}

export interface TestStep {
  id: string;
  nodeType: StepNodeType;
  children?: TestStep[];
  keywordCall?: KeywordCall;
  comment?: string;
  metadata?: {
    ui?: { expanded?: boolean };
    resourceRef?: { alias: string; kind: string; elementKind: string };
  };
}

export interface TestCaseIr {
  irVersion: string;
  id: string;
  name: string;
  tags?: string[];
  documentation?: string;
  setup?: TestStep[];
  steps: TestStep[];
  teardown?: TestStep[];
  metadata?: Record<string, unknown>;
}

export type StepSection = 'setup' | 'steps' | 'teardown';

export interface SequenceStepRow {
  id: string;
  stepNumber: string;
  nodeType: StepNodeType;
  description: string;
  library: string;
  status: StepStatus;
  indentLevel: number;
  parentId: string | null;
  hasChildren: boolean;
  expanded: boolean;
  isBlock: boolean;
}

export function isStepSkipped(step: TestStep): boolean {
  return step.keywordCall?.arguments?.some((a) => a.name === '__skip') ?? false;
}

export function stepDescription(step: TestStep): string {
  if (step.metadata?.resourceRef?.alias) {
    return step.metadata.resourceRef.alias;
  }
  if (step.comment) {
    return step.comment;
  }
  if (step.keywordCall) {
    const args = step.keywordCall.arguments
      .filter((a) => a.name !== '__skip')
      .map((a) => a.value)
      .join('  ');
    return `${step.keywordCall.name}${args ? '  ' + args : ''}`;
  }
  return step.nodeType;
}

export function flattenToRows(
  steps: TestStep[],
  execStatus: Record<string, StepStatus>,
  prefix = '',
  parentId: string | null = null
): SequenceStepRow[] {
  const rows: SequenceStepRow[] = [];
  steps.forEach((step, index) => {
    const num = prefix ? `${prefix}.${index + 1}` : `${index + 1}`;
    const expanded = step.metadata?.ui?.expanded ?? true;
    const hasChildren = (step.children?.length ?? 0) > 0;
    const isBlock = ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'].includes(step.nodeType);

    let status: StepStatus = execStatus[step.id] ?? 'Normal';
    if (status === 'Normal' && isStepSkipped(step)) {
      status = 'Skip';
    }

    rows.push({
      id: step.id,
      stepNumber: num,
      nodeType: step.nodeType,
      description: stepDescription(step),
      library: step.keywordCall?.library ?? (isBlock ? 'Flow' : '—'),
      status,
      indentLevel: prefix.split('.').filter(Boolean).length,
      parentId,
      hasChildren,
      expanded,
      isBlock,
    });

    if (hasChildren && expanded) {
      rows.push(...flattenToRows(step.children!, execStatus, num, step.id));
    }
  });
  return rows;
}

export function iconForStep(nodeType: StepNodeType, library: string): string {
  if (library === 'UDS') return '◆';
  if (library === 'CAN') return '⬡';
  if (nodeType === 'If' || nodeType === 'ElseIf' || nodeType === 'Else') return '⎇';
  if (nodeType === 'For' || nodeType === 'While') return '↻';
  if (nodeType === 'Setup') return '▶';
  if (nodeType === 'Teardown') return '■';
  return '●';
}
