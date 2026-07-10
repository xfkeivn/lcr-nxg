import * as vscode from 'vscode';
import * as path from 'path';
import type { ProjectTreeItem } from '../panels/ProjectExplorerProvider';
import {
  addTestCaseToSuite,
  createSuiteInExistingFolder,
  createTestSuite,
  pickSuiteUri,
} from './suiteManager';

export async function commandAddTestSuite(): Promise<void> {
  const folder = vscode.workspace.workspaceFolders?.[0];
  if (!folder) {
    void vscode.window.showWarningMessage('请先打开工作区文件夹');
    return;
  }

  const mode = await vscode.window.showQuickPick(
    [
      { label: '新建 Test Suite 文件夹', value: 'new' as const },
      { label: '将现有文件夹标记为 Test Suite', value: 'existing' as const },
    ],
    { placeHolder: '创建 Test Suite' }
  );
  if (!mode) {
    return;
  }

  try {
    if (mode.value === 'new') {
      const name = await vscode.window.showInputBox({
        prompt: 'Test Suite 名称',
        placeHolder: '例如 PowertrainTests',
        validateInput: (v) => (v.trim() ? undefined : '名称不能为空'),
      });
      if (!name?.trim()) {
        return;
      }
      const suiteUri = await createTestSuite(folder.uri, name.trim());
      void vscode.window.showInformationMessage(`已创建 Test Suite: ${vscode.workspace.asRelativePath(suiteUri)}`);
    } else {
      const picks = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        defaultUri: folder.uri,
        title: '选择作为 Test Suite 的文件夹',
      });
      if (!picks?.[0]) {
        return;
      }
      const suiteUri = await createSuiteInExistingFolder(picks[0]);
      void vscode.window.showInformationMessage(`已创建 suite.json: ${vscode.workspace.asRelativePath(suiteUri)}`);
    }
  } catch (e) {
    void vscode.window.showErrorMessage(`创建 Test Suite 失败: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export async function commandAddTestCase(item?: ProjectTreeItem): Promise<void> {
  let suiteUri = item?.itemType === 'suite' ? item.suiteJsonUri : undefined;
  if (!suiteUri) {
    suiteUri = await pickSuiteUri();
  }
  if (!suiteUri) {
    void vscode.window.showWarningMessage('请先创建 Test Suite，或在 Project 树中选中一个 Suite');
    return;
  }

  const testId = await vscode.window.showInputBox({
    prompt: 'Test Case ID',
    placeHolder: '例如 TC_002',
    validateInput: (v) => (/^[\w-]+$/.test(v.trim()) ? undefined : 'ID 仅允许字母、数字、下划线和连字符'),
  });
  if (!testId?.trim()) {
    return;
  }

  const title = await vscode.window.showInputBox({
    prompt: 'Test Case 标题',
    placeHolder: '例如 电池电压检测',
    validateInput: (v) => (v.trim() ? undefined : '标题不能为空'),
  });
  if (!title?.trim()) {
    return;
  }

  try {
    const tcaseUri = await addTestCaseToSuite(suiteUri, testId.trim(), title.trim());
    void vscode.window.showInformationMessage(`已创建 Test Case: ${testId}`);
    await vscode.commands.executeCommand('taf.openSequenceEditor', tcaseUri);
  } catch (e) {
    void vscode.window.showErrorMessage(`创建 Test Case 失败: ${e instanceof Error ? e.message : String(e)}`);
  }
}
