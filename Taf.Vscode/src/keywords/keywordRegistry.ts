import * as vscode from 'vscode';
import { getResourceTypesCatalog } from '../config/configLoader';
import { loadProjectConfig, getProjectRoot, resolveProjectPaths } from '../config/projectLoader';
import { writeDiscoveryRobot } from './discoveryRobot';
import { discoverViaLibdoc, buildFlowLibrary, buildBuiltinFallback } from './libdocDiscovery';
import {
  getRobotcodeLanguageClient,
  lspGetDocumentImports,
  lspGetDocumentKeywords,
  lspGetDocumentationUrl,
  stopRobotcodeLanguageClient,
} from './robotcodeLspClient';
import type { KeywordDef, KeywordLibrary } from './types';

export class KeywordRegistry {
  private libraries: KeywordLibrary[] = [];
  private discoveryUri: vscode.Uri | undefined;
  private lspClient: import('vscode-languageclient/node').LanguageClient | undefined;
  private readonly _onDidChange = new vscode.EventEmitter<void>();
  readonly onDidChange = this._onDidChange.event;

  constructor(private readonly extensionUri: vscode.Uri) {}

  getLibraries(): KeywordLibrary[] {
    return this.libraries;
  }

  findKeyword(library: string, name: string): KeywordDef | undefined {
    for (const lib of this.libraries) {
      const kw = lib.keywords.find((k) => k.library === library && k.name === name);
      if (kw) {
        return kw;
      }
      const byName = lib.keywords.find((k) => k.name === name && (lib.name === library || k.library === library));
      if (byName) {
        return byName;
      }
    }
    return undefined;
  }

  async refresh(folder?: vscode.WorkspaceFolder): Promise<void> {
    const wsFolder = folder ?? vscode.workspace.workspaceFolders?.[0];
    const projectRoot = getProjectRoot(wsFolder);
    const config = resolveProjectPaths(await loadProjectConfig(wsFolder), projectRoot);

    const discoveryPath = writeDiscoveryRobot(projectRoot, config);
    this.discoveryUri = vscode.Uri.file(discoveryPath);

    const merged: KeywordLibrary[] = [buildFlowLibrary()];

    let lspLoaded = false;
    if (wsFolder) {
      this.lspClient = await getRobotcodeLanguageClient(wsFolder, discoveryPath);
      if (this.lspClient && this.discoveryUri) {
        const imports = await lspGetDocumentImports(this.lspClient, this.discoveryUri);
        const suiteKeywords = await lspGetDocumentKeywords(this.lspClient, this.discoveryUri);

        if (imports.length) {
          lspLoaded = true;
          for (const imp of imports) {
            merged.push({
              name: imp.alias ?? imp.name,
              source: 'import',
              documentation: imp.documentation,
              keywords: (imp.keywords ?? []).map((kw) => ({
                library: imp.name,
                name: kw.name,
                summary: kw.documentation?.split('\n')[0] ?? kw.signature ?? '',
                documentation: kw.documentation,
                signature: kw.signature,
                source: 'import' as const,
                importId: imp.id,
                keywordId: kw.id,
              })),
            });
          }
        }

        if (suiteKeywords.length) {
          merged.push({
            name: 'Suite Keywords',
            source: 'suite',
            keywords: suiteKeywords.map((kw) => ({
              library: 'Suite',
              name: kw.name,
              summary: kw.documentation?.split('\n')[0] ?? '',
              documentation: kw.documentation,
              source: 'suite' as const,
              keywordId: kw.id,
            })),
          });
        }
      }
    }

    if (!lspLoaded) {
      const libdocLibs = await discoverViaLibdoc(this.extensionUri, projectRoot, config);
      if (libdocLibs.length) {
        merged.push(...libdocLibs);
      } else {
        merged.unshift(buildBuiltinFallback());
      }
    }

    merged.push(...buildDomainLibraries());
    this.libraries = dedupeLibraries(merged);
    this._onDidChange.fire();
  }

  async showDocumentation(keyword: KeywordDef): Promise<void> {
    if (this.lspClient && this.discoveryUri && keyword.importId !== undefined) {
      const url = await lspGetDocumentationUrl(
        this.lspClient,
        this.discoveryUri,
        keyword.importId,
        keyword.keywordId
      );
      if (url) {
        await vscode.commands.executeCommand('vscode.open', vscode.Uri.parse(url));
        return;
      }
    }
    const doc = keyword.documentation ?? keyword.summary;
    if (doc) {
      void vscode.window.showInformationMessage(doc, { modal: true });
    }
  }

  dispose(): void {
    this._onDidChange.dispose();
    void stopRobotcodeLanguageClient();
  }
}

function buildDomainLibraries(): KeywordLibrary[] {
  const catalog = getResourceTypesCatalog();
  const domainMap = new Map<string, KeywordDef[]>();

  for (const typeDef of catalog.types) {
    const libName = typeDef.keywordLibrary?.name ?? inferDomainLibrary(typeDef.id);
    if (!typeDef.keywordMapping && !typeDef.instanceKeywords?.length) {
      continue;
    }
    const keywords = domainMap.get(libName) ?? [];

    if (typeDef.keywordMapping) {
      for (const [, mapping] of Object.entries(typeDef.keywordMapping)) {
        if (!keywords.some((k) => k.name === mapping.keyword)) {
          keywords.push({
            library: mapping.library,
            name: mapping.keyword,
            summary: `${typeDef.label} · ${mapping.keyword}`,
            defaultArgs: mapping.argTemplate,
            source: 'domain',
          });
        }
      }
    }

    if (typeDef.instanceKeywords) {
      for (const inst of typeDef.instanceKeywords) {
        if (!keywords.some((k) => k.name === inst.keyword)) {
          keywords.push({
            library: inst.library ?? libName,
            name: inst.keyword,
            summary: inst.summary ?? `${typeDef.label} instance action`,
            defaultArgs: inst.argTemplate,
            source: 'domain',
          });
        }
      }
    }

    domainMap.set(libName, keywords);
  }

  return [...domainMap.entries()].map(([name, keywords]) => ({
    name,
    source: 'domain' as const,
    keywords,
  }));
}

function inferDomainLibrary(typeId: string): string {
  const map: Record<string, string> = {
    dbc: 'CAN',
    ldf: 'LIN',
    odx: 'UDS',
    a2l: 'XCP',
    can_channel: 'CAN',
    analog_io: 'VDI',
    digital_io: 'VDI',
    power_supply: 'VDI',
    pwm: 'VDI',
  };
  return map[typeId] ?? typeId.toUpperCase();
}

function dedupeLibraries(libs: KeywordLibrary[]): KeywordLibrary[] {
  const byName = new Map<string, KeywordLibrary>();
  for (const lib of libs) {
    const existing = byName.get(lib.name);
    if (!existing) {
      byName.set(lib.name, { ...lib, keywords: [...lib.keywords] });
      continue;
    }
    for (const kw of lib.keywords) {
      if (!existing.keywords.some((k) => k.name === kw.name && k.library === kw.library)) {
        existing.keywords.push(kw);
      }
    }
  }
  return [...byName.values()];
}

let registryInstance: KeywordRegistry | undefined;

export function getKeywordRegistry(context: vscode.ExtensionContext): KeywordRegistry {
  if (!registryInstance) {
    registryInstance = new KeywordRegistry(context.extensionUri);
  }
  return registryInstance;
}
