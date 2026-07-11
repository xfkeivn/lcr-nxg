/** Unified keyword models for Keywords tree and insertion. */

export interface KeywordDef {
  library: string;
  name: string;
  summary: string;
  defaultArgs?: string[];
  documentation?: string;
  signature?: string;
  source?: 'builtin' | 'flow' | 'import' | 'domain' | 'suite';
  importId?: string;
  keywordId?: string;
}

export interface KeywordLibrary {
  name: string;
  source: KeywordDef['source'];
  keywords: KeywordDef[];
  documentation?: string;
  collapsible?: boolean;
}

export interface LspKeyword {
  name: string;
  id?: string;
  signature?: string;
  documentation?: string;
}

export interface LspDocumentImport {
  name: string;
  alias?: string;
  id?: string;
  type?: string;
  documentation?: string;
  keywords?: LspKeyword[];
}
