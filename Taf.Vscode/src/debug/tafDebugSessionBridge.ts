import * as net from 'net';
import * as vscode from 'vscode';
import { postExecClear, postExecState } from '../editors/sequenceEditorPanelRegistry';
import { stepIdForRobotLine, type StepSourceMap } from './sourceMap';

export interface RunProgressServer {
  port: number;
  close: () => void;
}

export function startRunProgressServer(
  tcaseUri: vscode.Uri,
  sourceMap: StepSourceMap,
  robotPath: string
): Promise<RunProgressServer> {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => {
      let buffer = '';
      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        let idx: number;
        while ((idx = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) {
            continue;
          }
          try {
            handleProgressMessage(tcaseUri, sourceMap, robotPath, JSON.parse(line) as Record<string, unknown>);
          } catch {
            /* ignore malformed */
          }
        }
      });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Failed to bind progress server'));
        return;
      }
      resolve({
        port: addr.port,
        close: () => server.close(),
      });
    });
  });
}

function handleProgressMessage(
  tcaseUri: vscode.Uri,
  sourceMap: StepSourceMap,
  robotPath: string,
  msg: Record<string, unknown>
): void {
  const event = msg.event as string | undefined;
  const line = typeof msg.line === 'number' ? msg.line : undefined;
  if (!line) {
    return;
  }
  const stepId = stepIdForRobotLine(line, sourceMap, robotPath, msg.source as string | undefined);
  if (!stepId) {
    return;
  }
  if (event === 'keywordStart') {
    postExecState(tcaseUri, stepId, 'Running');
  } else if (event === 'keywordEnd') {
    const status = String(msg.status ?? 'PASS').toUpperCase();
    postExecState(tcaseUri, stepId, status === 'FAIL' ? 'Fail' : 'Pass');
  }
}

export class TafDebugSessionBridge implements vscode.Disposable {
  private activeTcaseUri: vscode.Uri | undefined;
  private sourceMap: StepSourceMap = {};
  private robotPath = '';
  private disposables: vscode.Disposable[] = [];

  constructor(private readonly outputChannel: vscode.OutputChannel) {
    this.disposables.push(
      vscode.debug.onDidReceiveDebugSessionCustomEvent(async (event) => {
        if (event.session.configuration.type !== 'taf') {
          return;
        }
        await this.handleCustomEvent(event);
      }),
      vscode.debug.onDidStartDebugSession((session) => {
        if (session.configuration.type === 'taf' && session.configuration.tcaseUri) {
          this.activeTcaseUri = vscode.Uri.parse(session.configuration.tcaseUri as string);
          this.sourceMap = (session.configuration.sourceMap as StepSourceMap) ?? {};
          this.robotPath = (session.configuration.robotPath as string) ?? '';
          if (this.activeTcaseUri) {
            postExecClear(this.activeTcaseUri);
          }
        }
      }),
      vscode.debug.onDidTerminateDebugSession((session) => {
        if (session.configuration.type === 'taf') {
          this.activeTcaseUri = undefined;
        }
      })
    );
  }

  setContext(tcaseUri: vscode.Uri, sourceMap: StepSourceMap, robotPath: string): void {
    this.activeTcaseUri = tcaseUri;
    this.sourceMap = sourceMap;
    this.robotPath = robotPath;
  }

  private async handleCustomEvent(event: vscode.DebugSessionCustomEvent): Promise<void> {
    if (!this.activeTcaseUri) {
      return;
    }

    switch (event.event) {
      case 'debugpyStarted': {
        await TafDebugSessionBridge.attachDebugpy(event.session, event.body as { port?: number; addresses?: string[] });
        break;
      }
      case 'robotExited':
        this.outputChannel.appendLine('[TAF] Robot execution finished.');
        break;
    }

    if (event.body?.synced) {
      void event.session.customRequest('robot/sync');
    }
  }

  static async attachDebugpy(
    session: vscode.DebugSession,
    options?: { port?: number; addresses?: string[] | null }
  ): Promise<void> {
    if (session.configuration.noDebug || !options?.port) {
      return;
    }
    const debugpy = vscode.extensions.getExtension('ms-python.debugpy');
    if (!debugpy) {
      void vscode.window.showWarningMessage(
        'Python 调试需要安装扩展 “Python Debugger (debugpy)”。可在扩展市场搜索 ms-python.debugpy 安装。'
      );
      return;
    }
    if (!debugpy.isActive) {
      await debugpy.activate();
    }
    const debugConfiguration: vscode.DebugConfiguration = {
      type: 'debugpy',
      name: `Python ${session.name}`,
      request: 'attach',
      connect: {
        port: options.port,
        host: options.addresses?.[0] ?? '127.0.0.1',
      },
    };
    await vscode.debug.startDebugging(session.workspaceFolder, debugConfiguration, {
      parentSession: session,
      compact: true,
      lifecycleManagedByParent: false,
      consoleMode: vscode.DebugConsoleMode.MergeWithParent,
    });
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
