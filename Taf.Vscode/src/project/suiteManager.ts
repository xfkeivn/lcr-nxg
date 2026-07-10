import * as vscode from 'vscode';
import * as path from 'path';

export interface SuiteJson {
  id: string;
  name: string;
  testCaseCount?: number;
  testCaseRefs: { id: string; file: string; title: string }[];
  settings?: {
    libraries?: string[];
    suiteSetup?: string | null;
    suiteTeardown?: string | null;
  };
}

export function defaultSuite(id: string, name: string): SuiteJson {
  return {
    id,
    name,
    testCaseCount: 0,
    testCaseRefs: [],
    settings: { libraries: ['BuiltIn'], suiteSetup: null, suiteTeardown: null },
  };
}

export function defaultTcaseIr(id: string, name: string): object {
  return {
    irVersion: '1.0',
    id,
    name,
    documentation: '',
    tags: [],
    steps: [],
    metadata: { ui: {} },
  };
}

export function defaultRobotCase(name: string): string {
  return [
    '*** Settings ***',
    `    Documentation        ${name}`,
    '',
    '*** Variables ***',
    '',
    '*** Test Cases ***',
    `${name}`,
    '    [Documentation]    ' + name,
    '    Log    New test case',
    '',
    '*** Keywords ***',
    '',
  ].join('\n');
}

export async function findSuiteFiles(root: vscode.Uri): Promise<vscode.Uri[]> {
  const pattern = new vscode.RelativePattern(root.fsPath, '**/suite.json');
  return vscode.workspace.findFiles(pattern, '**/node_modules/**', 50);
}

export async function readSuite(uri: vscode.Uri): Promise<SuiteJson | null> {
  try {
    const text = (await vscode.workspace.fs.readFile(uri)).toString();
    return JSON.parse(text) as SuiteJson;
  } catch {
    return null;
  }
}

export async function writeSuite(uri: vscode.Uri, suite: SuiteJson): Promise<void> {
  suite.testCaseCount = suite.testCaseRefs.length;
  const text = JSON.stringify(suite, null, 2) + '\n';
  await vscode.workspace.fs.writeFile(uri, Buffer.from(text, 'utf8'));
}

export async function createTestSuite(
  workspaceFolder: vscode.Uri,
  suiteName: string,
  inSubFolder = true
): Promise<vscode.Uri> {
  const folderName = suiteName.replace(/[^\w\u4e00-\u9fa5-]/g, '_');
  const suiteDir = inSubFolder
    ? vscode.Uri.joinPath(workspaceFolder, folderName)
    : workspaceFolder;
  await vscode.workspace.fs.createDirectory(suiteDir);
  const suiteUri = vscode.Uri.joinPath(suiteDir, 'suite.json');
  const suite = defaultSuite(folderName, suiteName);
  await writeSuite(suiteUri, suite);
  return suiteUri;
}

export async function createSuiteInExistingFolder(folderUri: vscode.Uri): Promise<vscode.Uri> {
  const suiteUri = vscode.Uri.joinPath(folderUri, 'suite.json');
  try {
    await vscode.workspace.fs.stat(suiteUri);
    return suiteUri;
  } catch {
    const name = path.basename(folderUri.fsPath);
    const suite = defaultSuite(name, name);
    await writeSuite(suiteUri, suite);
    return suiteUri;
  }
}

export async function addTestCaseToSuite(
  suiteJsonUri: vscode.Uri,
  testId: string,
  title: string
): Promise<vscode.Uri> {
  const suite = (await readSuite(suiteJsonUri)) ?? defaultSuite('suite', 'Suite');
  const suiteDir = vscode.Uri.joinPath(suiteJsonUri, '..');
  const robotFile = `${testId}.robot`;
  const tcaseUri = vscode.Uri.joinPath(suiteDir, `${testId}.tcase`);
  const robotUri = vscode.Uri.joinPath(suiteDir, robotFile);

  const tcaseText = JSON.stringify(defaultTcaseIr(testId, title), null, 2) + '\n';
  await vscode.workspace.fs.writeFile(tcaseUri, Buffer.from(tcaseText, 'utf8'));
  await vscode.workspace.fs.writeFile(robotUri, Buffer.from(defaultRobotCase(title), 'utf8'));

  if (!suite.testCaseRefs.some((r) => r.id === testId)) {
    suite.testCaseRefs.push({ id: testId, file: robotFile, title });
    await writeSuite(suiteJsonUri, suite);
  }
  return tcaseUri;
}

export async function pickSuiteUri(): Promise<vscode.Uri | undefined> {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders?.length) {
    return undefined;
  }
  const suites: { label: string; uri: vscode.Uri }[] = [];
  for (const folder of folders) {
    const files = await findSuiteFiles(folder.uri);
    for (const uri of files) {
      const suite = await readSuite(uri);
      suites.push({
        label: `${vscode.workspace.asRelativePath(vscode.Uri.joinPath(uri, '..'))} (${suite?.name ?? 'Suite'})`,
        uri,
      });
    }
  }
  if (!suites.length) {
    return undefined;
  }
  const picked = await vscode.window.showQuickPick(suites, { placeHolder: '选择 Test Suite' });
  return picked?.uri;
}
