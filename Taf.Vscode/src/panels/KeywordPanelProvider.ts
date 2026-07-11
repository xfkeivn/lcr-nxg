import * as vscode from 'vscode';
import type { KeywordDef } from '../keywords/types';
import { getKeywordRegistry } from '../keywords/keywordRegistry';
import { getActiveTcaseUri } from '../state/activeEditor';
import { getSelectedStep } from '../state/selection';
import { applyIrChange } from '../editors/applyIrChange';
import {
  createKeywordStep,
  createStep,
  getSectionSteps,
  insertAfter,
  setSectionSteps,
} from '../editors/mutations';
import { resolveInsertAnchor } from '../editors/unifiedStepMove';

export interface KeywordItemRef {
  keyword: KeywordDef;
  libraryName: string;
}

export class KeywordTreeItem extends vscode.TreeItem {
  constructor(
    public readonly keyword: KeywordDef | null,
    public readonly libraryName: string,
    label: string,
    collapsibleState: vscode.TreeItemCollapsibleState
  ) {
    super(label, collapsibleState);
    if (keyword) {
      this.description = keyword.library;
      this.tooltip = `${keyword.library}.${keyword.name}\n${keyword.summary}`;
      this.contextValue = 'keyword';
      this.command = {
        command: 'taf.insertKeyword',
        title: 'Insert Keyword',
        arguments: [{ keyword, libraryName }],
      };
    } else {
      this.contextValue = 'library';
      this.iconPath = new vscode.ThemeIcon('symbol-namespace');
    }
  }
}

export class KeywordPanelProvider implements vscode.TreeDataProvider<KeywordTreeItem>, vscode.Disposable {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<KeywordTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
  private registryDisposables: vscode.Disposable[] = [];

  constructor(private readonly context: vscode.ExtensionContext) {
    const registry = getKeywordRegistry(context);
    this.registryDisposables.push(
      registry.onDidChange(() => this.refresh()),
      vscode.commands.registerCommand('taf.refreshKeywords', () => this.refreshFromRegistry()),
      vscode.commands.registerCommand('taf.showKeywordDocumentation', (item: KeywordItemRef) =>
        this.showDocumentation(item)
      )
    );
    void this.refreshFromRegistry();
  }

  dispose(): void {
    this._onDidChangeTreeData.dispose();
    for (const d of this.registryDisposables) {
      d.dispose();
    }
  }

  getTreeItem(element: KeywordTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: KeywordTreeItem): KeywordTreeItem[] {
    const registry = getKeywordRegistry(this.context);
    const libraries = registry.getLibraries();

    if (!element) {
      return libraries.map(
        (lib) =>
          new KeywordTreeItem(
            null,
            lib.name,
            lib.name,
            lib.keywords.length
              ? vscode.TreeItemCollapsibleState.Collapsed
              : vscode.TreeItemCollapsibleState.None
          )
      );
    }

    const lib = libraries.find((l) => l.name === element.libraryName);
    if (!lib) {
      return [];
    }
    return lib.keywords.map(
      (kw) =>
        new KeywordTreeItem(kw, lib.name, kw.name, vscode.TreeItemCollapsibleState.None)
    );
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }

  async refreshFromRegistry(): Promise<void> {
    const registry = getKeywordRegistry(this.context);
    await registry.refresh();
    this.refresh();
  }

  async showDocumentation(item: KeywordItemRef): Promise<void> {
    if (!item.keyword) {
      return;
    }
    await getKeywordRegistry(this.context).showDocumentation(item.keyword);
  }
}

export async function insertKeywordFromCatalog(item: KeywordItemRef): Promise<void> {
  const kw = item.keyword;
  if (!kw) {
    return;
  }
  const tcaseUri = getActiveTcaseUri();
  if (!tcaseUri) {
    void vscode.window.showWarningMessage('请先打开序列表编辑器');
    return;
  }

  const { stepId } = getSelectedStep();

  const args = (kw.defaultArgs ?? []).map((value) => ({
    value,
    valueType: (/^\$\{/.test(value) ? 'variable' : 'literal') as 'variable' | 'literal',
  }));

  let nodeType: import('../types/ir').StepNodeType = 'Keyword';
  if (kw.name === 'FOR' || kw.name.toUpperCase() === 'FOR') {
    nodeType = 'For';
  } else if (kw.name === 'Run Keyword If') {
    nodeType = 'If';
  }

  await applyIrChange(tcaseUri, (ir) => {
    const anchor = resolveInsertAnchor(ir, stepId);
    const steps = getSectionSteps(ir, anchor.section);
    let newStep;
    if (nodeType === 'If') {
      newStep = createStep('If', {
        library: 'BuiltIn',
        name: 'Run Keyword If',
        arguments: [{ value: '${condition}', valueType: 'expression' }],
      });
    } else if (nodeType === 'For') {
      newStep = createStep('For', {
        library: 'BuiltIn',
        name: 'FOR',
        arguments: [
          { value: '${i}', valueType: 'variable' },
          { value: 'IN RANGE  3', valueType: 'literal' },
        ],
      });
    } else {
      newStep = createKeywordStep(kw.library, kw.name, args);
    }
    setSectionSteps(ir, anchor.section, insertAfter(steps, anchor.afterId, newStep));
  });

  void vscode.window.setStatusBarMessage(`已插入: ${kw.library}.${kw.name}`, 2000);
}
