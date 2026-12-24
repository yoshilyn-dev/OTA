import { readMay } from './allowTools';
import { readFrontmatter } from './readFrontmatter';
import { splitList } from './splitList';

import type { AgentFormSchema } from '~shared/board';
import { effortSchema } from '~shared/contract';

const READS = /\n*^Read first:\s*\n((?:- .+(?:\n|$))+)\s*$/m;

type Agent = AgentFormSchema & {
  description: string;
  tools: string[] | null;
  denied: string[];
  servers: string[];
  maxTurns: number | null;
};

export const readAgent = (source: string): Agent => {
  const fields = readFrontmatter(source);
  const tools = fields.tools === undefined ? null : splitList(fields.tools);
  const denied = splitList(fields.disallowedTools);
  const text = source.replaceAll('\r\n', '\n');
  const body = text.replace(/^\uFEFF?---\n[\s\S]*?\n---[^\n]*\n?/, '').trim();
  const [list, files = ''] = body.match(READS) ?? [];
  return {
    name: fields.name ?? '',
    description: fields.description ?? '',
    model: fields.model || 'inherit',
    effort: effortSchema.safeParse(fields.effort).data ?? null,
    may: readMay(tools?.includes('*') ? null : tools, denied),
    skills: splitList(fields.skills),
    reads: files
      .split('\n')
      .filter(Boolean)
      .map((line) => line.slice(2).trim()),
    job: list ? body.slice(0, -list.length).trim() : body,
    tools: tools?.includes('*') ? null : tools,
    denied,
    servers: splitList(fields.mcpServers).filter((name) =>
      /^[a-z][\w.-]*$/i.test(name)
    ),
    maxTurns: Number.parseInt(fields.maxTurns ?? '', 10) || null,
  };
};
