import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';

import {
  type Options,
  type Query,
  query,
  resolveSettings,
} from '@anthropic-ai/claude-agent-sdk';

import { cleanEnv } from './cleanEnv';
import { createInput } from './createInput';
import { createProgram } from './createProgram';

import {
  type CommandSchema,
  effortSchema,
  type HowSchema,
  type ModelSchema,
} from '~shared/contract';

const PROGRAM = '@anthropic-ai/claude-agent-sdk-win32-x64/claude.exe';
const SIGN_IN_PATIENCE = 5 * 60_000;

type Track = <T extends ChildProcess>(child: T) => T;
export type Link = ReturnType<ReturnType<typeof createClaude>['open']>;

const readPlan = async (q: Query) => {
  const { subscriptionType, apiProvider } = await q.accountInfo();
  const ownPlan = !apiProvider || apiProvider === 'firstParty';
  return ownPlan && subscriptionType ? subscriptionType : null;
};

export const createClaude = (track: Track) => {
  const env = cleanEnv(process.env);
  const base: Options = {
    env,
    systemPrompt: { type: 'preset', preset: 'claude_code' },
    includePartialMessages: true,
    // On the command line, other programs could read them.
    settingsDelivery: 'initialize',
  };

  const open = (options: Options) => {
    const input = createInput();
    const program = createProgram(track);
    const running = query({
      prompt: input.messages,
      options: { ...base, ...options, spawnClaudeCodeProcess: program.start },
    });
    return {
      query: running,
      push: input.push,
      lastWords: program.lastWords,
      /** API keys are never used, so without a plan nothing may start. */
      checkPlan: async () => {
        if (await readPlan(running)) return;
        throw new Error('Sign in with your Claude plan first.');
      },
      close: () => {
        input.close();
        running.close();
      },
    };
  };

  const ask = async <T>(
    question: (q: Query) => Promise<T>,
    cwd = homedir()
  ): Promise<T> => {
    const link = open({ cwd });
    try {
      return await question(link.query);
    } finally {
      link.close();
    }
  };

  const account = async () => ({ plan: await ask(readPlan) });

  let signingIn: ChildProcess | undefined;
  const signIn = async () => {
    signingIn?.kill();
    const file = createRequire(import.meta.url).resolve(PROGRAM);
    const child = track(
      spawn(file, ['auth', 'login', '--claudeai'], {
        env,
        stdio: 'ignore',
        windowsHide: true,
        timeout: SIGN_IN_PATIENCE,
      })
    );
    signingIn = child;
    await once(child, 'exit');
    return account();
  };

  const models = async (): Promise<{
    models: ModelSchema[];
    start: HowSchema;
  }> => {
    const [all, settings] = await Promise.all([
      ask((q) => q.supportedModels()),
      resolveSettings({ cwd: homedir() }).catch(() => null),
    ]);
    const list = all
      .filter(({ value }) => /^[a-z]+$/.test(value) && value !== 'default')
      .map((model) => ({
        id: model.value,
        name: model.displayName,
        about: model.description,
        efforts: model.supportedEffortLevels ?? [],
      }));
    const usual = settings?.effective.model ?? '';
    const start = list.find(({ id }) => usual.includes(id))?.id ?? 'sonnet';
    const effort = effortSchema.safeParse(settings?.effective.effortLevel);
    return {
      models: list,
      start: { model: start, effort: effort.data ?? 'medium' },
    };
  };

  const usage = (): Promise<unknown> =>
    ask((q) =>
      q.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({
        skipBehaviors: true,
      })
    );

  const commands = async (cwd: string): Promise<CommandSchema[]> => {
    const all = await ask((q) => q.supportedCommands(), cwd);
    return all.map(({ name, description, argumentHint }) => ({
      name,
      about: description,
      hint: argumentHint,
    }));
  };

  return { open, account, signIn, models, usage, commands };
};
