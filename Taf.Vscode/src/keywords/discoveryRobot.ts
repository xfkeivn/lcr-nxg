import * as fs from 'fs';
import * as path from 'path';
import type { ProjectConfig } from '../config/types';
import { buildLibraryImports } from '../config/configLoader';
import { ensureTafCacheDir } from '../config/projectLoader';

const INDENT = '    ';

/** Generate a synthetic .robot used for keyword discovery via LSP/libdoc. */
export function writeDiscoveryRobot(projectRoot: string, config: ProjectConfig): string {
  const cacheDir = ensureTafCacheDir(projectRoot);
  const filePath = path.join(cacheDir, 'keywords-discovery.robot');

  const libraryLines = buildLibraryImports(config).map((line) => {
    const parts = line.replace(/^Library\s+/i, '').trim();
    return `${INDENT}Library${INDENT}${parts}`;
  });

  if (!libraryLines.some((l) => l.includes('BuiltIn'))) {
    libraryLines.unshift(`${INDENT}Library${INDENT}BuiltIn`);
  }

  const content = [
    '*** Settings ***',
    ...libraryLines,
    '',
    '*** Test Cases ***',
    'TAF Keyword Discovery Placeholder',
    `${INDENT}No Operation`,
    '',
  ].join('\n');

  fs.writeFileSync(filePath, content, 'utf8');
  return filePath;
}
