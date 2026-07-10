import * as vscode from 'vscode';
import type { TestCaseIr, TestStep, WebviewToExtensionMessage, Argument } from '../types/ir';
import { setStepSelection, setMetaSelection } from '../state/selection';
import { moveStepRelative } from '../sync/treeUtils';
import { applyIrChange } from './applyIrChange';
import {
  createStep,
  deleteFromTree,
  findStep,
  getSectionSteps,
  insertAfter,
  moveInTree,
  setSectionSteps,
  flattenSteps,
  type StepSection,
} from './mutations';
import { escapeInlineScript, loadWebviewBundle, missingBundleHtml } from './webviewAssets';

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
    panel.webview.postMessage({ type: 'load', document: parseDocument(document) });
  };

  const subs: vscode.Disposable[] = [];

  subs.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (mutating) {
        return;
      }
      if (e.document.uri.toString() === document.uri.toString()) {
        updateWebview();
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
        case 'toggleSkip':
        case 'insertStep':
        case 'deleteStep':
        case 'moveStep':
        case 'reorderStep':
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
          await simulateExecution(panel, parseDocument(document));
          break;
      }
    })
  );

  panel.onDidDispose(() => {
    for (const s of subs) {
      s.dispose();
    }
  });

  panel.webview.html = getSequenceWebviewHtml(panel.webview, context.extensionUri);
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
  const syncRobot =
    msg.type !== 'toggleExpand' &&
    msg.type !== 'updateStepComment' &&
    !(msg.type === 'updateTestCaseMeta' && msg.requirements !== undefined && msg.documentation === undefined && msg.tags === undefined);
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
          const newStep = createStep(msg.nodeType);
          const steps = getSectionSteps(ir, section);
          setSectionSteps(ir, section, insertAfter(steps, msg.afterId, newStep));
          break;
        }
        case 'deleteStep': {
          if (section === 'meta') {
            break;
          }
          if (msg.stepId.endsWith('__end')) {
            break;
          }
          const steps = deleteFromTree(getSectionSteps(ir, section), msg.stepId);
          setSectionSteps(ir, section, steps);
          break;
        }
        case 'moveStep': {
          const steps = moveInTree(getSectionSteps(ir, section), msg.stepId, msg.direction);
          setSectionSteps(ir, section, steps);
          break;
        }
        case 'reorderStep': {
          const steps = getSectionSteps(ir, section);
          const result = moveStepRelative(
            steps,
            msg.stepId,
            msg.targetStepId,
            msg.position ?? 'before'
          );
          if (result.changed) {
            setSectionSteps(ir, section, result.steps);
          }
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
    { refreshPanel: false, syncRobot }
  );
  panel.webview.postMessage({ type: 'load', document: ir });
}

function isBlockNode(nodeType: TestStep['nodeType']): boolean {
  return ['If', 'For', 'While', 'Sequence', 'ElseIf', 'Else'].includes(nodeType);
}

async function simulateExecution(panel: vscode.WebviewPanel, ir: TestCaseIr): Promise<void> {
  const all = [
    ...flattenSteps(ir.setup ?? []),
    ...flattenSteps(ir.steps),
    ...flattenSteps(ir.teardown ?? []),
  ];
  panel.webview.postMessage({ type: 'execClear' });
  for (const step of all) {
    if (!step.keywordCall) {
      continue;
    }
    panel.webview.postMessage({ type: 'execState', stepId: step.id, status: 'Running' });
    await delay(400);
    const fail = step.keywordCall.name.toLowerCase().includes('fail');
    panel.webview.postMessage({
      type: 'execState',
      stepId: step.id,
      status: fail ? 'Fail' : 'Pass',
    });
    if (fail) {
      break;
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
