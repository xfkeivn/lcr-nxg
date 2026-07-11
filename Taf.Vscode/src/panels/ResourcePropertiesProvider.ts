import * as vscode from 'vscode';
import { getResourceTypeDef } from '../config/configLoader';
import type { ResourceParameterDef } from '../config/types';
import { updateEntry } from '../resources/resourceManager';
import {
  bindResourceFile,
  extensionsForEntry,
} from '../resources/resourceCommands';
import { typeLabel } from '../resources/resourceLoader';
import {
  getResourceSelection,
  onResourceSelectionChanged,
  setResourceSelection,
} from '../resources/selection';
import type { ResourceEntry } from '../resources/types';
import { isDatabaseResource } from '../resources/types';

const CONTEXT_DIRTY = 'taf.resourcePropertiesDirty';
const CONTEXT_HAS_SELECTION = 'taf.resourcePropertiesHasSelection';

/** Bottom panel: unified resource configuration (protocol DB + measurement I/O + binding). */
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
      setHasSelection(false);
      setDirty(false);
    });

    const sub = onResourceSelectionChanged(() => this.render());
    webviewView.onDidDispose(() => sub.dispose());

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      const sel = getResourceSelection();
      if (msg.type === 'dirtyChanged') {
        setDirty(Boolean(msg.dirty) && Boolean(sel));
        return;
      }
      if (!sel) {
        return;
      }
      try {
        if (msg.type === 'browseResourceFile') {
          const exts = extensionsForEntry(sel.entry);
          const picked = await vscode.window.showOpenDialog({
            canSelectFiles: true,
            canSelectFolders: false,
            canSelectMany: false,
            defaultUri: vscode.Uri.joinPath(sel.manifestUri, '..'),
            filters: exts[0] === '*' ? undefined : { 'Resource Files': exts },
            title: `选择 ${sel.entryName} 的资源文件`,
          });
          if (!picked?.[0]) {
            return;
          }
          const bound = await bindResourceFile(sel.manifestUri, sel.entryName, sel.entry, picked[0]);
          await updateEntry(sel.manifestUri, sel.entryName, bound);
          setResourceSelection({ ...sel, entry: bound });
          await vscode.commands.executeCommand('taf.refreshResources');
          this.render();
          void vscode.window.showInformationMessage(`已绑定文件: ${bound.file}`);
        } else if (msg.type === 'saveResource') {
          await this.persistEntry(sel.entryName, sel.manifestUri, msg.entry as ResourceEntry);
        } else if (msg.type === 'clearResourceFile') {
          const entry: ResourceEntry = { ...sel.entry, file: '', index: '' };
          await updateEntry(sel.manifestUri, sel.entryName, entry);
          setResourceSelection({ ...sel, entry });
          await vscode.commands.executeCommand('taf.refreshResources');
          this.render();
        }
      } catch (e) {
        void vscode.window.showErrorMessage(`操作失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  /** Triggered from view title Save — asks webview to submit current form. */
  requestSave(): void {
    this.view?.webview.postMessage({ type: 'saveRequest' });
  }

  private async persistEntry(
    entryName: string,
    manifestUri: vscode.Uri,
    entry: ResourceEntry
  ): Promise<void> {
    await updateEntry(manifestUri, entryName, entry);
    setResourceSelection({ entryName, entry, manifestUri });
    await vscode.commands.executeCommand('taf.refreshResources');
    this.render();
    void vscode.window.showInformationMessage(`已保存: ${entryName}`);
  }

  private render(): void {
    if (!this.view) {
      return;
    }
    const nonce = getNonce();
    const sel = getResourceSelection();
    setHasSelection(Boolean(sel));
    setDirty(false);

    const body = sel
      ? renderForm(sel.entryName, sel.entry, sel.manifestUri.toString())
      : `<p class="hint">在 Resources 面板中选择资源，或点击 + 添加后在此配置</p>`;

    const baseline = sel ? JSON.stringify(buildFormSnapshot(sel.entryName, sel.entry)) : '';

    this.view.webview.html = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); font-size: 13px; color: var(--vscode-foreground); padding: 12px; margin: 0; }
  h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
  h4 { margin: 14px 0 6px; font-size: 11px; text-transform: uppercase; opacity: 0.85; }
  label { display: block; margin: 8px 0 3px; font-weight: 600; font-size: 11px; opacity: 0.85; }
  input, textarea, select { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 4px 6px; font-family: inherit; font-size: 13px; }
  input:read-only { opacity: 0.75; }
  .row { display: flex; gap: 8px; align-items: center; margin-top: 8px; }
  button { padding: 4px 10px; background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); border: none; cursor: pointer; font-size: 12px; }
  .hint { opacity: 0.75; font-size: 12px; }
  .file-status { padding: 8px; background: var(--vscode-editor-inactiveSelectionBackground); border-radius: 3px; margin: 8px 0; font-size: 12px; }
  .unbound { color: var(--vscode-editorWarning-foreground, #cca700); }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .section { border-top: 1px solid var(--vscode-editorWidget-border); padding-top: 8px; margin-top: 8px; }
</style>
</head><body>
${body}
<input type="hidden" id="baselineJson" value="${escapeAttr(baseline)}" />
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const baseline = document.getElementById('baselineJson')?.value ?? '';

  function collectEntry() {
    const entry = JSON.parse(document.getElementById('entryJson')?.value || '{}');
    entry.description = document.getElementById('description')?.value.trim() ?? '';
    const props = {};
    document.querySelectorAll('[data-prop]').forEach(el => {
      const key = el.getAttribute('data-prop');
      if (el.type === 'checkbox') {
        props[key] = el.checked;
      } else {
        props[key] = el.value.trim();
      }
    });
    entry.properties = props;
    entry.binding = {
      physicalDevice: document.getElementById('physicalDevice')?.value.trim() ?? '',
      physicalChannel: document.getElementById('physicalChannel')?.value.trim() ?? '',
      driver: document.getElementById('driver')?.value.trim() ?? '',
      notes: document.getElementById('notes')?.value.trim() ?? '',
    };
    return entry;
  }

  function updateDirty() {
    if (!baseline) return;
    const dirty = JSON.stringify(collectEntry()) !== baseline;
    vscode.postMessage({ type: 'dirtyChanged', dirty });
  }

  function submitSave() {
    if (!document.getElementById('entryJson')) return;
    vscode.postMessage({ type: 'saveResource', entry: collectEntry() });
  }

  document.getElementById('browse')?.addEventListener('click', () => vscode.postMessage({ type: 'browseResourceFile' }));
  document.getElementById('clearFile')?.addEventListener('click', () => vscode.postMessage({ type: 'clearResourceFile' }));

  document.querySelectorAll('input:not([readonly]), textarea, select').forEach(el => {
    el.addEventListener('input', updateDirty);
    el.addEventListener('change', updateDirty);
  });

  window.addEventListener('message', (event) => {
    if (event.data?.type === 'saveRequest') {
      submitSave();
    }
  });
</script>
</body></html>`;
  }
}

function setDirty(dirty: boolean): void {
  void vscode.commands.executeCommand('setContext', CONTEXT_DIRTY, dirty);
}

function setHasSelection(has: boolean): void {
  void vscode.commands.executeCommand('setContext', CONTEXT_HAS_SELECTION, has);
}

/** Editable fields only — used for dirty comparison. */
function buildFormSnapshot(entryName: string, entry: ResourceEntry): ResourceEntry {
  const typeDef = getResourceTypeDef(entry.type);
  const props: Record<string, string | number | boolean> = {};
  for (const p of typeDef?.parameters ?? []) {
    if (p.group === 'binding' || p.key === 'description') {
      continue;
    }
    const val = entry.properties?.[p.key];
    props[p.key] = val === undefined || val === null ? (p.default ?? '') : val;
  }
  return {
    type: entry.type,
    category: entry.category,
    alias: entry.alias ?? entryName,
    description: entry.description ?? '',
    properties: props,
    binding: {
      physicalDevice: entry.binding?.physicalDevice ?? '',
      physicalChannel: entry.binding?.physicalChannel ?? '',
      driver: entry.binding?.driver ?? '',
      notes: entry.binding?.notes ?? '',
    },
  };
}

function renderForm(entryName: string, entry: ResourceEntry, manifestUri: string): string {
  const typeDef = getResourceTypeDef(entry.type);
  const bound = Boolean(entry.file?.trim());
  const showFile = isDatabaseResource(entry) || Boolean(typeDef?.fileExtensions?.length);

  const fileSection = showFile
    ? `<h4>文件绑定</h4>
  ${bound
    ? `<div class="file-status">已绑定: <strong>${escapeHtml(entry.file!)}</strong><br/>索引: ${escapeHtml(entry.index ?? '—')}</div>`
    : `<div class="file-status unbound">未绑定资源文件 — 点击下方「选择文件」</div>`}
  <div class="row">
    <button type="button" id="browse">选择文件…</button>
    ${bound ? '<button type="button" id="clearFile">解除绑定</button>' : ''}
  </div>`
    : '';

  const paramFields = renderParameterFields(entry, typeDef?.parameters ?? []);
  const bindingSection = renderBindingSection(entry);

  const entryJson = JSON.stringify({
    type: entry.type,
    category: entry.category,
    alias: entry.alias ?? entryName,
    file: entry.file ?? '',
    index: entry.index ?? '',
    id: entry.id,
  });

  return `<div>
  <h3>${escapeHtml(entryName)}</h3>
  <p class="hint">${escapeHtml(typeLabel(entry.type))} · ${escapeHtml(categoryLabel(entry.category))}</p>
  <input type="hidden" id="entryJson" value="${escapeAttr(entryJson)}" />
  <input type="hidden" id="manifestUri" value="${escapeAttr(manifestUri)}" />

  <label>名称<input readonly value="${escapeAttr(entryName)}" /></label>
  <label>类型<input readonly value="${escapeAttr(typeLabel(entry.type))}" /></label>
  <label>描述<input id="description" value="${escapeAttr(entry.description ?? '')}" /></label>

  ${fileSection}

  ${paramFields ? `<div class="section"><h4>参数</h4>${paramFields}</div>` : ''}
  ${bindingSection}
</div>`;
}

function renderParameterFields(
  entry: ResourceEntry,
  parameters: ResourceParameterDef[]
): string {
  const props = entry.properties ?? {};
  const filtered = parameters.filter((p) => p.group !== 'binding' && p.key !== 'description');
  if (!filtered.length) {
    return '';
  }

  return filtered
    .map((p) => {
      const val = props[p.key];
      const strVal = val === undefined || val === null ? String(p.default ?? '') : String(val);
      if (p.type === 'boolean') {
        const checked = val === true || val === 'true';
        return `<label><input type="checkbox" data-prop="${escapeAttr(p.key)}" ${checked ? 'checked' : ''} /> ${escapeHtml(p.label)}</label>`;
      }
      if (p.type === 'enum' && p.enum?.length) {
        const options = p.enum
          .map((opt) => {
            const sel = strVal === opt ? ' selected' : '';
            return `<option value="${escapeAttr(opt)}"${sel}>${escapeHtml(opt)}</option>`;
          })
          .join('');
        return `<label>${escapeHtml(p.label)}<select data-prop="${escapeAttr(p.key)}">${options}</select></label>`;
      }
      return `<label>${escapeHtml(p.label)}<input data-prop="${escapeAttr(p.key)}" value="${escapeAttr(strVal)}" placeholder="${escapeAttr(p.description ?? '')}" /></label>`;
    })
    .join('');
}

function renderBindingSection(entry: ResourceEntry): string {
  const b = entry.binding ?? {};
  const typeDef = getResourceTypeDef(entry.type);
  const hasBindingParams = typeDef?.parameters.some((p) => p.group === 'binding');
  if (entry.category !== 'measurement' && !hasBindingParams) {
    return '';
  }
  return `<div class="section">
  <h4>物理设备绑定</h4>
  <div class="grid">
    <label>物理设备<input id="physicalDevice" placeholder="如 Vector VN1630 #1" value="${escapeAttr(b.physicalDevice ?? '')}" /></label>
    <label>物理通道<input id="physicalChannel" placeholder="如 CAN1 / LIN2" value="${escapeAttr(b.physicalChannel ?? '')}" /></label>
  </div>
  <label>驱动 / 厂商<input id="driver" placeholder="Vector, NI, Peak…" value="${escapeAttr(b.driver ?? '')}" /></label>
  <label>备注<textarea id="notes" rows="2">${escapeHtml(b.notes ?? '')}</textarea></label>
</div>`;
}

function categoryLabel(category: string): string {
  const map: Record<string, string> = {
    network: '网络协议',
    diagnostic: '诊断协议',
    measurement: '测试测量',
    third_party: '三方软件',
  };
  return map[category] ?? category;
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
