import * as cp from 'child_process';
import * as vscode from 'vscode';
import {
  LanguageClient,
  LanguageClientOptions,
  ServerOptions,
} from 'vscode-languageclient/node';
import type { LspDocumentImport, LspKeyword } from './types';
import { getPythonCommand, getRobotCodeModule } from './pythonEnv';

let client: LanguageClient | undefined;
let clientFolder: string | undefined;

export async function getRobotcodeLanguageClient(
  folder: vscode.WorkspaceFolder,
  discoveryRobotPath: string
): Promise<LanguageClient | undefined> {
  const folderKey = folder.uri.fsPath;
  if (client && clientFolder === folderKey && client.isRunning()) {
    return client;
  }

  const python = await getPythonCommand(folder);
  if (!python) {
    return undefined;
  }

  const module = await getRobotCodeModule(python);
  if (!module) {
    return undefined;
  }

  if (client) {
    try {
      await client.stop();
    } catch {
      /* ignore */
    }
    client = undefined;
  }

  const serverOptions: ServerOptions = {
    command: python,
    args: ['-u', '-m', 'robotcode', 'language-server', '--stdio'],
    options: { cwd: folder.uri.fsPath },
  };

  const clientOptions: LanguageClientOptions = {
    documentSelector: [{ language: 'robotframework', scheme: 'file' }],
    synchronize: {
      fileEvents: vscode.workspace.createFileSystemWatcher('**/*.{robot,resource,tcase,json}'),
    },
  };

  client = new LanguageClient('tafRobotcodeLsp', 'TAF RobotCode Language Server', serverOptions, clientOptions);
  clientFolder = folderKey;

  try {
    await client.start();
    await vscode.workspace.openTextDocument(vscode.Uri.file(discoveryRobotPath));
    return client;
  } catch {
    client = undefined;
    return undefined;
  }
}

export async function lspGetDocumentImports(
  client: LanguageClient,
  documentUri: vscode.Uri
): Promise<LspDocumentImport[]> {
  try {
    const result = await client.sendRequest<LspDocumentImport[]>('robot/keywordsview/getDocumentImports', {
      textDocument: { uri: documentUri.toString() },
    });
    return result ?? [];
  } catch {
    return [];
  }
}

export async function lspGetDocumentKeywords(
  client: LanguageClient,
  documentUri: vscode.Uri
): Promise<LspKeyword[]> {
  try {
    const result = await client.sendRequest<LspKeyword[]>('robot/keywordsview/getDocumentKeywords', {
      textDocument: { uri: documentUri.toString() },
    });
    return result ?? [];
  } catch {
    return [];
  }
}

export async function lspGetDocumentationUrl(
  client: LanguageClient,
  documentUri: vscode.Uri,
  importId?: string,
  keywordId?: string
): Promise<string | undefined> {
  try {
    return await client.sendRequest<string>('robot/keywordsview/getDocumentationUrl', {
      textDocument: { uri: documentUri.toString() },
      importId,
      keywordId,
    });
  } catch {
    return undefined;
  }
}

export async function stopRobotcodeLanguageClient(): Promise<void> {
  if (client) {
    try {
      await client.stop();
    } catch {
      /* ignore */
    }
    client = undefined;
    clientFolder = undefined;
  }
}

export function runRobotcodeDebugLaunch(python: string, cwd: string, extraArgs: string[] = []): cp.ChildProcess {
  return cp.spawn(python, ['-u', '-m', 'robotcode', 'debug-launch', '--stdio', ...extraArgs], {
    cwd,
    env: { ...process.env },
  });
}
