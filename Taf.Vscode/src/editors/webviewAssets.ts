import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

const DIST_SEGMENTS = ['webview', 'dist', 'assets'] as const;

export interface WebviewBundle {
  script: string;
  style: string;
}

/** Read built webview bundle once per extension host (avoids vscode-resource fetch + SW). */
export function loadWebviewBundle(extensionUri: vscode.Uri): WebviewBundle | null {
  const assetsDir = path.join(extensionUri.fsPath, ...DIST_SEGMENTS);
  const scriptPath = path.join(assetsDir, 'index.js');
  const stylePath = path.join(assetsDir, 'style.css');

  if (!fs.existsSync(scriptPath) || !fs.existsSync(stylePath)) {
    return null;
  }

  return {
    script: fs.readFileSync(scriptPath, 'utf8'),
    style: fs.readFileSync(stylePath, 'utf8'),
  };
}

/** Prevent `</script>` in bundle from terminating the inline script tag. */
export function escapeInlineScript(source: string): string {
  return source.replace(/<\/script/gi, '<\\/script');
}

export function missingBundleHtml(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="UTF-8" /><title>TAF</title></head>
<body style="font-family: var(--vscode-font-family); padding: 16px;">
  <p>序列表 Webview 资源未找到。</p>
  <p>请在扩展目录执行：<code>npm run build</code></p>
</body>
</html>`;
}

export function getDistResourceRoots(extensionUri: vscode.Uri): vscode.Uri[] {
  return [vscode.Uri.joinPath(extensionUri, 'webview', 'dist')];
}
