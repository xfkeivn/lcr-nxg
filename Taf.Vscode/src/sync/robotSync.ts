import type { Argument, TestCaseIr, TestStep } from '../types/ir';

const INDENT = '    ';
const SECTION = /^(\*{3}\s+.+\s+\*{3})\s*$/;

export interface RobotSections {
  settings: string[];
  variables: string[];
  testCases: string[];
  keywords: string[];
}

export interface RobotSyncResult {
  ir: TestCaseIr;
  warnings: string[];
}

export type StepSourceMap = Record<string, number>;

export interface MergeRobotResult {
  text: string;
  sourceMap: StepSourceMap;
}

/** Split .robot file into four standard sections (POC). */
export function splitRobotSections(text: string): RobotSections {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const sections: RobotSections = { settings: [], variables: [], testCases: [], keywords: [] };
  let current: keyof RobotSections | null = null;

  for (const line of lines) {
    const m = line.match(SECTION);
    if (m) {
      const header = m[1].toLowerCase();
      if (header.includes('settings')) {
        current = 'settings';
      } else if (header.includes('variables')) {
        current = 'variables';
      } else if (header.includes('test cases')) {
        current = 'testCases';
      } else if (header.includes('keywords')) {
        current = 'keywords';
      } else {
        current = null;
      }
      continue;
    }
    if (current) {
      sections[current].push(line);
    }
  }
  return sections;
}

/** Merge sections back into .robot text, preserving non-test-case sections when possible. */
export function mergeRobotSections(existing: string, ir: TestCaseIr): MergeRobotResult {
  const sections = splitRobotSections(existing);
  const libraries = collectLibraries(allStepsForLibraries(ir));
  const settings = buildSettingsLines(ir, libraries, sections.settings);
  const { lines: testCaseBody, sourceMap } = buildTestCaseBodyWithSourceMap(ir);

  const text = [
    '*** Settings ***',
    ...settings,
    '',
    '*** Variables ***',
    ...(sections.variables.length ? sections.variables : ['']),
    '',
    '*** Test Cases ***',
    ...testCaseBody,
    '',
    '*** Keywords ***',
    ...(sections.keywords.length ? sections.keywords : ['']),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd() + '\n';

  return { text, sourceMap };
}

/** Parse steps from a single-test-case .robot file into IR (POC subset). */
export function robotToIr(robotText: string, baseIr: TestCaseIr): RobotSyncResult {
  const sections = splitRobotSections(robotText);
  const warnings: string[] = [];
  const lines = sections.testCases;

  let caseName = baseIr.name;
  let i = 0;
  while (i < lines.length && !lines[i].trim()) {
    i++;
  }
  if (i < lines.length && !lines[i].startsWith(INDENT) && !lines[i].startsWith('[')) {
    caseName = lines[i].trim();
    i++;
  }

  const metaLines: string[] = [];
  while (i < lines.length && (lines[i].startsWith(INDENT) && lines[i].trim().startsWith('['))) {
    metaLines.push(lines[i]);
    i++;
  }

  const tags = parseMetaValues(metaLines, 'Tags');
  const documentation = parseMetaValues(metaLines, 'Documentation').join(' ') || baseIr.documentation;
  const setupLine = parseMetaValues(metaLines, 'Setup').join('  ');
  const teardownLine = parseMetaValues(metaLines, 'Teardown').join('  ');

  const bodyLines: string[] = [];
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() && !line.startsWith(INDENT) && !line.startsWith('[')) {
      break;
    }
    if (line.trim()) {
      bodyLines.push(line);
    }
  }

  const { steps, warnings: parseWarnings } = parseStepLines(bodyLines, INDENT.length);
  warnings.push(...parseWarnings);

  const setup = setupLine ? parseInlineKeywordSteps(setupLine) : baseIr.setup ?? [];
  const teardown = teardownLine ? parseInlineKeywordSteps(teardownLine) : baseIr.teardown ?? [];

  return {
    ir: {
      ...baseIr,
      name: caseName,
      tags: tags.length ? tags : baseIr.tags,
      documentation,
      setup,
      steps,
      teardown,
    },
    warnings,
  };
}

function parseInlineKeywordSteps(line: string): TestStep[] {
  if (line.startsWith('Run Keywords')) {
    const rest = line.replace(/^Run Keywords\s+/i, '');
    const parts = rest.split(/\s+AND\s+/i);
    return parts.map((p, idx) => {
      const { name, args } = splitKeywordLine(p.trim());
      return {
        id: `import-setup-${idx + 1}`,
        nodeType: 'Keyword' as const,
        keywordCall: {
          library: inferLibrary(name),
          name,
          arguments: args.map((value) => ({ value, valueType: inferValueType(value) })),
        },
      };
    });
  }
  const { name, args } = splitKeywordLine(line);
  return [
    {
      id: 'import-setup-1',
      nodeType: 'Keyword',
      keywordCall: {
        library: inferLibrary(name),
        name,
        arguments: args.map((value) => ({ value, valueType: inferValueType(value) })),
      },
    },
  ];
}

function buildSettingsLines(ir: TestCaseIr, libraries: string[], existing: string[]): string[] {
  const out: string[] = [];
  const existingLibs = new Set<string>();
  for (const line of existing) {
    const t = line.trim();
    if (t.toLowerCase().startsWith('library')) {
      existingLibs.add(t.split(/\s+/).slice(1).join(' '));
    } else if (t && !t.toLowerCase().startsWith('documentation')) {
      out.push(line);
    }
  }
  if (ir.documentation) {
    out.unshift(`${INDENT}Documentation${INDENT.repeat(2)}${ir.documentation}`);
  }
  for (const lib of libraries) {
    if (!existingLibs.has(lib) && lib !== 'BuiltIn') {
      out.push(`${INDENT}Library${INDENT.repeat(2)}${lib}`);
    }
  }
  if (!out.some((l) => l.trim().toLowerCase().startsWith('library'))) {
    out.push(`${INDENT}Library${INDENT.repeat(2)}BuiltIn`);
  }
  return out.length ? out : [`${INDENT}Library${INDENT.repeat(2)}BuiltIn`];
}

function buildTestCaseBodyWithSourceMap(ir: TestCaseIr): { lines: string[]; sourceMap: StepSourceMap } {
  const sourceMap: StepSourceMap = {};
  const lines: string[] = [ir.name];
  let lineNo = 1;

  const bump = (count = 1) => {
    lineNo += count;
  };

  bump(); // case name line

  if (ir.tags?.length) {
    lines.push(`${INDENT}[Tags]${INDENT}${ir.tags.join(`${INDENT}`)}`);
    bump();
  }
  if (ir.documentation) {
    lines.push(`${INDENT}[Documentation]${INDENT}${ir.documentation}`);
    bump();
  }
  const setupLine = buildSetupTeardownLine(ir.setup ?? [], '[Setup]');
  if (setupLine) {
    lines.push(setupLine);
    bump();
  }
  const teardownLine = buildSetupTeardownLine(ir.teardown ?? [], '[Teardown]');
  if (teardownLine) {
    lines.push(teardownLine);
    bump();
  }

  const stepLines = stepsToRobotLinesWithMap(ir.steps, INDENT, sourceMap, lineNo + 1);
  lines.push(...stepLines.lines);
  Object.assign(sourceMap, stepLines.sourceMap);

  return { lines, sourceMap };
}

function buildSetupTeardownLine(steps: TestStep[], tag: '[Setup]' | '[Teardown]'): string | null {
  if (!steps.length) {
    return null;
  }
  const flat = steps.flatMap((s) => stepToRobotLines(s, '').map((l) => l.trim()).filter(Boolean));
  if (!flat.length) {
    return null;
  }
  if (flat.length === 1) {
    return `${INDENT}${tag}${INDENT}${flat[0]}`;
  }
  const joined = flat.join(`${INDENT}AND${INDENT}`);
  return `${INDENT}${tag}${INDENT}Run Keywords${INDENT}${joined}`;
}

function stepsToRobotLinesWithMap(
  steps: TestStep[],
  indent: string,
  sourceMap: StepSourceMap,
  startLine: number
): { lines: string[]; sourceMap: StepSourceMap; nextLine: number } {
  const lines: string[] = [];
  let lineNo = startLine;
  for (const step of steps) {
    const result = stepToRobotLinesWithMap(step, indent, lineNo);
    lines.push(...result.lines);
    Object.assign(sourceMap, result.sourceMap);
    lineNo = result.nextLine;
  }
  return { lines, sourceMap, nextLine: lineNo };
}

function stepToRobotLinesWithMap(
  step: TestStep,
  indent: string,
  startLine: number
): { lines: string[]; sourceMap: StepSourceMap; nextLine: number } {
  const sourceMap: StepSourceMap = {};
  let lineNo = startLine;

  if (step.comment && !step.keywordCall) {
    return { lines: [`${indent}# ${step.comment}`], sourceMap, nextLine: lineNo + 1 };
  }

  const skipped = isStepSkipped(step);

  switch (step.nodeType) {
    case 'If': {
      const cond = step.keywordCall?.arguments[0]?.value ?? '${TRUE}';
      const blockLines = [`${indent}IF${INDENT}${cond}`];
      lineNo += 1;
      for (const child of step.children ?? []) {
        const childResult = stepToRobotLinesWithMap(child, indent + INDENT, lineNo);
        blockLines.push(...childResult.lines);
        Object.assign(sourceMap, childResult.sourceMap);
        lineNo = childResult.nextLine;
      }
      blockLines.push(`${indent}END`);
      lineNo += 1;
      return { lines: prefixSkip(blockLines, skipped, indent), sourceMap, nextLine: lineNo };
    }
    case 'For': {
      const a = step.keywordCall?.arguments ?? [];
      const varName = a[0]?.value ?? '${i}';
      const range = a[1]?.value?.replace(/^IN RANGE\s+/i, '') ?? '3';
      const blockLines = [`${indent}FOR${INDENT}${varName}${INDENT}IN RANGE${INDENT}${range}`];
      lineNo += 1;
      for (const child of step.children ?? []) {
        const childResult = stepToRobotLinesWithMap(child, indent + INDENT, lineNo);
        blockLines.push(...childResult.lines);
        Object.assign(sourceMap, childResult.sourceMap);
        lineNo = childResult.nextLine;
      }
      blockLines.push(`${indent}END`);
      lineNo += 1;
      return { lines: prefixSkip(blockLines, skipped, indent), sourceMap, nextLine: lineNo };
    }
    case 'Keyword':
    default: {
      if (!step.keywordCall) {
        return { lines: [], sourceMap, nextLine: lineNo };
      }
      const args = step.keywordCall.arguments
        .filter((a) => a.name !== '__skip')
        .map((a) => a.value);
      const line = `${indent}${step.keywordCall.name}${args.length ? INDENT + args.join(INDENT) : ''}`;
      sourceMap[step.id] = lineNo;
      const out = skipped ? [`${indent}# SKIP`, line] : [line];
      return { lines: out, sourceMap, nextLine: lineNo + out.length };
    }
  }
}

function stepsToRobotLines(steps: TestStep[], indent: string): string[] {
  const lines: string[] = [];
  for (const step of steps) {
    lines.push(...stepToRobotLines(step, indent));
  }
  return lines;
}

function stepToRobotLines(step: TestStep, indent: string): string[] {
  if (step.comment && !step.keywordCall) {
    return [`${indent}# ${step.comment}`];
  }

  const skipped = isStepSkipped(step);

  switch (step.nodeType) {
    case 'If': {
      const cond = step.keywordCall?.arguments[0]?.value ?? '${TRUE}';
      const lines = [`${indent}IF${INDENT}${cond}`];
      for (const child of step.children ?? []) {
        lines.push(...stepToRobotLines(child, indent + INDENT));
      }
      lines.push(`${indent}END`);
      return prefixSkip(lines, skipped, indent);
    }
    case 'For': {
      const a = step.keywordCall?.arguments ?? [];
      const varName = a[0]?.value ?? '${i}';
      const range = a[1]?.value?.replace(/^IN RANGE\s+/i, '') ?? '3';
      const lines = [`${indent}FOR${INDENT}${varName}${INDENT}IN RANGE${INDENT}${range}`];
      for (const child of step.children ?? []) {
        lines.push(...stepToRobotLines(child, indent + INDENT));
      }
      lines.push(`${indent}END`);
      return prefixSkip(lines, skipped, indent);
    }
    case 'Keyword':
    default: {
      if (!step.keywordCall) {
        return [];
      }
      const args = step.keywordCall.arguments
        .filter((a) => a.name !== '__skip')
        .map((a) => a.value);
      const line = `${indent}${step.keywordCall.name}${args.length ? INDENT + args.join(INDENT) : ''}`;
      if (skipped) {
        return [`${indent}# SKIP`, `${line}`];
      }
      return [line];
    }
  }
}

function prefixSkip(lines: string[], skipped: boolean, indent: string): string[] {
  if (!skipped) {
    return lines;
  }
  return [`${indent}# SKIP`, ...lines];
}

function parseStepLines(lines: string[], baseIndent: number): { steps: TestStep[]; warnings: string[] } {
  const warnings: string[] = [];
  const steps: TestStep[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      i++;
      continue;
    }

    const content = raw.slice(baseIndent);
    const upper = content.trim().toUpperCase();

    if (upper.startsWith('IF ')) {
      const blockIndent = leadingSpaces(raw);
      const cond = content.trim().slice(3).trim();
      i++;
      const { children, nextIndex } = parseUntilEnd(lines, i, blockIndent);
      i = nextIndex;
      steps.push(makeBlockStep('If', 'Run Keyword If', cond, children));
      continue;
    }

    if (upper.startsWith('FOR ')) {
      const blockIndent = leadingSpaces(raw);
      const rest = content.trim().slice(4).trim();
      const forMatch = rest.match(/^(\$\{[^}]+\})\s+IN RANGE\s+(.+)$/i);
      i++;
      const { children, nextIndex } = parseUntilEnd(lines, i, blockIndent);
      i = nextIndex;
      steps.push(
        makeBlockStep(
          'For',
          'FOR',
          forMatch?.[2] ?? '3',
          children,
          forMatch?.[1] ?? '${i}'
        )
      );
      continue;
    }

    if (upper === 'END') {
      i++;
      continue;
    }

    const { name, args } = splitKeywordLine(content.trim());
    steps.push({
      id: `import-${steps.length + 1}`,
      nodeType: 'Keyword',
      keywordCall: {
        library: inferLibrary(name),
        name,
        arguments: args.map((value) => ({ value, valueType: inferValueType(value) })),
      },
    });
    i++;
  }

  return { steps, warnings };
}

function parseUntilEnd(
  lines: string[],
  start: number,
  blockIndent: number
): { children: TestStep[]; nextIndex: number } {
  const childIndent = blockIndent + INDENT.length;
  const blockLines: string[] = [];
  let i = start;
  while (i < lines.length) {
    const raw = lines[i];
    if (raw.trim().toUpperCase() === 'END' && leadingSpaces(raw) === blockIndent) {
      return { children: parseStepLines(blockLines, childIndent).steps, nextIndex: i + 1 };
    }
    blockLines.push(raw);
    i++;
  }
  return { children: parseStepLines(blockLines, childIndent).steps, nextIndex: i };
}

function leadingSpaces(s: string): number {
  const m = s.match(/^(\s*)/);
  return m ? m[1].length : 0;
}

function makeBlockStep(
  nodeType: 'If' | 'For',
  kwName: string,
  primary: string,
  children: TestStep[],
  secondary?: string
): TestStep {
  const args: Argument[] =
    nodeType === 'If'
      ? [{ value: primary, valueType: 'expression' }]
      : [
          { value: secondary ?? '${i}', valueType: 'variable' },
          { value: `IN RANGE  ${primary}`, valueType: 'literal' },
        ];

  return {
    id: `import-${nodeType.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nodeType,
    keywordCall: { library: 'BuiltIn', name: kwName, arguments: args },
    children,
    metadata: { ui: { expanded: true } },
  };
}

function splitKeywordLine(line: string): { name: string; args: string[] } {
  const parts = line.split(/\t+|\s{2,}/).filter(Boolean);
  return { name: parts[0] ?? 'Log', args: parts.slice(1) };
}

function parseMetaValues(lines: string[], key: string): string[] {
  const prefix = `[${key}]`;
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith(prefix)) {
      return t.slice(prefix.length).trim().split(/\s{2,}|\t+/).filter(Boolean);
    }
  }
  return [];
}

function collectLibraries(steps: TestStep[]): string[] {
  const libs = new Set<string>();
  const walk = (list: TestStep[]) => {
    for (const s of list) {
      if (s.keywordCall?.library && s.keywordCall.library !== 'BuiltIn' && s.keywordCall.library !== 'Flow') {
        libs.add(s.keywordCall.library);
      }
      if (s.children) {
        walk(s.children);
      }
    }
  };
  walk(steps);
  return [...libs];
}

export function allStepsForLibraries(ir: TestCaseIr): TestStep[] {
  return [...(ir.setup ?? []), ...ir.steps, ...(ir.teardown ?? [])];
}

function isStepSkipped(step: TestStep): boolean {
  return step.keywordCall?.arguments?.some((a) => a.name === '__skip') ?? false;
}

function inferLibrary(name: string): string {
  const domain: Record<string, string> = {
    'Diagnostic Session Control': 'UDS',
    'Assert Signal': 'CAN',
  };
  return domain[name] ?? 'BuiltIn';
}

function inferValueType(value: string): Argument['valueType'] {
  if (/^\$\{/.test(value)) {
    return 'variable';
  }
  if (/==|!=|>|</.test(value)) {
    return 'expression';
  }
  return 'literal';
}
