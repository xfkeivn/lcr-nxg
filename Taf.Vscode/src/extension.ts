import * as vscode from 'vscode';
import { openSequenceEditorPanel, refreshSequencePanel } from './editors/SequenceEditorPanel';
import { StepPropertiesProvider } from './panels/StepPropertiesProvider';
import { KeywordPanelProvider, insertKeywordFromCatalog } from './panels/KeywordPanelProvider';
import { ProjectExplorerProvider } from './panels/ProjectExplorerProvider';
import { ResourcesTreeProvider } from './panels/ResourcesTreeProvider';
import { syncRobotToIr, syncIrToRobot } from './sync/syncEngine';
import { getActiveTcaseUri } from './state/activeEditor';
import { commandAddTestCase, commandAddTestSuite } from './project/projectCommands';
import { HardwareTreeProvider, selectHardwareItem } from './panels/HardwareTreeProvider';
import { HardwarePropertiesProvider } from './panels/HardwarePropertiesProvider';
import { ResourcePropertiesProvider } from './panels/ResourcePropertiesProvider';
import { commandAddResource, commandDeleteResource, selectResourceItem } from './resources/resourceCommands';
import { commandAddHardware, commandBindHardware, commandDeleteHardware } from './hardware/hardwareCommands';
import { insertResourceElement } from './resources/insertResource';
import type { ResourceElementRef } from './resources/types';

export function activate(context: vscode.ExtensionContext): void {
  const propsProvider = new StepPropertiesProvider(context);
  const hardwarePropsProvider = new HardwarePropertiesProvider();
  const resourcePropsProvider = new ResourcePropertiesProvider();
  const keywordProvider = new KeywordPanelProvider();
  const projectProvider = new ProjectExplorerProvider();
  const resourcesProvider = new ResourcesTreeProvider();
  const hardwareProvider = new HardwareTreeProvider();

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(StepPropertiesProvider.viewType, propsProvider),
    vscode.window.registerWebviewViewProvider(HardwarePropertiesProvider.viewType, hardwarePropsProvider),
    vscode.window.registerWebviewViewProvider(ResourcePropertiesProvider.viewType, resourcePropsProvider),
    vscode.window.registerTreeDataProvider('taf.projectExplorer', projectProvider),
    vscode.window.registerTreeDataProvider('taf.resources', resourcesProvider),
    vscode.window.registerTreeDataProvider('taf.hardware', hardwareProvider),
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
    vscode.commands.registerCommand('taf.addTestSuite', async () => {
      await commandAddTestSuite();
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.addTestCase', async (item?: import('./panels/ProjectExplorerProvider').ProjectTreeItem) => {
      await commandAddTestCase(item);
      projectProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.addResource', async () => {
      await commandAddResource();
      resourcesProvider.refresh();
      await vscode.commands.executeCommand('taf.resourceProperties.focus');
    }),
    vscode.commands.registerCommand('taf.deleteResource', async (item?: import('./panels/ResourcesTreeProvider').ResourceTreeItem) => {
      await commandDeleteResource(item);
      resourcesProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.selectResource', (item: import('./panels/ResourcesTreeProvider').ResourceTreeItem) => {
      selectResourceItem(item);
      void vscode.commands.executeCommand('taf.resourceProperties.focus');
    }),
    vscode.commands.registerCommand('taf.addHardware', async () => {
      await commandAddHardware();
      hardwareProvider.refresh();
      await vscode.commands.executeCommand('taf.hardwareProperties.focus');
    }),
    vscode.commands.registerCommand('taf.deleteHardware', async (item?: import('./panels/HardwareTreeProvider').HardwareTreeItem) => {
      await commandDeleteHardware(item);
      hardwareProvider.refresh();
    }),
    vscode.commands.registerCommand('taf.bindHardware', async (item?: import('./panels/HardwareTreeProvider').HardwareTreeItem) => {
      await commandBindHardware(item);
    }),
    vscode.commands.registerCommand('taf.selectHardware', (item: import('./panels/HardwareTreeProvider').HardwareTreeItem) => {
      selectHardwareItem(item);
      void vscode.commands.executeCommand('taf.hardwareProperties.focus');
    }),
    vscode.commands.registerCommand('taf.refreshHardware', () => hardwareProvider.refresh()),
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
