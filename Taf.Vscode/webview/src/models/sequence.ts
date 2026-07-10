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

export const BLOCK_NODE_TYPES: StepNodeType[] = ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'];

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
  rowKey: string;
  id: string;
  stepNumber: string;
  nodeType: StepNodeType;
  description: string;
  library: string;
  status: StepStatus;
  indentLevel: number;
  parentId: string | null;
  blockId: string | null;
  hasChildren: boolean;
  isCollapsible: boolean;
  expanded: boolean;
  isBlock: boolean;
  isEndMarker: boolean;
}

export function isBlockType(nodeType: StepNodeType): boolean {
  return BLOCK_NODE_TYPES.includes(nodeType);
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

export function blockHeaderDescription(step: TestStep): string {
  if (step.nodeType === 'If' || step.nodeType === 'ElseIf') {
    const cond = step.keywordCall?.arguments[0]?.value ?? '${condition}';
    return `IF  ${cond}`;
  }
  if (step.nodeType === 'For') {
    const a = step.keywordCall?.arguments ?? [];
    const v = a[0]?.value ?? '${i}';
    const range = a[1]?.value?.replace(/^IN RANGE\s+/i, '') ?? '3';
    return `FOR  ${v}  IN RANGE  ${range}`;
  }
  if (step.nodeType === 'While') {
    const cond = step.keywordCall?.arguments[0]?.value ?? '${condition}';
    return `WHILE  ${cond}`;
  }
  return stepDescription(step);
}

export function findStepInIr(steps: TestStep[], id: string): TestStep | null {
  for (const step of steps) {
    if (step.id === id) {
      return step;
    }
    if (step.children) {
      const found = findStepInIr(step.children, id);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

export function toggleStepExpandedInIr(ir: TestCaseIr, stepId: string, section: StepSection): boolean {
  const steps =
    section === 'setup' ? ir.setup ?? [] : section === 'teardown' ? ir.teardown ?? [] : ir.steps;
  const step = findStepInIr(steps, stepId);
  if (!step || !isBlockType(step.nodeType)) {
    return false;
  }
  const next = !(step.metadata?.ui?.expanded ?? true);
  step.metadata = { ...step.metadata, ui: { ...step.metadata?.ui, expanded: next } };
  return next;
}

export function flattenToRows(
  steps: TestStep[],
  execStatus: Record<string, StepStatus>,
  prefix = '',
  parentId: string | null = null
): SequenceStepRow[] {
  const rows: SequenceStepRow[] = [];
  const indentLevel = prefix.split('.').filter(Boolean).length;

  steps.forEach((step, index) => {
    const num = prefix ? `${prefix}.${index + 1}` : `${index + 1}`;
    const expanded = step.metadata?.ui?.expanded ?? true;
    const childCount = step.children?.length ?? 0;
    const isBlock = isBlockType(step.nodeType);

    let status: StepStatus = execStatus[step.id] ?? 'Normal';
    if (status === 'Normal' && isStepSkipped(step)) {
      status = 'Skip';
    }

    rows.push({
      rowKey: `${num}::${step.id}`,
      id: step.id,
      stepNumber: num,
      nodeType: step.nodeType,
      description: isBlock ? blockHeaderDescription(step) : stepDescription(step),
      library: step.keywordCall?.library ?? (isBlock ? 'Flow' : '—'),
      status,
      indentLevel,
      parentId,
      blockId: parentId,
      hasChildren: isBlock || childCount > 0,
      isCollapsible: isBlock,
      expanded,
      isBlock,
      isEndMarker: false,
    });

    if (isBlock && expanded) {
      if (childCount > 0) {
        rows.push(...flattenToRows(step.children!, execStatus, num, step.id));
      }
      rows.push({
        rowKey: `${num}::${step.id}::end`,
        id: `${step.id}__end`,
        stepNumber: '',
        nodeType: 'Comment',
        description: 'END',
        library: 'Flow',
        status: 'Normal',
        indentLevel,
        parentId: step.id,
        blockId: step.id,
        hasChildren: false,
        isCollapsible: false,
        expanded: true,
        isBlock: false,
        isEndMarker: true,
      });
    }
  });
  return rows;
}

export function iconForStep(
  nodeType: StepNodeType,
  library: string,
  isEndMarker = false
): string {
  if (isEndMarker) {
    return '⊣';
  }
  if (library === 'UDS') return '◆';
  if (library === 'CAN') return '⬡';
  if (nodeType === 'If' || nodeType === 'ElseIf' || nodeType === 'Else') return '⎇';
  if (nodeType === 'For' || nodeType === 'While') return '↻';
  if (nodeType === 'Setup') return '▶';
  if (nodeType === 'Teardown') return '■';
  return '●';
}
