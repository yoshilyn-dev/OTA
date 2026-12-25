import { type ChildProcess, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import type { createProcesses } from '../createProcesses';
import { isInside } from '../isInside';

import { createOutput } from './createOutput';
import { findScripts } from './findScripts';

import type { JobSchema, RequestPayload } from '~shared/contract';

type Job = {
  about: JobSchema;
  output: ReturnType<typeof createOutput>;
  child: ChildProcess;
  isStopped: boolean;
  over: Promise<void>;
};

type Props = {
  checkFolder: (path: string) => Promise<void>;
  processes: Pick<ReturnType<typeof createProcesses>, 'add' | 'end'>;
};

const MOST_ENDED = 8;

/** What you run yourself, such as a project's own scripts. */
export const createJobs = ({ checkFolder, processes }: Props) => {
  const jobs = new Map<string, Job>();

  const find = (id: string) => {
    const job = jobs.get(id);
    if (!job) throw new Error('That command is no longer in the list.');
    return job;
  };

  const forgetOld = () => {
    const ended = [...jobs.values()]
      .filter(({ about }) => about.state !== 'running')
      .sort((a, b) => (a.about.endedAt ?? 0) - (b.about.endedAt ?? 0));
    for (const { about } of ended.slice(0, -MOST_ENDED)) jobs.delete(about.id);
  };

  const start = async (payload: RequestPayload<'startJob'>) => {
    const { project, folder, command } = payload;
    await checkFolder(project);
    const cwd = resolve(project, folder);
    if (!isInside(cwd, project) || !existsSync(cwd)) {
      throw new Error(`The folder ${folder} is not in this project.`);
    }
    const old = [...jobs.values()].find(
      ({ about }) =>
        about.state !== 'running' &&
        about.project === project &&
        about.folder === folder &&
        about.command === command
    );
    if (old) jobs.delete(old.about.id);
    const child = processes.add(
      spawn(command, {
        cwd,
        shell: true,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    );
    const output = createOutput();
    const id = randomUUID();
    const about: JobSchema = {
      ...{ id, project, folder, command },
      state: 'running',
      code: null,
      startedAt: Date.now(),
      endedAt: null,
    };
    let tellOver = () => {};
    const over = new Promise<void>((done) => {
      tellOver = done;
    });
    const job: Job = { about, output, child, isStopped: false, over };
    const end = (state: JobSchema['state'], code: number | null) => {
      if (job.about.state !== 'running') return;
      job.about = { ...job.about, state, code, endedAt: Date.now() };
      forgetOld();
      tellOver();
    };
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', output.add);
    }
    child.once('error', (error) => {
      output.add(error.message);
      end('failed', null);
    });
    child.once('exit', (code) => {
      if (job.isStopped) end('stopped', null);
      else end(code ? 'failed' : 'done', code);
    });
    jobs.set(id, job);
    return { id };
  };

  const stop = async (id: string) => {
    const job = find(id);
    if (job.about.state !== 'running') return;
    job.isStopped = true;
    await processes.end(job.child).catch((error) => {
      // It can have ended by itself in the meantime.
      if (job.about.state === 'running') throw error;
    });
    await job.over;
  };

  return {
    listScripts: async (project: string) => {
      await checkFolder(project);
      return findScripts(project);
    },
    list: () => [...jobs.values()].map(({ about }) => about),
    start,
    stop,
    remove: async (id: string) => {
      await stop(id);
      jobs.delete(id);
    },
    read: (id: string) => find(id).output.read(),
    findMood: (): 'background' | 'quiet' =>
      [...jobs.values()].some(({ about }) => about.state === 'running')
        ? 'background'
        : 'quiet',
  };
};
