import * as vscode from 'vscode';
import { getHardwareSelection, onHardwareSelectionChanged, setHardwareSelection } from '../hardware/selection';
import { updateDevice } from '../hardware/hardwareManager';
import {
  HARDWARE_KIND_LABELS,
  type HardwareBinding,
  type VirtualHardwareDevice,
} from '../hardware/types';

/** Bottom panel: virtual ↔ physical hardware binding editor. */
export class HardwarePropertiesProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'taf.hardwareProperties';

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

    const sub = onHardwareSelectionChanged(() => this.render());
    webviewView.onDidDispose(() => sub.dispose());

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      if (msg.type !== 'saveHardware' || !msg.device || !msg.manifestUri) {
        return;
      }
      try {
        const uri = vscode.Uri.parse(msg.manifestUri);
        const device = msg.device as VirtualHardwareDevice;
        await updateDevice(uri, device);
        setHardwareSelection(device, uri);
        await vscode.commands.executeCommand('taf.refreshHardware');
        this.render();
        void vscode.window.showInformationMessage(`已保存硬件配置: ${device.name}`);
      } catch (e) {
        void vscode.window.showErrorMessage(`保存失败: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  private render(): void {
    if (!this.view) {
      return;
    }
    const nonce = getNonce();
    const { device, manifestUri } = getHardwareSelection();

    const body =
      device && manifestUri
        ? renderDeviceForm(device, manifestUri.toString())
        : `<p class="hint">在 Hardware 面板中选择虚拟硬件，配置与物理设备的绑定</p>`;

    this.view.webview.html = `<!DOCTYPE html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>
  body { font-family: var(--vscode-font-family); font-size: 13px; color: var(--vscode-foreground); padding: 12px; margin: 0; }
  h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
  h4 { margin: 16px 0 6px; font-size: 11px; text-transform: uppercase; opacity: 0.85; }
  label { display: block; margin: 8px 0 3px; font-weight: 600; font-size: 11px; opacity: 0.85; }
  input, textarea { width: 100%; box-sizing: border-box; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 4px 6px; font-family: inherit; font-size: 13px; }
  input:read-only { opacity: 0.75; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  button { margin-top: 12px; padding: 6px 12px; background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; cursor: pointer; }
  .hint { opacity: 0.75; font-size: 12px; }
  .section { border-top: 1px solid var(--vscode-editorWidget-border); padding-top: 8px; margin-top: 8px; }
</style>
</head><body>
${body}
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  document.getElementById('save')?.addEventListener('click', () => {
    const manifestUri = document.getElementById('manifestUri').value;
    const device = JSON.parse(document.getElementById('deviceJson').value);
    device.description = document.getElementById('description').value;
    device.binding = {
      physicalDevice: document.getElementById('physicalDevice').value.trim(),
      physicalChannel: document.getElementById('physicalChannel').value.trim(),
      driver: document.getElementById('driver').value.trim(),
      notes: document.getElementById('notes').value.trim(),
    };
    const props = {};
    document.querySelectorAll('[data-prop]').forEach(el => {
      props[el.getAttribute('data-prop')] = el.value.trim();
    });
    device.properties = props;
    vscode.postMessage({ type: 'saveHardware', manifestUri, device });
  });
</script>
</body></html>`;
  }
}

function renderDeviceForm(device: VirtualHardwareDevice, manifestUri: string): string {
  const b: HardwareBinding = device.binding ?? {};
  const propFields = Object.entries(device.properties ?? {})
    .map(
      ([key, val]) =>
        `<label>${escapeHtml(key)}<input data-prop="${escapeAttr(key)}" value="${escapeAttr(val)}" /></label>`
    )
    .join('');

  return `<div>
  <h3>${escapeHtml(device.name)}</h3>
  <p class="hint">${escapeHtml(HARDWARE_KIND_LABELS[device.kind])} · 虚拟硬件</p>
  <input type="hidden" id="manifestUri" value="${escapeAttr(manifestUri)}" />
  <textarea id="deviceJson" hidden>${escapeHtml(JSON.stringify({ id: device.id, kind: device.kind, name: device.name }))}</textarea>

  <label>逻辑名称<input readonly value="${escapeAttr(device.name)}" /></label>
  <label>描述<input id="description" value="${escapeAttr(device.description ?? '')}" /></label>

  <div class="section">
    <h4>虚拟参数</h4>
    ${propFields || '<p class="hint">无额外参数</p>'}
  </div>

  <div class="section">
    <h4>物理设备绑定</h4>
    <div class="grid">
      <label>物理设备<input id="physicalDevice" placeholder="如 Vector VN1630 #1" value="${escapeAttr(b.physicalDevice ?? '')}" /></label>
      <label>物理通道<input id="physicalChannel" placeholder="如 CAN1 / LIN2 / AO0" value="${escapeAttr(b.physicalChannel ?? '')}" /></label>
    </div>
    <label>驱动 / 厂商<input id="driver" placeholder="如 Vector, NI, Peak" value="${escapeAttr(b.driver ?? '')}" /></label>
    <label>备注<textarea id="notes" rows="2">${escapeHtml(b.notes ?? '')}</textarea></label>
  </div>

  <button id="save">保存绑定</button>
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
