import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { z } from 'zod';

const listSchema = z.array(z.string()).default([]).catch([]);
const settingsSchema = z.object({
  permissions: z.object({
    allow: listSchema,
    ask: listSchema,
    deny: listSchema,
  }),
});

/** A separate copy misses the settings that are not in git. */
export const readRules = async (project: string) => {
  const all = await Promise.all(
    ['settings.json', 'settings.local.json'].map(async (name) => {
      try {
        const text = await readFile(join(project, '.claude', name), 'utf8');
        return settingsSchema.parse(JSON.parse(text)).permissions;
      } catch {
        return { allow: [], ask: [], deny: [] };
      }
    })
  );
  const collect = (key: 'allow' | 'ask' | 'deny') =>
    all.flatMap((rules) => rules[key]);
  return {
    allow: collect('allow'),
    ask: collect('ask'),
    deny: collect('deny'),
  };
};
