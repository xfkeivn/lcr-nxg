import * as vscode from 'vscode';
import type { ProjectExplorerProvider, ProjectTreeItem, TestCaseItemRef } from '../panels/ProjectExplorerProvider';
import { readSuite } from './suiteManager';
import {
  deleteTestCases,
  duplicateTestCase,
  renameTestCase,
  suggestUniqueTestId,
} from './testCaseOperations';

export function resolveTestCaseTargets(
  provider: ProjectExplorerProvider,
  item?: ProjectTreeItem
): TestCaseItemRef[] {
  const selected = provider.getSelectedTestCases();
  if (selected.length > 1) {
    return selected;
  }
  if (item?.testCaseRef) {
    return [item.testCaseRef];
  }
  return selected;
}

export async function commandDeleteTestCases(
  provider: ProjectExplorerProvider,
  item?: ProjectTreeItem
): Promise<void> {
  const targets = resolveTestCaseTargets(provider, item);
  if (!targets.length) {
    void vscode.window.showWarningMessage('请选择要删除的 Test Case');
    return;
  }

  const preview =
    targets.length <= 5
      ? targets.map((t) => t.testId).join(', ')
      : `${targets
          .slice(0, 5)
          .map((t) => t.testId)
          .join(', ')} …`;
  const message =
    targets.length === 1
      ? `删除 Test Case「${targets[0].testId}」？`
      : `删除 ${targets.length} 个 Test Case？\n${preview}`;

  const ok = await vscode.window.showWarningMessage(message, { modal: true }, '删除');
  if (ok !== '删除') {
    return;
  }

  try {
    await deleteTestCases(targets);
    void vscode.window.showInformationMessage(`已删除 ${targets.length} 个 Test Case`);
  } catch (e) {
    void vscode.window.showErrorMessage(
      `删除 Test Case 失败: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}

export async function commandCopyTestCases(
  provider: ProjectExplorerProvider,
  item?: ProjectTreeItem
): Promise<void> {
  const targets = resolveTestCaseTargets(provider, item);
  if (!targets.length) {
    void vscode.window.showWarningMessage('请选择要复制的 Test Case');
    return;
  }

  try {
    const created: vscode.Uri[] = [];
    const reservedIds = new Set<string>();

    for (const source of targets) {
      const suite = await readSuite(vscode.Uri.parse(source.suiteJsonUri));
      const existing = (suite?.testCaseRefs.map((r) => r.id) ?? []).concat([...reservedIds]);

      let newId: string;
      let newTitle: string;

      if (targets.length === 1) {
        const idInput = await vscode.window.showInputBox({
          prompt: '新 Test Case ID',
          value: suggestUniqueTestId(source.testId, existing),
          validateInput: (v) => {
            const t = v.trim();
            if (!/^[\w-]+$/.test(t)) {
              return 'ID 仅允许字母、数字、下划线和连字符';
            }
            if (existing.includes(t)) {
              return 'ID 已存在';
            }
            return undefined;
          },
        });
        if (!idInput?.trim()) {
          return;
        }
        newId = idInput.trim();

        const titleInput = await vscode.window.showInputBox({
          prompt: '新 Test Case 标题',
          value: `${source.title} (副本)`,
          validateInput: (v) => (v.trim() ? undefined : '标题不能为空'),
        });
        if (!titleInput?.trim()) {
          return;
        }
        newTitle = titleInput.trim();
      } else {
        newId = suggestUniqueTestId(source.testId, existing);
        newTitle = `${source.title} (副本)`;
      }

      reservedIds.add(newId);
      const tcaseUri = await duplicateTestCase(source, newId, newTitle);
      created.push(tcaseUri);
    }

    if (created.length === 1) {
      await vscode.commands.executeCommand('taf.openSequenceEditor', created[0].toString());
    }
    void vscode.window.showInformationMessage(`已复制 ${created.length} 个 Test Case`);
  } catch (e) {
    void vscode.window.showErrorMessage(
      `复制 Test Case 失败: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}

export async function commandRenameTestCase(
  provider: ProjectExplorerProvider,
  item?: ProjectTreeItem
): Promise<void> {
  const targets = resolveTestCaseTargets(provider, item);
  if (targets.length !== 1) {
    void vscode.window.showWarningMessage('请选择一个 Test Case 进行重命名');
    return;
  }

  const source = targets[0];
  const suite = await readSuite(vscode.Uri.parse(source.suiteJsonUri));
  const existing = suite?.testCaseRefs.map((r) => r.id) ?? [];

  const newId = await vscode.window.showInputBox({
    prompt: 'Test Case ID',
    value: source.testId,
    validateInput: (v) => {
      const t = v.trim();
      if (!/^[\w-]+$/.test(t)) {
        return 'ID 仅允许字母、数字、下划线和连字符';
      }
      if (t !== source.testId && existing.includes(t)) {
        return 'ID 已存在';
      }
      return undefined;
    },
  });
  if (!newId?.trim()) {
    return;
  }

  const newTitle = await vscode.window.showInputBox({
    prompt: 'Test Case 标题',
    value: source.title,
    validateInput: (v) => (v.trim() ? undefined : '标题不能为空'),
  });
  if (!newTitle?.trim()) {
    return;
  }

  try {
    const tcaseUri = await renameTestCase(source, newId.trim(), newTitle.trim());
    await vscode.commands.executeCommand('taf.openSequenceEditor', tcaseUri.toString());
    void vscode.window.showInformationMessage(`已重命名: ${newId.trim()}`);
  } catch (e) {
    void vscode.window.showErrorMessage(
      `重命名 Test Case 失败: ${e instanceof Error ? e.message : String(e)}`
    );
  }
}
