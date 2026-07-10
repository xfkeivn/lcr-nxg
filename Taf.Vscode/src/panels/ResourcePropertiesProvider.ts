import * as vscode from 'vscode';
import {
  getResourceSelection,
  onResourceSelectionChanged,
  setResourceSelection,
} from '../resources/selection';
import { updateAlias } from '../resources/resourceManager';
import {
  bindResourceFile,
  extensionsForConfig,
} from '../resources/resourceCommands';
import { typeLabel } from '../resources/resourceLoader';
import type { ResourceAliasConfig } from '../resources/types';

/** Bottom panel: resource file binding and metadata. */
export class ResourcePropertiesProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'taf.resourceProperties';

  private view?: vscode.WebviewView;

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
    });

    const sub = onResourceSelectionChanged(() => this.render());
    webviewView.onDidDispose(() => sub.dispose());

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      const sel = getResourceSelection();
      if (!sel) {
        return;
      }
      try {
        if (msg.type === 'browseResourceFile') {
          const exts = extensionsForConfig(sel.config);
          const picked = await vscode.window.showOpenDialog({
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            defaultUri: vscode.Uri.joinPath(sel.manifestUri, '..'),
            filters: exts[0] === '*' ? undefined : { 'Resource Files': exts },
            title: `选择 ${sel.aliasName} 的资源文件`,
          });
          if (!picked?.[0]) {
            return;
          }
          const bound = await bindResourceFile(sel.manifestUri, sel.aliasName, sel.config, picked[0]);
          await updateAlias(sel.manifestUri, sel.aliasName, bound);
          setResourceSelection({ ...sel, config: bound });
          await vscode.commands.executeCommand('taf.refreshResources');
          this.render();
          void vscode.window.showInformationMessage(`已绑定文件: ${bound.file}`);
        } else if (msg.type === 'saveResource') {
          const config = msg.config as ResourceAliasConfig;
          await updateAlias(sel.manifestUri, sel.aliasName, config);
          setResourceSelection({ ...sel, config });
          await vscode.commands.executeCommand('taf.refreshResources');
          this.render();
          void vscode.window.showInformationMessage(`已保存: ${sel.aliasName}`);
        } else if (msg.type === 'clearResourceFile') {
          const config: ResourceAliasConfig = { ...sel.config, file: '', index: '' };
          await updateAlias(sel.manifestUri, sel.aliasName, config);
          setResourceSelection({ ...sel, config });
          await vscode.commands.executeCommand('taf.refreshResources');
          this.render();
        }
      } catch (e) {
        void vscode.window.showErrorMessage(`操作失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  private render(): void {
    if (!this.view) {
      return;
    }
    const nonce = getNonce();
    const sel = getResourceSelection();
    const body = sel ? renderForm(sel) : `<p class="hint">在 Resources 面板中选择资源，或点击 + 添加新资源后在此绑定文件</p>`;

    this.view.webview.html = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); font-size: 13px; color: var(--vscode-foreground); padding: 12px; margin: 0; }
  h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
  h4 { margin: 14px 0 6px; font-size: 11px; text-transform: uppercase; opacity: 0.85; }
  label { display: block; margin: 8px 0 3px; font-weight: 600; font-size: 11px; opacity: 0.85; }
  input, textarea { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 4px 6px; font-family: inherit; font-size: 13px; }
  input:read-only { opacity: 0.75; }
  .row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
  button { padding: 6px 12px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; cursor: pointer; }
  button.secondary { background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  .hint { opacity: 0.75; font-size: 12px; }
  .file-status { padding: 8px; background: var(--vscode-editor-inactiveSelectionBackground); border-radius: 3px; margin: 8px 0; font-size: 12px; }
  .unbound { color: var(--vscode-editorWarning-foreground, #cca700); }
</style>
</head><body>
${body}
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  document.getElementById('browse')?.addEventListener('click', () => vscode.postMessage({ type: 'browseResourceFile' }));
  document.getElementById('clearFile')?.addEventListener('click', () => vscode.postMessage({ type: 'clearResourceFile' }));
  document.getElementById('save')?.addEventListener('click', () => {
    const config = JSON.parse(document.getElementById('configJson').value);
    config.description = document.getElementById('description').value;
    config.channel = document.getElementById('channel').value.trim();
    config.node = document.getElementById('node').value.trim() || undefined;
    config.variant = document.getElementById('variant').value.trim() || undefined;
    vscode.postMessage({ type: 'saveResource', config });
  });
</script>
</body></html>`;
  }
}

function renderForm(sel: { aliasName: string; config: ResourceAliasConfig; manifestUri: vscode.Uri }): string {
  const c = sel.config;
  const bound = Boolean(c.file?.trim());
  const fileStatus = bound
    ? `<div class="file-status">已绑定: <strong>${escapeHtml(c.file!)}</strong><br/>索引: ${escapeHtml(c.index ?? '—')}</div>`
    : `<div class="file-status unbound">未绑定资源文件 — 点击下方「选择文件」</div>`;

  const configJson = JSON.stringify({
    type: c.type,
    file: c.file ?? '',
    index: c.index ?? '',
  });

  return `<div>
  <h3>${escapeHtml(sel.aliasName)}</h3>
  <p class="hint">${escapeHtml(typeLabel(c.type))} 资源</p>
  <input type="hidden" id="configJson" value="${escapeAttr(configJson)}" />

  <label>名称<input readonly value="${escapeAttr(sel.aliasName)}" /></label>
  <label>类型<input readonly value="${escapeAttr(typeLabel(c.type))}" /></label>
  <label>描述<input id="description" value="${escapeAttr(c.description ?? '')}" /></label>

  <h4>文件绑定</h4>
  ${fileStatus}
  <div class="row">
    <button type="button" id="browse">选择文件…</button>
    ${bound ? '<button type="button" class="secondary" id="clearFile">解除绑定</button>' : ''}
  </div>

  <h4>通道 / 参数</h4>
  <label>Channel<input id="channel" value="${escapeAttr(c.channel ?? '')}" placeholder="\${CAN.Ch0}" /></label>
  <label>Node<input id="node" value="${escapeAttr(c.node ?? '')}" placeholder="ECU 节点名" /></label>
  <label>Variant<input id="variant" value="${escapeAttr(c.variant ?? '')}" placeholder="诊断变体" /></label>

  <button type="button" id="save">保存</button>
</div>`;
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
