import * as cp from 'child_process';
import * as path from 'path';
import * as vscode from 'vscode';
import type { KeywordLibrary } from './types';
import type { ProjectConfig } from '../config/types';
import { getPythonCommand, getExtensionPythonDir } from './pythonEnv';

function librarySpecsFromConfig(config: ProjectConfig): string[] {
  const specs: string[] = [];
  for (const lib of config.keywords?.defaultLibraries?.builtin ?? ['BuiltIn']) {
    specs.push(lib);
  }
  for (const lib of config.keywords?.standardLibraries ?? []) {
    if (lib.enabled !== false) {
      specs.push(lib.name);
    }
  }
  for (const lib of config.keywords?.customLibraries ?? []) {
    if (lib.enabled !== false) {
      specs.push(lib.path);
    }
  }
  return [...new Set(specs)];
}

export async function discoverViaLibdoc(
  extensionUri: vscode.Uri,
  projectRoot: string,
  config: ProjectConfig
): Promise<KeywordLibrary[]> {
  const python = await getPythonCommand();
  if (!python) {
    return [];
  }

  const scriptPath = path.join(getExtensionPythonDir(extensionUri), 'taf_libdoc_scan.py');
  const libraries = librarySpecsFromConfig(config);
  const payload = JSON.stringify({ projectRoot, libraries });

  return new Promise((resolve) => {
    const proc = cp.spawn(python, [scriptPath], { cwd: projectRoot, shell: false });
    let stdout = '';
    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.on('error', () => resolve([]));
    proc.on('close', () => {
      try {
        const parsed = JSON.parse(stdout || '{}') as {
          libraries?: Array<{
            name: string;
            documentation?: string;
            keywords?: Array<{
              name: string;
              summary?: string;
              documentation?: string;
              defaultArgs?: string[];
              signature?: string;
            }>;
          }>;
        };
        const result: KeywordLibrary[] = (parsed.libraries ?? []).map((lib) => ({
          name: lib.name,
          source: 'import' as const,
          documentation: lib.documentation,
          keywords: (lib.keywords ?? []).map((kw) => ({
            library: lib.name,
            name: kw.name,
            summary: kw.summary ?? kw.documentation?.split('\n')[0] ?? '',
            documentation: kw.documentation,
            defaultArgs: kw.defaultArgs,
            signature: kw.signature,
            source: 'import' as const,
          })),
        }));
        resolve(result);
      } catch {
        resolve([]);
      }
    });
    proc.stdin.write(payload);
    proc.stdin.end();
  });
}

export function buildFlowLibrary(): KeywordLibrary {
  return {
    name: 'Flow',
    source: 'flow',
    keywords: [
      {
        library: 'BuiltIn',
        name: 'Run Keyword If',
        summary: 'If 条件块',
        defaultArgs: ['${condition}'],
        source: 'flow',
      },
      {
        library: 'BuiltIn',
        name: 'FOR',
        summary: 'For 循环块',
        defaultArgs: ['${i}', 'IN RANGE', '3'],
        source: 'flow',
      },
    ],
  };
}

export function buildBuiltinFallback(): KeywordLibrary {
  return {
    name: 'BuiltIn',
    source: 'builtin',
    keywords: [
      { library: 'BuiltIn', name: 'Log', summary: '写日志', defaultArgs: ['message'], source: 'builtin' },
      {
        library: 'BuiltIn',
        name: 'Should Be Equal',
        summary: '断言相等',
        defaultArgs: ['${actual}', '${expected}'],
        source: 'builtin',
      },
      { library: 'BuiltIn', name: 'Should Be True', summary: '断言为真', defaultArgs: ['${condition}'], source: 'builtin' },
      { library: 'BuiltIn', name: 'Fail', summary: '强制失败', defaultArgs: ['message'], source: 'builtin' },
      { library: 'BuiltIn', name: 'No Operation', summary: '空操作', defaultArgs: [], source: 'builtin' },
    ],
  };
}
