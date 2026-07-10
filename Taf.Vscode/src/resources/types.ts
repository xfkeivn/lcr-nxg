/** POC resource registry — DBC / LDF / ODX / A2L alias model (DDR-2.x subset). */

export type ResourceFileType = 'dbc' | 'ldf' | 'odx' | 'a2l' | 'someip' | 'dds';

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

export interface ResourceAliasConfig {
  type: ResourceFileType;
  file?: string;
  index?: string;
  node?: string;
  variant?: string;
  channel?: string;
  description?: string;
}

export interface ResourcesManifest {
  aliases: Record<string, ResourceAliasConfig>;
}

/** Resolved alias + on-disk paths. */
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

/** Insertable leaf — maps to RF keyword + alias args. */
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
