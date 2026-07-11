import * as vscode from 'vscode';
import type { TestCaseIr, TestStep, WebviewToExtensionMessage, Argument } from '../types/ir';
import { setStepSelection, setMetaSelection, getSelection } from '../state/selection';
import { setActiveTcaseUri } from '../state/activeEditor';
import { applyIrChange, tcaseTitleLabel } from './applyIrChange';
import {
  createStep,
  deleteFromTree,
  findStep,
  findStepLocation,
  getSectionSteps,
  insertAfter,
  moveInTree,
  setSectionSteps,
  type StepSection,
} from './mutations';
import {
  cloneStepTree,
  collectStepsForIds,
  moveStepUnified,
  pasteStepsIntoSection,
  resolveInsertAnchor,
} from './unifiedStepMove';
import { escapeInlineScript, loadWebviewBundle, missingBundleHtml } from './webviewAssets';

const stepClipboards = new Map<string, TestStep[]>();

export function getSequenceWebviewHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
  const bundle = loadWebviewBundle(extensionUri);
  if (!bundle) {
    return missingBundleHtml();
  }

  const nonce = getNonce();

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}' ${webview.cspSource}; font-src ${webview.cspSource}; img-src ${webview.cspSource} data:;">
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style nonce="${nonce}">
${bundle.style}
  </style>
  <title>TAF Sequence Editor</title>
</head>
<body>
  <div id="root"><p class="loading">加载序列表…</p></div>
  <script nonce="${nonce}">
${escapeInlineScript(bundle.script)}
  </script>
</body>
</html>`;
}

export function bindSequenceEditor(
  context: vscode.ExtensionContext,
  panel: vscode.WebviewPanel,
  document: vscode.TextDocument
): void {
  let mutating = false;

  const updateWebview = () => {
    const { selection } = getSelection();
    panel.webview.postMessage({
      type: 'load',
      document: parseDocument(document),
      selectedStepId: selection?.kind === 'step' ? selection.stepId : undefined,
    });
  };

  const updateTitle = () => {
    panel.title = tcaseTitleLabel(document);
  };

  const subs: vscode.Disposable[] = [];

  subs.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (e.document.uri.toString() === document.uri.toString()) {
        updateTitle();
      }
      if (mutating) {
        return;
      }
      if (e.document.uri.toString() === document.uri.toString()) {
        updateWebview();
      }
    })
  );

  subs.push(
    vscode.workspace.onDidSaveTextDocument((e) => {
      if (e.uri.toString() === document.uri.toString()) {
        updateTitle();
      }
    })
  );

  subs.push(
    panel.webview.onDidReceiveMessage(async (msg: WebviewToExtensionMessage) => {
      switch (msg.type) {
        case 'ready':
          updateWebview();
          break;
        case 'selectStep': {
          if (msg.stepId.endsWith('__end')) {
            break;
          }
          const ir = parseDocument(document);
          const step = findStep(ir, msg.stepId);
          const field = msg.field ?? 'name';
          const section = sectionOf(msg);
          setStepSelection(msg.stepId, step, field, section);
          panel.webview.postMessage({ type: 'stepSelected', stepId: msg.stepId, step, field });
          break;
        }
        case 'selectMeta': {
          setMetaSelection(msg.field);
          break;
        }
        case 'toggleExpand':
        case 'toggleSectionCollapse':
        case 'toggleSkip':
        case 'insertStep':
        case 'deleteStep':
        case 'deleteSteps':
        case 'moveStep':
        case 'reorderStep':
        case 'copySteps':
        case 'cutSteps':
        case 'pasteSteps':
        case 'updateKeyword':
        case 'updateStepComment':
        case 'updateTestCaseMeta':
          mutating = true;
          try {
            await applyMutation(document.uri, msg, panel);
          } finally {
            mutating = false;
          }
          break;
        case 'simulateRun':
        case 'runTestCase':
          await vscode.commands.executeCommand('taf.runTestCase');
          break;
        case 'debugTestCase':
          await vscode.commands.executeCommand('taf.debugTestCase');
          break;
        case 'toggleBreakpoint':
          await vscode.commands.executeCommand('taf.toggleStepBreakpoint', msg.stepId);
          await applyIrChange(document.uri, (ir) => {
            const step = findStep(ir, msg.stepId);
            if (step) {
              step.metadata = step.metadata ?? {};
              step.metadata.breakpoint = !step.metadata.breakpoint;
            }
          }, { refreshPanel: true, syncRobot: false });
          break;
        case 'debugContinue':
          await vscode.commands.executeCommand('workbench.action.debug.continue');
          break;
        case 'debugStepOver':
          await vscode.commands.executeCommand('workbench.action.debug.stepOver');
          break;
        case 'saveDocument':
          await vscode.commands.executeCommand('taf.saveActiveTcase');
          break;
      }
    })
  );

  panel.onDidDispose(() => {
    for (const s of subs) {
      s.dispose();
    }
  });

  panel.onDidChangeViewState((e) => {
    if (e.webviewPanel.active) {
      setActiveTcaseUri(document.uri);
    }
  });

  panel.webview.html = getSequenceWebviewHtml(panel.webview, context.extensionUri);
  updateTitle();
}

function getNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let t = '';
  for (let i = 0; i < 32; i++) {
    t += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return t;
}

function parseDocument(document: vscode.TextDocument): TestCaseIr {
  try {
    return JSON.parse(document.getText()) as TestCaseIr;
  } catch {
    return { irVersion: '1.0', id: 'invalid', name: 'Invalid JSON', steps: [] };
  }
}

function sectionOf(msg: WebviewToExtensionMessage): StepSection {
  if ('section' in msg && msg.section) {
    return msg.section;
  }
  return 'steps';
}

async function applyMutation(
  tcaseUri: vscode.Uri,
  msg: WebviewToExtensionMessage,
  panel: vscode.WebviewPanel
): Promise<void> {
  const ir = await applyIrChange(
    tcaseUri,
    (ir) => {
      const section = sectionOf(msg);

      switch (msg.type) {
        case 'toggleExpand': {
          const step = findStep(ir, msg.stepId);
          if (step && isBlockNode(step.nodeType)) {
            step.metadata = step.metadata ?? {};
            step.metadata.ui = step.metadata.ui ?? {};
            step.metadata.ui.expanded = !(step.metadata.ui.expanded ?? true);
          }
          break;
        }
        case 'toggleSectionCollapse': {
          ir.metadata = ir.metadata ?? {};
          const ui = (ir.metadata.ui as { setupCollapsed?: boolean; teardownCollapsed?: boolean } | undefined) ?? {};
          ir.metadata.ui = ui;
          if (msg.section === 'setup') {
            ui.setupCollapsed = !(ui.setupCollapsed ?? false);
          } else {
            ui.teardownCollapsed = !(ui.teardownCollapsed ?? false);
          }
          break;
        }
        case 'toggleSkip': {
          const step = findStep(ir, msg.stepId);
          if (step?.keywordCall) {
            const args = step.keywordCall.arguments;
            const skipTag = args.find((a: Argument) => a.name === '__skip');
            if (skipTag) {
              step.keywordCall.arguments = args.filter((a: Argument) => a.name !== '__skip');
            } else {
              args.push({ name: '__skip', value: 'true', valueType: 'literal' });
            }
          }
          break;
        }
        case 'insertStep': {
          if (section === 'meta') {
            break;
          }
          const anchor = resolveInsertAnchor(ir, msg.afterId);
          const newStep = createStep(msg.nodeType);
          const steps = getSectionSteps(ir, anchor.section);
          setSectionSteps(ir, anchor.section, insertAfter(steps, anchor.afterId, newStep));
          break;
        }
        case 'deleteStep': {
          if (msg.stepId.endsWith('__end')) {
            break;
          }
          const loc = findStepLocation(ir, msg.stepId);
          if (!loc) {
            break;
          }
          setSectionSteps(
            ir,
            loc.section,
            deleteFromTree(getSectionSteps(ir, loc.section), msg.stepId)
          );
          break;
        }
        case 'deleteSteps': {
          for (const id of msg.stepIds) {
            if (id.endsWith('__end')) {
              continue;
            }
            const loc = findStepLocation(ir, id);
            if (loc) {
              setSectionSteps(
                ir,
                loc.section,
                deleteFromTree(getSectionSteps(ir, loc.section), id)
              );
            }
          }
          break;
        }
        case 'moveStep': {
          const loc = findStepLocation(ir, msg.stepId);
          if (!loc) {
            break;
          }
          const steps = moveInTree(getSectionSteps(ir, loc.section), msg.stepId, msg.direction);
          setSectionSteps(ir, loc.section, steps);
          break;
        }
        case 'reorderStep': {
          moveStepUnified(ir, msg.stepId, msg.targetStepId, msg.position ?? 'before');
          break;
        }
        case 'copySteps': {
          const clones = collectStepsForIds(ir, msg.stepIds).map(cloneStepTree);
          stepClipboards.set(tcaseUri.toString(), clones);
          panel.webview.postMessage({ type: 'clipboardReady', count: clones.length });
          break;
        }
        case 'cutSteps': {
          const clones = collectStepsForIds(ir, msg.stepIds).map(cloneStepTree);
          stepClipboards.set(tcaseUri.toString(), clones);
          for (const id of msg.stepIds) {
            const loc = findStepLocation(ir, id);
            if (loc) {
              setSectionSteps(
                ir,
                loc.section,
                deleteFromTree(getSectionSteps(ir, loc.section), id)
              );
            }
          }
          panel.webview.postMessage({ type: 'clipboardReady', count: clones.length });
          break;
        }
        case 'pasteSteps': {
          const clip = stepClipboards.get(tcaseUri.toString());
          if (!clip?.length) {
            break;
          }
          const clones = clip.map(cloneStepTree);
          const anchor = resolveInsertAnchor(ir, msg.afterId);
          pasteStepsIntoSection(ir, anchor.section, anchor.afterId, clones);
          break;
        }
        case 'updateKeyword': {
          const step = findStep(ir, msg.stepId);
          if (step) {
            step.keywordCall = msg.keywordCall;
          }
          break;
        }
        case 'updateStepComment': {
          const step = findStep(ir, msg.stepId);
          if (step) {
            step.comment = msg.comment;
          }
          break;
        }
        case 'updateTestCaseMeta': {
          if (msg.documentation !== undefined) {
            ir.documentation = msg.documentation;
          }
          if (msg.requirements !== undefined) {
            ir.metadata = ir.metadata ?? {};
            ir.metadata.requirements = msg.requirements;
          }
          if (msg.tags !== undefined) {
            ir.tags = msg.tags;
          }
          break;
        }
      }
    },
    { refreshPanel: false, syncRobot: false }
  );
  const sel = getSelection().selection;
  panel.webview.postMessage({
    type: 'load',
    document: ir,
    selectedStepId: sel?.kind === 'step' ? sel.stepId : undefined,
  });
}

function isBlockNode(nodeType: TestStep['nodeType']): boolean {
  return ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'].includes(nodeType);
}
