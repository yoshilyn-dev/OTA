import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { z } from 'zod';

const FILE = join(process.env.CLAUDE_CONFIG_DIR ?? homedir(), '.claude.json');

const configSchema = z.object({
  projects: z.record(
    z.string(),
    z.object({ hasTrustDialogAccepted: z.boolean().optional() })
  ),
});

export const readTrusted = async (): Promise<string[]> => {
  try {
    const { projects } = configSchema.parse(
      JSON.parse(await readFile(FILE, 'utf8'))
    );
    return Object.entries(projects).flatMap(([path, project]) =>
      project.hasTrustDialogAccepted ? [path] : []
    );
  } catch {
    return [];
  }
};
