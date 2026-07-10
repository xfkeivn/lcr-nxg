import * as vscode from 'vscode';
import { getSelection, onSelectionChanged } from '../state/selection';
import { getActiveTcaseUri } from '../state/activeEditor';
import { applyIrChange } from '../editors/applyIrChange';
import { refreshSequencePanel } from '../editors/SequenceEditorPanel';
import type { KeywordCall, RequirementRef, TestCaseIr, TestStep } from '../types/ir';
import { findStep } from '../editors/mutations';

/** TestStand-style step / meta properties in bottom panel. */
export class StepPropertiesProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'taf.stepProperties';
  private view?: vscode.WebviewView;
  private renderTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    this.render();

    webviewView.onDidDispose(() => {
      this.view = undefined;
      if (this.renderTimer) {
        clearTimeout(this.renderTimer);
        this.renderTimer = undefined;
      }
    });

    const changeSub = onSelectionChanged(() => this.render());
    webviewView.onDidDispose(() => changeSub.dispose());

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      const tcaseUri = getActiveTcaseUri();
      if (!tcaseUri) {
        void vscode.window.showWarningMessage('请先打开序列表编辑器');
        return;
      }
      try {
        if (msg.type === 'updateKeyword' && msg.stepId && msg.keywordCall) {
          const ir = await applyIrChange(tcaseUri, (ir) => {
            const step = findStep(ir, msg.stepId);
            if (step) {
              step.keywordCall = msg.keywordCall;
            }
          });
          refreshSequencePanel(tcaseUri, ir);
        } else if (msg.type === 'updateStepComment' && msg.stepId) {
          const ir = await applyIrChange(tcaseUri, (ir) => {
            const step = findStep(ir, msg.stepId);
            if (step) {
              step.comment = msg.comment;
            }
          });
          refreshSequencePanel(tcaseUri, ir);
        } else if (msg.type === 'updateTestCaseMeta') {
          const ir = await applyIrChange(tcaseUri, (ir) => {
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
          });
          refreshSequencePanel(tcaseUri, ir);
        }
        this.render();
      } catch (e) {
        void vscode.window.showErrorMessage(`保存失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  private render(): void {
    if (!this.view) {
      return;
    }
    if (this.renderTimer) {
      clearTimeout(this.renderTimer);
    }
    this.renderTimer = setTimeout(() => void this.renderNow(), 50);
  }

  private async renderNow(): Promise<void> {
    if (!this.view) {
      return;
    }
    const nonce = getNonce();
    const { selection, step } = getSelection();
    const tcaseUri = getActiveTcaseUri();
    let ir: TestCaseIr | null = null;
    if (tcaseUri) {
      try {
        const text = (await vscode.workspace.fs.readFile(tcaseUri)).toString();
        ir = JSON.parse(text) as TestCaseIr;
      } catch {
        ir = null;
      }
    }

    let body = `<p class="hint">在序列表中选择一个步骤的 Name / Settings / Description 列</p>`;

    if (selection?.kind === 'step' && step) {
      body = renderStepProperties(selection.stepId, step as TestStep, selection.field);
    } else if (selection?.kind === 'meta' && ir) {
      body = renderMetaProperties(ir, selection.field);
    }

    this.view.webview.html = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); font-size: 13px; color: var(--vscode-foreground); padding: 12px; margin: 0; }
  h3 { margin: 0 0 12px; font-size: 13px; font-weight: 600; }
  label { display: block; margin: 10px 0 4px; font-weight: 600; font-size: 11px; text-transform: uppercase; opacity: 0.85; }
  input, textarea { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 4px 6px; font-family: inherit; font-size: 13px; }
  input:read-only { opacity: 0.75; }
  button { margin-top: 10px; padding: 6px 12px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; cursor: pointer; }
  .hint, .meta { opacity: 0.75; font-size: 12px; margin-top: 8px; }
</style>
</head><body>
${body}
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const root = document.querySelector('[data-kind]');
  document.getElementById('save')?.addEventListener('click', () => {
    const kind = root?.getAttribute('data-kind');
    if (kind === 'settings') {
      const stepId = root?.getAttribute('data-step-id');
      const library = document.getElementById('library').value.trim();
      const name = document.getElementById('keyword').value.trim();
      const argsRaw = document.getElementById('args').value.trim();
      const arguments = parseSettings(argsRaw);
      vscode.postMessage({ type: 'updateKeyword', stepId, keywordCall: { library, name, arguments } });
    } else if (kind === 'description') {
      const stepId = root?.getAttribute('data-step-id');
      const comment = document.getElementById('comment').value;
      vscode.postMessage({ type: 'updateStepComment', stepId, comment });
    } else if (kind === 'meta-doc') {
      const documentation = document.getElementById('documentation').value;
      vscode.postMessage({ type: 'updateTestCaseMeta', documentation });
    } else if (kind === 'meta-req') {
      const raw = document.getElementById('requirements').value.trim();
      const requirements = raw ? raw.split(/\\n/).filter(Boolean).map(line => {
        const parts = line.split('|').map(p => p.trim());
        return { id: parts[0] ?? '', title: parts[1] ?? '', status: parts[2] ?? '' };
      }) : [];
      vscode.postMessage({ type: 'updateTestCaseMeta', requirements });
    } else if (kind === 'meta-tags') {
      const raw = document.getElementById('tags').value.trim();
      const tags = raw ? raw.split(/\\n/).map(t => t.trim()).filter(Boolean) : [];
      vscode.postMessage({ type: 'updateTestCaseMeta', tags });
    }
  });
  function parseSettings(text) {
    return text.split(/\\n/).filter(Boolean).map(line => {
      const eq = line.indexOf('=');
      if (eq > 0) {
        const key = line.slice(0, eq).trim();
        const value = line.slice(eq + 1).trim();
        return { name: key, value, valueType: /^\\$\\{/.test(value) ? 'variable' : 'literal' };
      }
      return { value: line.trim(), valueType: /^\\$\\{/.test(line) ? 'variable' : 'literal' };
    });
  }
</script>
</body></html>`;
  }
}

function renderStepProperties(stepId: string, step: TestStep, field: string): string {
  const kw = step.keywordCall;
  const library = kw?.library ?? '—';
  const name = kw?.name ?? step.nodeType;

  if (field === 'name') {
    return `<div data-kind="name">
      <h3>Name</h3>
      <label>Name<input readonly value="${escapeAttr(name)}" /></label>
      <label>Module<input readonly value="${escapeAttr(library)}" /></label>
      <label>Type<input readonly value="${escapeAttr(step.nodeType)}" /></label>
      <p class="meta">关键字名称不可修改</p>
    </div>`;
  }

  if (field === 'settings' && kw) {
    const argsText = formatSettingsForEditor(step);
    return `<div data-kind="settings" data-step-id="${escapeAttr(stepId)}">
      <h3>Settings</h3>
      <label>Name<input id="keyword" readonly value="${escapeAttr(name)}" /></label>
      <label>Module<input id="library" value="${escapeAttr(library)}" /></label>
      <label>Parameters<textarea id="args" rows="6">${escapeHtml(argsText)}</textarea></label>
      <p class="hint">每行一个参数，格式 key=value</p>
      <button id="save">保存</button>
    </div>`;
  }

  if (field === 'description') {
    return `<div data-kind="description" data-step-id="${escapeAttr(stepId)}">
      <h3>Description</h3>
      <label>Description<textarea id="comment" rows="5">${escapeHtml(step.comment ?? '')}</textarea></label>
      <button id="save">保存</button>
    </div>`;
  }

  return `<p class="hint">无法编辑此步骤</p>`;
}

function renderMetaProperties(ir: TestCaseIr, field: string): string {
  const requirements = ir.metadata?.requirements ?? [];
  const reqText = requirements.map((r) => `${r.id} | ${r.title} | ${r.status ?? ''}`).join('\n');

  if (field === 'documentation') {
    return `<div data-kind="meta-doc">
      <h3>Test Case Description</h3>
      <label>Description<textarea id="documentation" rows="5">${escapeHtml(ir.documentation ?? '')}</textarea></label>
      <button id="save">保存</button>
    </div>`;
  }

  if (field === 'tags') {
    const tagsText = (ir.tags ?? []).join('\n');
    return `<div data-kind="meta-tags">
      <h3>Tags</h3>
      <label>Tags<textarea id="tags" rows="6">${escapeHtml(tagsText)}</textarea></label>
      <p class="hint">每行一个 Tag，例如 smoke、P0</p>
      <button id="save">保存</button>
    </div>`;
  }

  return `<div data-kind="meta-req">
    <h3>Requirements</h3>
    <label>Requirements<textarea id="requirements" rows="8">${escapeHtml(reqText)}</textarea></label>
    <p class="hint">每行一条：ID | 标题 | 状态</p>
    <button id="save">保存</button>
  </div>`;
}

function formatSettingsForEditor(step: TestStep): string {
  const args = step.keywordCall?.arguments?.filter((a) => a.name !== '__skip') ?? [];
  return args
    .map((a, i) => (a.name ? `${a.name}=${a.value}` : `Arg${i + 1}=${a.value}`))
    .join('\n');
}

function getNonce(): string {
  return Math.random().toString(36).slice(2);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/"/g, '&quot;');
}
