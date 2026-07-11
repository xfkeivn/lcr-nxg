/** Project & resource configuration types — aligned with schemas/*.json */

export type ResourceCategory = 'network' | 'diagnostic' | 'measurement' | 'third_party';

export type ParameterType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'variable'
  | 'file'
  | 'path';

export interface ResourceParameterDef {
  key: string;
  label: string;
  type: ParameterType;
  required?: boolean;
  default?: string | number | boolean;
  description?: string;
  enum?: string[];
  group?: string;
}

export interface KeywordLibraryRef {
  name: string;
  module?: string;
}

export interface InstanceKeywordDef {
  library?: string;
  keyword: string;
  summary?: string;
  argTemplate?: string[];
}

export interface ResourceTypeDef {
  id: string;
  category: ResourceCategory;
  label: string;
  description?: string;
  fileExtensions?: string[];
  indexFilePattern?: string;
  defaultChannelVariable?: string;
  elementTree?: string[];
  parameters: ResourceParameterDef[];
  namingPattern?: string;
  keywordLibrary?: KeywordLibraryRef;
  keywordMapping?: Record<
    string,
    { library: string; keyword: string; argTemplate?: string[] }
  >;
  instanceKeywords?: InstanceKeywordDef[];
}

export interface ResourceCategoryDef {
  id: ResourceCategory;
  label: string;
  description?: string;
}

export interface ResourceTypesCatalog {
  schemaVersion: string;
  description?: string;
  categories: ResourceCategoryDef[];
  types: ResourceTypeDef[];
  parameterGroups?: Record<string, { label: string; order: number }>;
}

export interface PythonConfig {
  executable?: string;
  useBundled?: boolean;
  venv?: string;
  extraPaths?: string[];
}

export interface RobotFrameworkConfig {
  version?: string;
  autoReloadKeywords?: boolean;
}

export interface DefaultLibrariesConfig {
  builtin?: string[];
  flowControl?: Array<'IF' | 'FOR' | 'WHILE' | 'TRY' | 'GROUP'>;
}

export interface StandardLibraryImport {
  name: string;
  enabled?: boolean;
  arguments?: string[];
}

export interface RemoteLibraryImport {
  uri: string;
  enabled?: boolean;
  timeout?: string;
  retryCount?: number;
  retryInterval?: string;
}

export interface CustomLibraryImport {
  name?: string;
  path: string;
  enabled?: boolean;
  arguments?: string[];
}

export interface KeywordsConfig {
  defaultLibraries?: DefaultLibrariesConfig;
  standardLibraries?: StandardLibraryImport[];
  remoteLibraries?: RemoteLibraryImport[];
  customLibraries?: CustomLibraryImport[];
  searchPaths?: string[];
}

export interface ProjectConfig {
  schemaVersion: string;
  name: string;
  description?: string;
  createdAt?: string;
  modifiedAt?: string;
  python?: PythonConfig;
  robotFramework?: RobotFrameworkConfig;
  keywords?: KeywordsConfig;
  variables?: Record<string, string>;
  resourcesManifest?: string;
}

export interface ResourceBinding {
  physicalDevice?: string;
  physicalChannel?: string;
  driver?: string;
  notes?: string;
  [key: string]: string | undefined;
}

export interface ResourceEntry {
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

export interface ResourcesManifest {
  schemaVersion: string;
  catalogVersion?: string;
  entries: Record<string, ResourceEntry>;
}

/** Default project config for new workspaces. */
export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  schemaVersion: '1.1',
  name: 'Untitled',
  python: { useBundled: true, executable: '${project}/python/python.exe' },
  robotFramework: { version: '7.0', autoReloadKeywords: true },
  keywords: {
    defaultLibraries: {
      builtin: ['BuiltIn'],
      flowControl: ['IF', 'FOR'],
    },
    standardLibraries: [],
    remoteLibraries: [],
    customLibraries: [],
    searchPaths: ['keywords/'],
  },
  variables: {},
  resourcesManifest: 'resources/resources.json',
};

export const DEFAULT_RESOURCES_MANIFEST: ResourcesManifest = {
  schemaVersion: '1.1',
  catalogVersion: '1.0',
  entries: {},
};
