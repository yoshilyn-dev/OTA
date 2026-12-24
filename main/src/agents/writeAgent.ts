import { isDeepStrictEqual } from 'node:util';

import { writeMay } from './allowTools';
import { readAgent } from './readAgent';
import { writeFrontmatter } from './writeFrontmatter';

import type { AgentFormSchema } from '~shared/board';

const toBody = ({ job, reads }: AgentFormSchema) => {
  const list = reads.map((path) => `- ${path}`).join('\n');
  return [job.trim(), list && `Read first:\n${list}`]
    .filter(Boolean)
    .join('\n\n');
};

const describe = (job: string) =>
  job
    .split('\n')
    .map((line) => line.replace(/^[#>*\s-]+/, '').trim())
    .find(Boolean)
    ?.slice(0, 200) ?? 'Has no job yet.';

export const writeAgent = (source: string, form: AgentFormSchema): string => {
  const old = readAgent(source);
  const changes: Record<string, string | null> = {};
  const set = (key: keyof AgentFormSchema, value: string | null, as = key) => {
    if (!isDeepStrictEqual(old[key], form[key])) changes[as] = value;
  };
  set('name', form.name);
  if (!old.description || old.description === describe(old.job)) {
    changes.description = describe(form.job);
  }
  set('model', form.model);
  set('effort', form.effort);
  if (!isDeepStrictEqual(old.may, form.may)) {
    changes.tools = writeMay(old.tools, form.may)?.join(', ') ?? null;
    // The list above says it all now, and this could still forbid it.
    if (old.denied.length && changes.tools === null) {
      changes.disallowedTools = null;
    }
  }
  set('skills', form.skills.join(', ') || null);
  const next = writeFrontmatter(source, changes);
  if (old.job === form.job.trim() && isDeepStrictEqual(old.reads, form.reads)) {
    return next;
  }
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const [head = ''] = next.match(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---/) ?? [];
  return `${head}${eol}${eol}${toBody(form).replaceAll('\n', eol)}${eol}`;
};
