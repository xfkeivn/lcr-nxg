import * as path from 'path';
import * as vscode from 'vscode';
import { getPythonCommand, getExtensionPythonDir } from '../keywords/pythonEnv';
import { syncIrToRobot, robotPathForTcase } from '../sync/syncEngine';
import type { TestCaseIr } from '../types/ir';
import { getSourceMapFromIr } from './sourceMap';
import { startRunProgressServer, TafDebugSessionBridge } from './tafDebugSessionBridge';

const DEBUG_CONFIGURATIONS: vscode.DebugConfiguration[] = [
  {
    name: 'TAF: Debug Current Test Case',
    type: 'taf',
    request: 'launch',
    cwd: '${workspaceFolder}',
    target: '${file}',
    attachPython: true,
  },
  {
    name: 'TAF: Run Current Test Case',
    type: 'taf',
    request: 'launch',
    cwd: '${workspaceFolder}',
    target: '${file}',
    noDebug: true,
  },
];

export class TafDebugManager implements vscode.Disposable {
  private readonly sessionBridge: TafDebugSessionBridge;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly outputChannel: vscode.OutputChannel
  ) {
    this.sessionBridge = new TafDebugSessionBridge(outputChannel);
    this.disposables.push(
      this.sessionBridge,
      vscode.debug.registerDebugConfigurationProvider('taf', new TafDebugConfigurationProvider()),
      vscode.debug.registerDebugConfigurationProvider(
        'taf',
        {
          provideDebugConfigurations: () => DEBUG_CONFIGURATIONS,
        },
        vscode.DebugConfigurationProviderTriggerKind.Dynamic
      ),
      vscode.debug.registerDebugAdapterDescriptorFactory('taf', new TafDebugAdapterDescriptorFactory(outputChannel)),
      vscode.commands.registerCommand('taf.runTestCase', () => this.launchActiveTcase(true)),
      vscode.commands.registerCommand('taf.debugTestCase', () => this.launchActiveTcase(false)),
      vscode.commands.registerCommand('taf.toggleStepBreakpoint', (stepId: string) => this.toggleBreakpoint(stepId))
    );
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }

  async launchActiveTcase(noDebug: boolean): Promise<void> {
    const tcaseUri = await this.resolveActiveTcaseUri();
    if (!tcaseUri) {
      void vscode.window.showWarningMessage('请先打开 .tcase 序列表');
      return;
    }
    await this.launchTcase(tcaseUri, noDebug);
  }

  async launchTcase(tcaseUri: vscode.Uri, noDebug: boolean): Promise<void> {
    const folder = vscode.workspace.getWorkspaceFolder(tcaseUri);
    if (!folder) {
      void vscode.window.showWarningMessage('用例不在工作区内');
      return;
    }

    const doc = await vscode.workspace.openTextDocument(tcaseUri);
    const ir = JSON.parse(doc.getText()) as TestCaseIr;
    await syncIrToRobot(tcaseUri, ir);

    const refreshed = await vscode.workspace.openTextDocument(tcaseUri);
    const syncedIr = JSON.parse(refreshed.getText()) as TestCaseIr;
    const robotUri = robotPathForTcase(tcaseUri);
    const robotRel = path.relative(folder.uri.fsPath, robotUri.fsPath);

    const sourceMap = getSourceMapFromIr(syncedIr);
    this.sessionBridge.setContext(tcaseUri, sourceMap, robotUri.fsPath);

    const python = await getPythonCommand(folder);
    if (!python) {
      void vscode.window.showErrorMessage('未找到 Python。请在 project.json 中配置 python.executable');
      return;
    }

    let progressServer: { close: () => void } | undefined;
    const env: Record<string, string> = { ...(process.env as Record<string, string>) };
    if (noDebug) {
      try {
        const server = await startRunProgressServer(tcaseUri, sourceMap, robotUri.fsPath);
        env.TAF_PROGRESS_PORT = String(server.port);
        progressServer = server;
      } catch {
        /* optional */
      }
    }

    const listenerPath = path.join(getExtensionPythonDir(this.extensionUri), 'taf_run_listener.py');

    const launchConfig: vscode.DebugConfiguration = {
      type: 'taf',
      name: noDebug ? `TAF Run: ${syncedIr.name}` : `TAF Debug: ${syncedIr.name}`,
      request: 'launch',
      cwd: folder.uri.fsPath,
      target: robotRel,
      noDebug,
      attachPython: !noDebug,
      tcaseUri: tcaseUri.toString(),
      robotPath: robotUri.fsPath,
      sourceMap,
      python,
      robotArgs: ['--listener', listenerPath],
      env,
    };

    const started = await vscode.debug.startDebugging(folder, launchConfig);
    if (!started) {
      progressServer?.close();
      void vscode.window.showErrorMessage('无法启动 TAF 调试/运行会话');
      return;
    }

    if (progressServer) {
      const sub = vscode.debug.onDidTerminateDebugSession((session) => {
        if (session.configuration.tcaseUri === tcaseUri.toString()) {
          progressServer?.close();
          sub.dispose();
        }
      });
    }
  }

  async toggleBreakpoint(stepId: string): Promise<void> {
    const tcaseUri = await this.resolveActiveTcaseUri();
    if (!tcaseUri) {
      return;
    }
    const doc = await vscode.workspace.openTextDocument(tcaseUri);
    const ir = JSON.parse(doc.getText()) as TestCaseIr;
    const sourceMap = getSourceMapFromIr(ir);
    const line = sourceMap[stepId];
    if (!line) {
      return;
    }
    const robotUri = robotPathForTcase(tcaseUri);
    const location = new vscode.Location(robotUri, new vscode.Position(line - 1, 0));
    const existing = vscode.debug.breakpoints.filter(
      (bp) =>
        bp instanceof vscode.SourceBreakpoint &&
        bp.location.uri.toString() === robotUri.toString() &&
        bp.location.range.start.line === line - 1
    );
    if (existing.length) {
      vscode.debug.removeBreakpoints(existing);
    } else {
      vscode.debug.addBreakpoints([new vscode.SourceBreakpoint(location)]);
    }
  }

  private async resolveActiveTcaseUri(): Promise<vscode.Uri | undefined> {
    const { getActiveTcaseUri } = await import('../state/activeEditor');
    const uri = getActiveTcaseUri();
    if (uri) {
      return uri;
    }
    const editor = vscode.window.activeTextEditor;
    if (editor?.document.uri.fsPath.toLowerCase().endsWith('.tcase')) {
      return editor.document.uri;
    }
    return undefined;
  }
}

class TafDebugConfigurationProvider implements vscode.DebugConfigurationProvider {
  resolveDebugConfiguration(
    _folder: vscode.WorkspaceFolder | undefined,
    debugConfiguration: vscode.DebugConfiguration
  ): vscode.DebugConfiguration {
    return {
      attachPython: true,
      ...debugConfiguration,
    };
  }
}

class TafDebugAdapterDescriptorFactory implements vscode.DebugAdapterDescriptorFactory {
  constructor(private readonly outputChannel: vscode.OutputChannel) {}

  async createDebugAdapterDescriptor(
    session: vscode.DebugSession
  ): Promise<vscode.DebugAdapterDescriptor> {
    const python = (session.configuration.python as string) ?? (await getPythonCommand(session.workspaceFolder));
    if (!python) {
      throw new Error('无法找到 Python 解释器');
    }

    const args = ['-u', '-m', 'robotcode', 'debug-launch', '--stdio'];
    this.outputChannel.appendLine(`[TAF] Starting debug launcher: ${python} ${args.join(' ')}`);

    return new vscode.DebugAdapterExecutable(python, args, {
      cwd: session.configuration.cwd as string,
      env: {
        ...(process.env as Record<string, string>),
        ...Object.fromEntries(
          Object.entries((session.configuration.env as Record<string, string>) ?? {}).filter(
            ([, v]) => v !== undefined
          )
        ),
      },
    });
  }
}
