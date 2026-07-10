import * as vscode from 'vscode';
import { getSelectedStep, onSelectionChanged } from '../state/selection';
import { getActiveTcaseUri } from '../state/activeEditor';
import { applyKeywordUpdate } from '../sync/syncEngine';
import { refreshSequencePanel } from '../editors/SequenceEditorPanel';
import type { KeywordCall } from '../types/ir';

/** Editable step properties sidebar. */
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

    webviewView.webview.onDidReceiveMessage(async (msg: { type: string; stepId?: string; keywordCall?: KeywordCall }) => {
      if (msg.type !== 'updateKeyword' || !msg.stepId || !msg.keywordCall) {
        return;
      }
      const tcaseUri = getActiveTcaseUri();
      if (!tcaseUri) {
        void vscode.window.showWarningMessage('请先打开序列表编辑器');
        return;
      }
      try {
        const ir = await applyKeywordUpdate(tcaseUri, msg.stepId, msg.keywordCall);
        refreshSequencePanel(tcaseUri, ir);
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
    this.renderTimer = setTimeout(() => this.renderNow(), 50);
  }

  private renderNow(): void {
    if (!this.view) {
      return;
    }
    const nonce = getNonce();
    const { stepId, step } = getSelectedStep();
    const s = step as {
      nodeType?: string;
      keywordCall?: { library: string; name: string; arguments: { value: string }[] };
    } | null;

    const kw = s?.keywordCall;
    const argsText = kw?.arguments?.filter((a) => a.value).map((a) => a.value).join('\n') ?? '';

    const body =
      s && stepId && kw
        ? `
      <label>Library<input id="library" value="${escapeAttr(kw.library)}" /></label>
      <label>Keyword<input id="keyword" value="${escapeAttr(kw.name)}" /></label>
      <label>Arguments<textarea id="args" rows="4">${escapeHtml(argsText)}</textarea></label>
      <p class="hint">每行一个参数</p>
      <button id="save">保存</button>
      <p class="meta">Type: ${escapeHtml(s.nodeType ?? '—')} · ID: ${escapeHtml(stepId)}</p>
    `
        : `<p class="hint">在序列表中选择一个步骤</p>`;

    this.view.webview.html = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); font-size: 13px; color: var(--vscode-foreground); padding: 12px; }
  label { display: block; margin: 10px 0 4px; font-weight: 600; }
  input, textarea { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 4px 6px; }
  button { margin-top: 10px; padding: 6px 12px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; cursor: pointer; }
  .hint, .meta { opacity: 0.75; font-size: 12px; }
</style>
</head><body>
${body}
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const stepId = ${JSON.stringify(stepId)};
  document.getElementById('save')?.addEventListener('click', () => {
    const library = document.getElementById('library').value.trim();
    const name = document.getElementById('keyword').value.trim();
    const argsRaw = document.getElementById('args').value.trim();
    const arguments = argsRaw ? argsRaw.split(/\\n/).filter(Boolean).map(v => ({ value: v, valueType: /^\\$\\{/.test(v) ? 'variable' : 'literal' })) : [];
    vscode.postMessage({ type: 'updateKeyword', stepId, keywordCall: { library, name, arguments } });
  });
</script>
</body></html>`;
  }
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
