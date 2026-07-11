import * as vscode from 'vscode';

import { openSequenceEditorPanel, refreshSequencePanel } from './editors/SequenceEditorPanel';
import { saveActiveTcase } from './editors/applyIrChange';
import { StepPropertiesProvider } from './panels/StepPropertiesProvider';
import { KeywordPanelProvider, insertKeywordFromCatalog } from './panels/KeywordPanelProvider';
import { ProjectExplorerProvider } from './panels/ProjectExplorerProvider';
import { ResourcesTreeProvider } from './panels/ResourcesTreeProvider';
import { syncRobotToIr, syncIrToRobot } from './sync/syncEngine';
import { getActiveTcaseUri } from './state/activeEditor';
import { commandAddTestCase, commandAddTestSuite } from './project/projectCommands';
import {
  commandCopyTestCases,
  commandDeleteTestCases,
  commandRenameTestCase,
} from './project/testCaseCommands';
import { ResourcePropertiesProvider } from './panels/ResourcePropertiesProvider';
import { commandAddResource, commandDeleteResource, selectResourceItem } from './resources/resourceCommands';
import { insertResourceElement } from './resources/insertResource';
import type { TestCaseIr } from './types/ir';
import { getKeywordRegistry } from './keywords/keywordRegistry';
import { TafDebugManager } from './debug/tafDebugManager';

function logActivationError(channel: vscode.OutputChannel, stage: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  channel.appendLine(`[TAF] Activation warning (${stage}): ${message}`);
  if (error instanceof Error && error.stack) {
    channel.appendLine(error.stack);
  }
}

export function activate(context: vscode.ExtensionContext): void {
  void vscode.commands.executeCommand('setContext', 'taf.resourcePropertiesDirty', false);
  void vscode.commands.executeCommand('setContext', 'taf.resourcePropertiesHasSelection', false);
  void vscode.commands.executeCommand('setContext', 'taf.hasActiveTcase', false);
  void vscode.commands.executeCommand('setContext', 'taf.projectTestCaseSelected', false);
  void vscode.commands.executeCommand('setContext', 'taf.projectMultiTestCaseSelected', false);

  const outputChannel = vscode.window.createOutputChannel('TAF');
  context.subscriptions.push(outputChannel);

  const propsProvider = new StepPropertiesProvider(context);
  const resourcePropsProvider = new ResourcePropertiesProvider();
  const projectProvider = new ProjectExplorerProvider();
  const resourcesProvider = new ResourcesTreeProvider();

  const projectTreeView = vscode.window.createTreeView('taf.projectExplorer', {
    treeDataProvider: projectProvider,
    canSelectMany: true,
  });
  projectProvider.bindTreeView(projectTreeView);

  context.subscriptions.push(
    projectTreeView,
    vscode.window.registerWebviewViewProvider(StepPropertiesProvider.viewType, propsProvider),
    vscode.window.registerWebviewViewProvider(ResourcePropertiesProvider.viewType, resourcePropsProvider),
    vscode.window.registerTreeDataProvider('taf.resources', resourcesProvider),
    vscode.commands.registerCommand('taf.openSequenceEditor', (uri?: vscode.Uri | string) =>
      openSequenceEditorPanel(context, parseTcaseUri(uri))
    ),
    vscode.commands.registerCommand('taf.insertKeyword', (item: import('./panels/KeywordPanelProvider').KeywordItemRef) =>
      insertKeywordFromCatalog(item)
    ),
    vscode.commands.registerCommand('taf.insertResourceElement', (arg: unknown) =>
      insertResourceElement(arg)
    ),
    vscode.commands.registerCommand('taf.refreshProject', () => projectProvider.refresh()),
    vscode.commands.registerCommand('taf.refreshResources', () => resourcesProvider.refresh()),
    vscode.commands.registerCommand('taf.addTestSuite', async () => {
      await commandAddTestSuite();
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.addTestCase', async (item?: import('./panels/ProjectExplorerProvider').ProjectTreeItem) => {
      await commandAddTestCase(item);
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.deleteTestCase', async (item?: import('./panels/ProjectExplorerProvider').ProjectTreeItem) => {
      await commandDeleteTestCases(projectProvider, item);
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.copyTestCase', async (item?: import('./panels/ProjectExplorerProvider').ProjectTreeItem) => {
      await commandCopyTestCases(projectProvider, item);
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.renameTestCase', async (item?: import('./panels/ProjectExplorerProvider').ProjectTreeItem) => {
      await commandRenameTestCase(projectProvider, item);
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.addResource', async () => {
      await commandAddResource();
      resourcesProvider.refresh();
      await vscode.commands.executeCommand('taf.resourceProperties.focus');
    }),
    vscode.commands.registerCommand('taf.deleteResource', async (item?: import('./resources/selection').ResourceItemRef) => {
      await commandDeleteResource(item);
      resourcesProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.selectResource', (item: import('./resources/selection').ResourceItemRef) => {
      selectResourceItem(item);
      void vscode.commands.executeCommand('taf.resourceProperties.focus');
    }),
    vscode.commands.registerCommand('taf.saveResourceProperties', () => {
      resourcePropsProvider.requestSave();
    }),
    vscode.commands.registerCommand('taf.saveActiveTcase', async () => {
      propsProvider.requestSave();
      await new Promise((r) => setTimeout(r, 400));
      const saved = await saveActiveTcase();
      if (saved) {
        void vscode.window.setStatusBarMessage('用例已保存', 2000);
      } else {
        const uri = getActiveTcaseUri();
        const doc = uri
          ? vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString())
          : undefined;
        if (!doc?.isDirty) {
          void vscode.window.setStatusBarMessage('没有需要保存的用例修改', 2000);
        }
      }
    }),
    vscode.commands.registerCommand('taf.syncToRobot', async (uri?: vscode.Uri) => {
      const target = uri ?? getActiveTcaseUri() ?? vscode.window.activeTextEditor?.document.uri;
      if (!target?.fsPath.toLowerCase().endsWith('.tcase')) {
        void vscode.window.showWarningMessage('请选择一个 .tcase 文件');
        return;
      }
      const doc = await vscode.workspace.openTextDocument(target);
      const ir = JSON.parse(doc.getText()) as TestCaseIr;
      await syncIrToRobot(target, ir);
      void vscode.window.showInformationMessage(`已同步到 ${target.fsPath.replace(/\.tcase$/i, '.robot')}`);
    }),
    vscode.commands.registerCommand('taf.syncFromRobot', async (uri?: vscode.Uri) => {
      const target = uri ?? getActiveTcaseUri() ?? vscode.window.activeTextEditor?.document.uri;
      if (!target?.fsPath.toLowerCase().endsWith('.tcase')) {
        void vscode.window.showWarningMessage('请选择一个 .tcase 文件');
        return;
      }
      try {
        const { ir, warnings } = await syncRobotToIr(target);
        refreshSequencePanel(target, ir);
        if (warnings.length) {
          void vscode.window.showWarningMessage(`已从 .robot 导入（${warnings.length} 条警告）`);
        } else {
          void vscode.window.showInformationMessage('已从 .robot 导入到 .tcase');
        }
      } catch (e) {
        void vscode.window.showErrorMessage(`导入失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    }),
    vscode.workspace.onDidSaveTextDocument(async (doc) => {
      if (!doc.uri.fsPath.toLowerCase().endsWith('.tcase')) {
        return;
      }
      try {
        const ir = JSON.parse(doc.getText()) as TestCaseIr;
        await syncIrToRobot(doc.uri, ir);
      } catch (e) {
        void vscode.window.showErrorMessage(
          `保存后同步 .robot 失败: ${e instanceof Error ? e.message : String(e)}`
        );
      }
    }),
    vscode.workspace.onDidSaveTextDocument(async (doc) => {
      if (doc.uri.fsPath.endsWith('project.json')) {
        try {
          await getKeywordRegistry(context).refresh();
        } catch (e) {
          logActivationError(outputChannel, 'keyword refresh on project.json save', e);
        }
      }
    })
  );

  try {
    const keywordProvider = new KeywordPanelProvider(context);
    context.subscriptions.push(
      keywordProvider,
      vscode.window.registerTreeDataProvider('taf.keywords', keywordProvider),
      vscode.commands.registerCommand('taf.refreshKeywords', () => keywordProvider.refreshFromRegistry())
    );
  } catch (e) {
    logActivationError(outputChannel, 'KeywordPanelProvider', e);
    void vscode.window.showWarningMessage('TAF 关键字面板初始化失败，资源与用例功能仍可用。');
  }

  try {
    const debugManager = new TafDebugManager(context.extensionUri, outputChannel);
    context.subscriptions.push(debugManager);
  } catch (e) {
    logActivationError(outputChannel, 'TafDebugManager', e);
    void vscode.window.showWarningMessage('TAF 调试功能初始化失败，其余功能仍可用。');
  }

  const kwWatcher = vscode.workspace.createFileSystemWatcher('**/keywords/**/*.py');
  kwWatcher.onDidChange(() => void getKeywordRegistry(context).refresh().catch((e) => logActivationError(outputChannel, 'keyword refresh', e)));
  kwWatcher.onDidCreate(() => void getKeywordRegistry(context).refresh().catch((e) => logActivationError(outputChannel, 'keyword refresh', e)));
  kwWatcher.onDidDelete(() => void getKeywordRegistry(context).refresh().catch((e) => logActivationError(outputChannel, 'keyword refresh', e)));
  context.subscriptions.push(kwWatcher);

  void getKeywordRegistry(context).refresh().catch((e) => logActivationError(outputChannel, 'keyword refresh', e));
}

export function deactivate(): void {}

function parseTcaseUri(uri?: vscode.Uri | string): vscode.Uri | undefined {
  if (!uri) {
    return undefined;
  }
  return typeof uri === 'string' ? vscode.Uri.parse(uri) : uri;
}
