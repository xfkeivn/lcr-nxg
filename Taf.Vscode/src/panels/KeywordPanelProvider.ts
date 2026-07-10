import * as vscode from 'vscode';
import { KEYWORD_LIBRARIES, type KeywordDef } from '../data/keywordCatalog';
import { getActiveTcaseUri } from '../state/activeEditor';
import { getSelectedStep } from '../state/selection';
import { applyIrChange } from '../editors/applyIrChange';
import {
  createKeywordStep,
  createStep,
  getSectionSteps,
  insertAfter,
  setSectionSteps,
  type StepSection,
} from '../editors/mutations';

export class KeywordTreeItem extends vscode.TreeItem {
  constructor(
    public readonly keyword: KeywordDef | null,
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
        arguments: [this],
      };
    } else {
      this.contextValue = 'library';
    }
  }
}

export class KeywordPanelProvider implements vscode.TreeDataProvider<KeywordTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<KeywordTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  getTreeItem(element: KeywordTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: KeywordTreeItem): KeywordTreeItem[] {
    if (!element) {
      return KEYWORD_LIBRARIES.map(
        (lib) =>
          new KeywordTreeItem(null, lib.name, vscode.TreeItemCollapsibleState.Expanded)
      );
    }
    const lib = KEYWORD_LIBRARIES.find((l) => l.name === element.label);
    if (!lib) {
      return [];
    }
    return lib.keywords.map(
      (kw) => new KeywordTreeItem(kw, kw.name, vscode.TreeItemCollapsibleState.None)
    );
  }

  refresh(): void {
    this._onDidChangeTreeData.fire(undefined);
  }
}

export async function insertKeywordFromCatalog(item: KeywordTreeItem): Promise<void> {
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
  const section: StepSection = 'steps';

  const args = (kw.defaultArgs ?? []).map((value) => ({
    value,
    valueType: (/^\$\{/.test(value) ? 'variable' : 'literal') as 'variable' | 'literal',
  }));

  let nodeType: import('../types/ir').StepNodeType = 'Keyword';
  if (kw.name === 'FOR') {
    nodeType = 'For';
  } else if (kw.library === 'Flow' && kw.name === 'Run Keyword If') {
    nodeType = 'If';
  }

  await applyIrChange(tcaseUri, (ir) => {
    const steps = getSectionSteps(ir, section);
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
    setSectionSteps(ir, section, insertAfter(steps, stepId, newStep));
  });

  void vscode.window.setStatusBarMessage(`已插入: ${kw.library}.${kw.name}`, 2000);
}
