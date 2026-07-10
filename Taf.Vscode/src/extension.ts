import * as vscode from 'vscode';
import { openSequenceEditorPanel, refreshSequencePanel } from './editors/SequenceEditorPanel';
import { StepPropertiesProvider } from './panels/StepPropertiesProvider';
import { KeywordPanelProvider, insertKeywordFromCatalog } from './panels/KeywordPanelProvider';
import { ProjectExplorerProvider } from './panels/ProjectExplorerProvider';
import { ResourcesTreeProvider } from './panels/ResourcesTreeProvider';
import { syncRobotToIr, syncIrToRobot } from './sync/syncEngine';
import { getActiveTcaseUri } from './state/activeEditor';
import { insertResourceElement } from './resources/insertResource';
import type { ResourceElementRef } from './resources/types';

export function activate(context: vscode.ExtensionContext): void {
  const propsProvider = new StepPropertiesProvider(context);
  const keywordProvider = new KeywordPanelProvider();
  const projectProvider = new ProjectExplorerProvider();
  const resourcesProvider = new ResourcesTreeProvider();

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(StepPropertiesProvider.viewType, propsProvider),
    vscode.window.registerTreeDataProvider('taf.projectExplorer', projectProvider),
    vscode.window.registerTreeDataProvider('taf.resources', resourcesProvider),
    vscode.window.registerTreeDataProvider('taf.keywords', keywordProvider),
    vscode.commands.registerCommand('taf.openSequenceEditor', (uri?: vscode.Uri) =>
      openSequenceEditorPanel(context, uri)
    ),
    vscode.commands.registerCommand('taf.insertKeyword', (item: import('./panels/KeywordPanelProvider').KeywordTreeItem) =>
      insertKeywordFromCatalog(item)
    ),
    vscode.commands.registerCommand('taf.insertResourceElement', (element: ResourceElementRef) =>
      insertResourceElement(element)
    ),
    vscode.commands.registerCommand('taf.refreshProject', () => projectProvider.refresh()),
    vscode.commands.registerCommand('taf.refreshResources', () => resourcesProvider.refresh()),
    vscode.commands.registerCommand('taf.syncToRobot', async (uri?: vscode.Uri) => {
      const target = uri ?? getActiveTcaseUri() ?? vscode.window.activeTextEditor?.document.uri;
      if (!target?.fsPath.toLowerCase().endsWith('.tcase')) {
        void vscode.window.showWarningMessage('请选择一个 .tcase 文件');
        return;
      }
      const text = (await vscode.workspace.fs.readFile(target)).toString();
      const ir = JSON.parse(text);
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
    })
  );
}

export function deactivate(): void {}
