/** TAF IR types (POC subset) — aligned with detailed-design.md DDR-1.1 */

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
  assign?: string[];
}

export interface TestStep {
  id: string;
  nodeType: StepNodeType;
  children?: TestStep[];
  keywordCall?: KeywordCall;
  comment?: string;
  metadata?: {
    ui?: { expanded?: boolean };
    breakpoint?: boolean;
    resourceRef?: { alias: string; kind: string; elementKind: string };
  };
}

export interface RequirementRef {
  id: string;
  title: string;
  status?: string;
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
  metadata?: {
    author?: string;
    requirements?: RequirementRef[];
    sourceMap?: Record<string, number>;
    ui?: {
      setupCollapsed?: boolean;
      teardownCollapsed?: boolean;
    };
    [key: string]: unknown;
  };
}

export type StepSection = 'setup' | 'steps' | 'teardown' | 'meta';

export type StepColumnField = 'name' | 'settings' | 'description';

export type MetaField = 'documentation' | 'requirements' | 'tags';

export type WebviewToExtensionMessage =
  | { type: 'ready' }
  | { type: 'selectStep'; stepId: string; field?: StepColumnField; section?: StepSection }
  | { type: 'selectMeta'; field: MetaField; section?: 'meta' }
  | { type: 'toggleExpand'; stepId: string; section?: StepSection }
  | { type: 'toggleSectionCollapse'; section: 'setup' | 'teardown' }
  | { type: 'toggleSkip'; stepId: string; section?: StepSection }
  | { type: 'insertStep'; afterId: string | null; nodeType: StepNodeType; section?: StepSection }
  | { type: 'deleteStep'; stepId: string; section?: StepSection }
  | { type: 'deleteSteps'; stepIds: string[] }
  | { type: 'moveStep'; stepId: string; direction: 'up' | 'down'; section?: StepSection }
  | { type: 'reorderStep'; stepId: string; targetStepId: string; position?: 'before' | 'after'; section?: StepSection }
  | { type: 'copySteps'; stepIds: string[] }
  | { type: 'cutSteps'; stepIds: string[] }
  | { type: 'pasteSteps'; afterId: string | null; section?: StepSection }
  | { type: 'updateKeyword'; stepId: string; keywordCall: KeywordCall }
  | { type: 'updateStepComment'; stepId: string; comment: string }
  | { type: 'updateTestCaseMeta'; documentation?: string; requirements?: RequirementRef[]; tags?: string[] }
  | { type: 'simulateRun' }
  | { type: 'runTestCase' }
  | { type: 'debugTestCase' }
  | { type: 'toggleBreakpoint'; stepId: string; section?: StepSection }
  | { type: 'debugContinue' }
  | { type: 'debugStepOver' }
  | { type: 'saveDocument' };

export type ExtensionToWebviewMessage =
  | { type: 'load'; document: TestCaseIr; selectedStepId?: string }
  | { type: 'stepSelected'; stepId: string; step: TestStep | null; field?: StepColumnField }
  | { type: 'execState'; stepId: string; status: StepStatus }
  | { type: 'execClear' }
  | { type: 'execHighlight'; stepId: string }
  | { type: 'clipboardReady'; count: number };
