import * as fs from 'fs';
import * as path from 'path';
import type { ProjectConfig, ResourceTypesCatalog, ResourcesManifest } from './types';
import { DEFAULT_PROJECT_CONFIG, DEFAULT_RESOURCES_MANIFEST } from './types';

const SCHEMAS_DIR = path.join(__dirname, '..', '..', 'schemas');

let catalogCache: ResourceTypesCatalog | undefined;

export function getResourceTypesCatalog(): ResourceTypesCatalog {
  if (!catalogCache) {
    const raw = fs.readFileSync(path.join(SCHEMAS_DIR, 'resource-types.catalog.json'), 'utf8');
    catalogCache = JSON.parse(raw) as ResourceTypesCatalog;
  }
  return catalogCache;
}

export function getResourceTypeDef(typeId: string) {
  return getResourceTypesCatalog().types.find((t) => t.id === typeId);
}

export function getResourceTypesByCategory(category: string) {
  return getResourceTypesCatalog().types.filter((t) => t.category === category);
}

export function parseProjectConfig(raw: string): ProjectConfig {
  const parsed = JSON.parse(raw) as ProjectConfig;
  return { ...DEFAULT_PROJECT_CONFIG, ...parsed };
}

export function parseResourcesManifest(raw: string): ResourcesManifest {
  const parsed = JSON.parse(raw) as ResourcesManifest;
  return { ...DEFAULT_RESOURCES_MANIFEST, ...parsed };
}

export function resolveProjectPath(template: string, projectRoot: string, workspaceRoot: string): string {
  return template
    .replace(/\$\{project\}/g, projectRoot)
    .replace(/\$\{workspace\}/g, workspaceRoot);
}

/** Collect all library imports for RF Settings *** Keywords section. */
export function buildLibraryImports(config: ProjectConfig): string[] {
  const lines: string[] = [];
  const kw = config.keywords;
  if (!kw) {
    return lines;
  }

  for (const lib of kw.defaultLibraries?.builtin ?? ['BuiltIn']) {
    lines.push(`Library    ${lib}`);
  }
  for (const lib of kw.standardLibraries ?? []) {
    if (lib.enabled !== false) {
      const args = lib.arguments?.length ? `    ${lib.arguments.join('    ')}` : '';
      lines.push(`Library    ${lib.name}${args}`);
    }
  }
  for (const lib of kw.customLibraries ?? []) {
    if (lib.enabled !== false) {
      const args = lib.arguments?.length ? `    ${lib.arguments.join('    ')}` : '';
      lines.push(`Library    ${lib.path}${args}`);
    }
  }
  for (const lib of kw.remoteLibraries ?? []) {
    if (lib.enabled !== false) {
      lines.push(`Library    Remote    ${lib.uri}    timeout=${lib.timeout ?? '60s'}`);
    }
  }
  return lines;
}
