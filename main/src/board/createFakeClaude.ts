import type { Options } from '@anthropic-ai/claude-agent-sdk';

import type { createBoards } from './createBoards';

type Props = Parameters<typeof createBoards>[0];
export type Session = {
  name: string;
  options: Options;
  pushed: string[];
  isClosed: boolean;
  linger: number;
  send: (message: unknown) => void;
  read: () => void;
  hand: (value: unknown) => void;
};

export const later = (time = 15) =>
  new Promise((resolve) => setTimeout(resolve, time));

/** For tests: you hand over in place of every agent that is started. */
export const createFakeClaude = () => {
  const sessions: Session[] = [];
  const fake = {
    sessions,
    checkPlan: async () => {},
    usage: async (): Promise<unknown> => null,
  };
  const open = (options: Options) => {
    const waiting: unknown[] = [];
    let wake: (() => void) | undefined;
    const ids: string[] = [];
    const session: Session = {
      name: options.agent ?? '',
      options,
      pushed: [],
      isClosed: false,
      linger: 0,
      send: (message) => {
        waiting.push(message);
        wake?.();
      },
      read: () => {
        for (const uuid of ids.splice(0)) session.send({ type: 'user', uuid });
      },
      hand: (structured_output) => {
        session.read();
        const subtype = 'success';
        session.send({
          type: 'result',
          subtype,
          result: '',
          structured_output,
        });
      },
    };
    sessions.push(session);
    const query = {
      async *[Symbol.asyncIterator]() {
        try {
          while (!session.isClosed) {
            const next = waiting.shift();
            if (next instanceof Error) throw next;
            if (next) yield next;
            else
              await new Promise<void>((resolve) => {
                wake = resolve;
              });
          }
        } finally {
          if (session.linger) await later(session.linger);
        }
      },
      interrupt: async () =>
        session.send({ type: 'result', subtype: 'error', errors: [] }),
    };
    return {
      query,
      push: ({ id, text }: { id: string; text: string }) => {
        ids.push(id);
        session.pushed.push(text);
      },
      lastWords: () => '',
      checkPlan: () => fake.checkPlan(),
      close: () => {
        session.isClosed = true;
        wake?.();
      },
    };
  };
  return Object.assign(fake, {
    claude: { open, usage: () => fake.usage() } as unknown as Props['claude'],
  });
};
