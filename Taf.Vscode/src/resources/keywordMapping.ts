import { getResourceTypeDef } from '../config/configLoader';
import type { ResourceElementKind } from './types';

export interface ResolvedKeywordMapping {
  library: string;
  keyword: string;
  argTemplate?: string[];
}

export function resolveKeywordMapping(
  typeId: string,
  elementKind: ResourceElementKind,
  context: {
    alias: string;
    channel?: string;
    message?: string;
    signal?: string;
    frame?: string;
    name?: string;
  }
): ResolvedKeywordMapping | null {
  const typeDef = getResourceTypeDef(typeId);
  const mapping = typeDef?.keywordMapping?.[elementKind];
  if (!mapping) {
    return null;
  }

  const channel = context.channel ?? typeDef?.defaultChannelVariable ?? '${CAN.Ch0}';
  const args = (mapping.argTemplate ?? []).map((template) =>
    expandArgTemplate(template, { ...context, channel })
  );

  let keyword = mapping.keyword;
  if (keyword.includes('{serviceName}') && context.name) {
    keyword = context.name.replace(/([A-Z])/g, ' $1').trim();
  }

  return {
    library: mapping.library,
    keyword,
    argTemplate: args,
  };
}

function expandArgTemplate(
  template: string,
  ctx: {
    alias: string;
    channel?: string;
    message?: string;
    signal?: string;
    frame?: string;
    name?: string;
  }
): string {
  return template
    .replace(/\$\{channel\}/g, ctx.channel ?? '${CAN.Ch0}')
    .replace(/\$\{alias\}/g, ctx.alias)
    .replace(/\$\{alias\}\.\$\{message\}/g, ctx.message ? `${ctx.alias}.${ctx.message}` : ctx.alias)
    .replace(/\$\{alias\}\.\$\{message\}\.\$\{signal\}/g,
      ctx.message && ctx.signal ? `${ctx.alias}.${ctx.message}.${ctx.signal}` : ctx.alias)
    .replace(/\$\{alias\}\.\$\{frame\}/g, ctx.frame ? `${ctx.alias}.${ctx.frame}` : ctx.alias)
    .replace(/\$\{alias\}\.\$\{frame\}\.\$\{signal\}/g,
      ctx.frame && ctx.signal ? `${ctx.alias}.${ctx.frame}.${ctx.signal}` : ctx.alias)
    .replace(/\$\{alias\}\.\$\{did\}/g, ctx.name ? `${ctx.alias}.${ctx.name}` : ctx.alias)
    .replace(/\$\{alias\}\.\$\{name\}/g, ctx.name ? `${ctx.alias}.${ctx.name}` : ctx.alias)
    .replace(/\$\{value\}/g, '${value}');
}

export function resolveInstanceKeywords(
  typeId: string,
  alias: string
): Array<{ library: string; keyword: string; defaultArgs: string[]; summary?: string }> {
  const typeDef = getResourceTypeDef(typeId);
  if (!typeDef?.instanceKeywords?.length) {
    return [];
  }
  return typeDef.instanceKeywords.map((inst) => ({
    library: inst.library ?? typeDef.keywordLibrary?.name ?? typeDef.id.toUpperCase(),
    keyword: inst.keyword,
    summary: inst.summary,
    defaultArgs: (inst.argTemplate ?? []).map((t) => t.replace(/\$\{alias\}/g, alias)),
  }));
}
