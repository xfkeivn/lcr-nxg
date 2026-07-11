import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { parseProjectConfig, resolveProjectPath, buildLibraryImports } from './configLoader';
import type { ProjectConfig } from './types';
import { DEFAULT_PROJECT_CONFIG } from './types';

const PROJECT_FILE = 'project.json';

export async function findProjectConfigUri(folder: vscode.WorkspaceFolder): Promise<vscode.Uri | null> {
  const root = vscode.Uri.joinPath(folder.uri, PROJECT_FILE);
  try {
    await vscode.workspace.fs.stat(root);
    return root;
  } catch {
    const found = await vscode.workspace.findFiles(
      new vscode.RelativePattern(folder, `**/${PROJECT_FILE}`),
      '**/node_modules/**',
      1
    );
    return found[0] ?? null;
  }
}

export async function loadProjectConfig(folder?: vscode.WorkspaceFolder): Promise<ProjectConfig> {
  const wsFolder = folder ?? vscode.workspace.workspaceFolders?.[0];
  if (!wsFolder) {
    return { ...DEFAULT_PROJECT_CONFIG };
  }
  const uri = await findProjectConfigUri(wsFolder);
  if (!uri) {
    return { ...DEFAULT_PROJECT_CONFIG };
  }
  const raw = (await vscode.workspace.fs.readFile(uri)).toString();
  return parseProjectConfig(raw);
}

export function getProjectRoot(folder?: vscode.WorkspaceFolder): string {
  return (folder ?? vscode.workspace.workspaceFolders?.[0])?.uri.fsPath ?? process.cwd();
}

export function resolveProjectPaths(config: ProjectConfig, projectRoot: string): ProjectConfig {
  const resolved = { ...config };
  if (resolved.python?.executable) {
    resolved.python = {
      ...resolved.python,
      executable: resolveProjectPath(resolved.python.executable, projectRoot, projectRoot),
    };
  }
  if (resolved.python?.venv) {
    resolved.python.venv = resolveProjectPath(resolved.python.venv, projectRoot, projectRoot);
  }
  if (resolved.python?.extraPaths) {
    resolved.python.extraPaths = resolved.python.extraPaths.map((p) =>
      resolveProjectPath(p, projectRoot, projectRoot)
    );
  }
  if (resolved.keywords?.customLibraries) {
    resolved.keywords.customLibraries = resolved.keywords.customLibraries.map((lib) => ({
      ...lib,
      path: resolveProjectPath(lib.path, projectRoot, projectRoot),
    }));
  }
  if (resolved.keywords?.searchPaths) {
    resolved.keywords.searchPaths = resolved.keywords.searchPaths.map((p) =>
      resolveProjectPath(p, projectRoot, projectRoot)
    );
  }
  return resolved;
}

export function getLibraryImportLines(config: ProjectConfig): string[] {
  return buildLibraryImports(config);
}

export function ensureTafCacheDir(projectRoot: string): string {
  const cacheDir = path.join(projectRoot, '.taf', 'cache');
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }
  return cacheDir;
}
