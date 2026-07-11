/** Unified resource model — protocol databases + measurement I/O + third-party software. */

export type ResourceCategory = 'network' | 'diagnostic' | 'measurement' | 'third_party';

export type ResourceFileType = 'dbc' | 'ldf' | 'odx' | 'a2l' | 'someip' | 'dds';

export const DATABASE_RESOURCE_TYPES = new Set<string>([
  'dbc',
  'ldf',
  'odx',
  'a2l',
  'someip',
  'dds',
]);

export type ResourceElementKind =
  | 'signal'
  | 'message'
  | 'frame'
  | 'service'
  | 'did'
  | 'dtc'
  | 'routine'
  | 'characteristic'
  | 'measurement';

export interface ResourceBinding {
  physicalDevice?: string;
  physicalChannel?: string;
  driver?: string;
  notes?: string;
  [key: string]: string | undefined;
}

export interface ResourceEntry {
  id?: string;
  type: string;
  category: ResourceCategory;
  alias?: string;
  enabled?: boolean;
  description?: string;
  file?: string;
  index?: string;
  properties?: Record<string, string | number | boolean>;
  binding?: ResourceBinding;
}

export interface UnifiedResourcesManifest {
  schemaVersion: string;
  catalogVersion?: string;
  entries: Record<string, ResourceEntry>;
}

/** Flat view for protocol/database loaders (DBC/ODX index tree). */
export interface ResourceAliasConfig {
  type: ResourceFileType;
  file?: string;
  index?: string;
  node?: string;
  variant?: string;
  channel?: string;
  description?: string;
}

export interface LoadedResourceAlias {
  alias: string;
  config: ResourceAliasConfig;
  resourcesDir: string;
  filePath: string;
  indexPath: string;
}

export interface DbcMessageIndex {
  name: string;
  id: string;
  signals: { name: string; unit?: string; comment?: string }[];
}

export interface DbcIndex {
  messages: DbcMessageIndex[];
}

export interface LdfFrameIndex {
  name: string;
  id?: string;
  signals: { name: string; unit?: string }[];
}

export interface LdfIndex {
  frames: LdfFrameIndex[];
}

export interface OdxServiceIndex {
  name: string;
  sid: string;
  summary?: string;
  defaultArgs?: string[];
}

export interface OdxDidIndex {
  name: string;
  id: string;
  length?: number;
  summary?: string;
}

export interface OdxDtcIndex {
  name: string;
  code: string;
  description?: string;
}

export interface OdxRoutineIndex {
  name: string;
  id: string;
}

export interface OdxIndex {
  services: OdxServiceIndex[];
  dids: OdxDidIndex[];
  dtcs: OdxDtcIndex[];
  routines: OdxRoutineIndex[];
}

export interface A2lVariableIndex {
  name: string;
  type?: string;
  unit?: string;
  address?: string;
}

export interface A2lIndex {
  characteristics: A2lVariableIndex[];
  measurements: A2lVariableIndex[];
}

export interface ResourceElementRef {
  alias: string;
  elementPath: string;
  fullAlias: string;
  kind: ResourceElementKind;
  library: string;
  keyword: string;
  defaultArgs: string[];
  summary?: string;
}

export function pickString(
  props: Record<string, string | number | boolean> | undefined,
  key: string
): string | undefined {
  const v = props?.[key];
  return typeof v === 'string' ? v : undefined;
}

export function entryToAliasConfig(entry: ResourceEntry): ResourceAliasConfig {
  const props = entry.properties;
  return {
    type: entry.type as ResourceFileType,
    file: entry.file,
    index: entry.index,
    description: entry.description,
    channel: pickString(props, 'channel'),
    node: pickString(props, 'node'),
    variant: pickString(props, 'variant'),
  };
}

export function hasDatabaseFile(entry: ResourceEntry): boolean {
  return Boolean(entry.file?.trim());
}

export function isDatabaseResource(entry: ResourceEntry): boolean {
  return DATABASE_RESOURCE_TYPES.has(entry.type);
}

export function bindingSummary(entry: ResourceEntry): string {
  const b = entry.binding;
  if (!b) {
    return '';
  }
  if (b.physicalDevice && b.physicalChannel) {
    return `→ ${b.physicalDevice} / ${b.physicalChannel}`;
  }
  if (b.physicalDevice) {
    return `→ ${b.physicalDevice}`;
  }
  return '';
}

export const EMPTY_MANIFEST: UnifiedResourcesManifest = {
  schemaVersion: '1.1',
  catalogVersion: '1.0',
  entries: {},
};
