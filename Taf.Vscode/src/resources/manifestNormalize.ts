import * as path from 'path';
import type { HardwareKind, VirtualHardwareDevice } from '../hardware/types';
import { getResourceTypeDef } from '../config/configLoader';
import type {
  ResourceAliasConfig,
  ResourceCategory,
  ResourceEntry,
  UnifiedResourcesManifest,
} from './types';
import { EMPTY_MANIFEST, pickString } from './types';

interface LegacyAliasConfig extends ResourceAliasConfig {
  description?: string;
}

interface RawResourcesManifest {
  schemaVersion?: string;
  catalogVersion?: string;
  aliases?: Record<string, LegacyAliasConfig>;
  entries?: Record<string, ResourceEntry>;
}

interface HardwareManifestRaw {
  version?: string;
  devices?: VirtualHardwareDevice[];
}

const HW_KIND_TO_TYPE: Record<HardwareKind, string> = {
  can: 'can_channel',
  lin: 'lin_channel',
  power: 'power_supply',
  analog: 'analog_io',
  digital: 'digital_io',
  pwm: 'pwm',
};

function categoryForType(type: string): ResourceCategory {
  return (getResourceTypeDef(type)?.category as ResourceCategory) ?? 'network';
}

function aliasConfigToEntry(name: string, config: LegacyAliasConfig): ResourceEntry {
  const properties: Record<string, string | number | boolean> = {};
  if (config.channel) {
    properties.channel = config.channel;
  }
  if (config.node) {
    properties.node = config.node;
  }
  if (config.variant) {
    properties.variant = config.variant;
  }
  return {
    type: config.type,
    category: categoryForType(config.type),
    alias: name,
    description: config.description,
    file: config.file,
    index: config.index,
    properties: Object.keys(properties).length ? properties : undefined,
  };
}

function hardwareDeviceToEntry(device: VirtualHardwareDevice): ResourceEntry {
  const type = HW_KIND_TO_TYPE[device.kind] ?? device.kind;
  const properties: Record<string, string | number | boolean> = {};
  for (const [key, val] of Object.entries(device.properties ?? {})) {
    const num = Number(val);
    properties[key] = Number.isFinite(num) && val.trim() !== '' && !/[a-zA-Z]/.test(val) ? num : val;
  }
  if (device.kind === 'can' && properties.fd === 'false') {
    properties.fd = false;
  }
  if (device.kind === 'can' && properties.fd === 'true') {
    properties.fd = true;
  }
  if (device.kind === 'lin' && properties.master === 'true') {
    properties.master = true;
  }
  if (device.kind === 'lin' && properties.master === 'false') {
    properties.master = false;
  }
  return {
    id: device.id,
    type,
    category: 'measurement',
    alias: device.name,
    description: device.description,
    properties,
    binding: { ...device.binding },
  };
}

function mergeHardwareDevices(
  manifest: UnifiedResourcesManifest,
  devices: VirtualHardwareDevice[]
): boolean {
  let changed = false;
  const existingNames = new Set(Object.keys(manifest.entries));
  for (const device of devices) {
    if (existingNames.has(device.name)) {
      continue;
    }
    manifest.entries[device.name] = hardwareDeviceToEntry(device);
    existingNames.add(device.name);
    changed = true;
  }
  return changed;
}

/** Parse legacy aliases, v1.1 entries, or empty into unified manifest. */
export function parseRawManifest(raw: RawResourcesManifest): UnifiedResourcesManifest {
  if (raw.entries && typeof raw.entries === 'object') {
    return {
      schemaVersion: raw.schemaVersion ?? '1.1',
      catalogVersion: raw.catalogVersion ?? '1.0',
      entries: { ...raw.entries },
    };
  }

  if (raw.aliases && typeof raw.aliases === 'object') {
    const entries: Record<string, ResourceEntry> = {};
    for (const [name, config] of Object.entries(raw.aliases)) {
      if (!config) {
        continue;
      }
      entries[name] = aliasConfigToEntry(name, config);
    }
    return {
      schemaVersion: '1.1',
      catalogVersion: '1.0',
      entries,
    };
  }

  return { ...EMPTY_MANIFEST };
}

export function mergeHardwareManifest(
  manifest: UnifiedResourcesManifest,
  hardwareRaw: HardwareManifestRaw
): boolean {
  if (!hardwareRaw.devices?.length) {
    return false;
  }
  return mergeHardwareDevices(manifest, hardwareRaw.devices);
}

export function serializeManifest(manifest: UnifiedResourcesManifest): string {
  return JSON.stringify(manifest, null, 2) + '\n';
}

/** Resolve workspace folder from resources/resources.json URI. */
export function workspaceFolderFromManifestUri(manifestUri: { fsPath: string }): string {
  return path.dirname(path.dirname(manifestUri.fsPath));
}

export function hardwareManifestPathFromResources(manifestUri: { fsPath: string }): string {
  return path.join(workspaceFolderFromManifestUri(manifestUri), 'hardware', 'hardware.json');
}

export function entryDisplayDescription(entry: ResourceEntry): string {
  const def = getResourceTypeDef(entry.type);
  return def?.label ?? entry.type.toUpperCase();
}

export function getEntryProperty(entry: ResourceEntry, key: string): string {
  const v = entry.properties?.[key];
  if (v === undefined || v === null) {
    return '';
  }
  return String(v);
}

export function setEntryProperty(
  entry: ResourceEntry,
  key: string,
  value: string
): ResourceEntry {
  const properties = { ...(entry.properties ?? {}) };
  if (value === '') {
    delete properties[key];
  } else {
    const def = getResourceTypeDef(entry.type)?.parameters.find((p) => p.key === key);
    if (def?.type === 'number') {
      properties[key] = Number(value);
    } else if (def?.type === 'boolean') {
      properties[key] = value === 'true';
    } else {
      properties[key] = value;
    }
  }
  return { ...entry, properties };
}

export function channelFromEntry(entry: ResourceEntry): string {
  return pickString(entry.properties, 'channel') ?? '';
}
