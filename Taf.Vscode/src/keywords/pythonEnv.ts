import * as cp from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { loadProjectConfig, getProjectRoot, resolveProjectPaths } from '../config/projectLoader';

export async function getPythonCommand(folder?: vscode.WorkspaceFolder): Promise<string | undefined> {
  const projectRoot = getProjectRoot(folder);
  const config = resolveProjectPaths(await loadProjectConfig(folder), projectRoot);

  if (config.python?.venv) {
    const venvPython =
      process.platform === 'win32'
        ? path.join(config.python.venv, 'Scripts', 'python.exe')
        : path.join(config.python.venv, 'bin', 'python3');
    if (fs.existsSync(venvPython)) {
      return venvPython;
    }
  }

  if (config.python?.executable && !config.python.useBundled) {
    const exe = config.python.executable;
    if (fs.existsSync(exe)) {
      return exe;
    }
  }

  const fromPath = await whichPython('python');
  if (fromPath) {
    return fromPath;
  }
  return whichPython('python3');
}

async function whichPython(cmd: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const proc = cp.spawn(cmd, ['--version'], { shell: true });
    proc.on('error', () => resolve(undefined));
    proc.on('close', (code) => resolve(code === 0 ? cmd : undefined));
  });
}

export async function getRobotCodeModule(python: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    cp.exec(`"${python}" -m robotcode --version`, (err, stdout) => {
      if (err) {
        resolve(undefined);
        return;
      }
      resolve(stdout.trim() ? 'robotcode' : undefined);
    });
  });
}

export function getExtensionPythonDir(extensionUri: vscode.Uri): string {
  return path.join(extensionUri.fsPath, 'python');
}
