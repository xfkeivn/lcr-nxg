import * as vscode from 'vscode';
import * as path from 'path';
import {
  findSuiteFiles,
  readSuite,
  type SuiteJson,
} from '../project/suiteManager';

export class ProjectTreeItem extends vscode.TreeItem {
  /** For suite nodes: path to suite.json */
  suiteJsonUri?: vscode.Uri;

  constructor(
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly itemType: 'suite' | 'testcase' | 'folder' | 'hint',
    public readonly tcaseUri?: vscode.Uri
  ) {
    super(label, collapsibleState);
    if (itemType === 'testcase' && tcaseUri) {
      this.iconPath = new vscode.ThemeIcon('file-code');
      this.command = {
        command: 'taf.openSequenceEditor',
        title: 'Open Sequence Editor',
        arguments: [tcaseUri],
      };
      this.contextValue = 'testcase';
    } else if (itemType === 'suite') {
      this.iconPath = new vscode.ThemeIcon('folder-library');
      this.contextValue = 'suite';
    } else if (itemType === 'hint') {
      this.iconPath = new vscode.ThemeIcon('info');
    }
  }
}

export class ProjectExplorerProvider implements vscode.TreeDataProvider<ProjectTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<ProjectTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  constructor() {
    vscode.workspace.onDidChangeWorkspaceFolders(() => this.refresh());
    vscode.workspace.onDidCreateFiles(() => this.refresh());
    vscode.workspace.onDidDeleteFiles(() => this.refresh());
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: ProjectTreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: ProjectTreeItem): Promise<ProjectTreeItem[]> {
    if (!element) {
      const folders = vscode.workspace.workspaceFolders;
      if (!folders?.length) {
        return [
          new ProjectTreeItem('打开工作区文件夹以管理 Test Suite', vscode.TreeItemCollapsibleState.None, 'hint'),
        ];
      }
      const items: ProjectTreeItem[] = [];
      for (const folder of folders) {
        const suites = await findSuiteFiles(folder.uri);
        for (const suiteUri of suites) {
          const suite = await readSuite(suiteUri);
          const suiteItem = new ProjectTreeItem(
            suite?.name ?? path.basename(vscode.Uri.joinPath(suiteUri, '..').fsPath),
            vscode.TreeItemCollapsibleState.Expanded,
            'suite'
          );
          suiteItem.suiteJsonUri = suiteUri;
          suiteItem.description = `${suite?.testCaseRefs.length ?? 0} cases`;
          items.push(suiteItem);
        }
      }
      if (!items.length) {
        return [
          new ProjectTreeItem('暂无 Test Suite，点击 + 创建', vscode.TreeItemCollapsibleState.None, 'hint'),
        ];
      }
      return items;
    }

    if (element.itemType === 'suite' && element.suiteJsonUri) {
      const suite = await readSuite(element.suiteJsonUri);
      const suiteDir = vscode.Uri.joinPath(element.suiteJsonUri, '..');
      return (suite?.testCaseRefs ?? []).map((ref) => {
        const tcaseUri = vscode.Uri.joinPath(suiteDir, ref.file.replace(/\.robot$/i, '.tcase'));
        return new ProjectTreeItem(
          `${ref.id} — ${ref.title}`,
          vscode.TreeItemCollapsibleState.None,
          'testcase',
          tcaseUri
        );
      });
    }
    return [];
  }
}
