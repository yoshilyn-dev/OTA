import { randomUUID } from 'node:crypto';

import {
  createSdkMcpServer,
  type HookCallback,
  type Options,
  tool,
} from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';

import { readAgent } from '../agents/readAgent';
import type { createAsks } from '../chats/createAsks';
import { readMessage } from '../chats/readMessage';
import type { createClaude } from '../claude/createClaude';

import { checkAction } from './checkAction';
import { createTokenCount } from './createTokenCount';
import type { Way } from './listWays';
import { type Limit, readLimit } from './readLimit';
import {
  type Job,
  type Picked,
  RESULTS,
  type Result,
  toOutputFormat,
} from './results';

import type { AgentSchema } from '~shared/board';
import type { AskSchema } from '~shared/contract';

type Outcome =
  | { kind: 'result'; result: Result | Picked }
  | { kind: 'stopped' }
  /** `limit`: it can go on, once you say so. */
  | { kind: 'failed' | 'limit'; problem: string };

type Props = {
  claude: Pick<ReturnType<typeof createClaude>, 'open'>;
  asks: Pick<ReturnType<typeof createAsks>, 'listen'>;
  agent: AgentSchema;
  job: Job;
  ways: Way[];
  place: { folder: string; root: string; copy: string; mayCommit: boolean };
  chatId: string;
  isResumed: boolean;
  prompt: string;
  note: string;
  rules: { allow: string[]; ask: string[]; deny: string[] };
  onSend: (to: string, text: string) => string;
  onMark: (place: number, passed: boolean) => string;
  onRead: (said: string[]) => void;
  onAct: (act: string) => void;
  /** The first time it uses something that could change a file. */
  onChange: () => void;
  onAsk: (ask: AskSchema) => void;
  onAnswered: (askId: string) => void;
  onLimit: (limit: Limit) => void;
  onTokens: (tokens: number) => void;
};

const SEND = 'mcp__office__send_message';
const MARK = 'mcp__office__mark_check';
const PATIENCE = 4000;
const MOST_TURNS = 60;
const CHANGES =
  /^(Edit|Write|NotebookEdit|Bash|PowerShell|Monitor|Task|Agent|mcp__)/;

const ONLY_READS =
  'You only choose here, so nothing may change. Look at the files with the Read tool.';

const describeAgent = ({ source, description }: AgentSchema, own: string[]) => {
  const agent = readAgent(source);
  const { job, reads, tools, denied, skills, servers } = agent;
  const files = reads.map((path) => `- ${path}`).join('\n');
  return {
    description,
    prompt: [job, files && `Read first:\n${files}`]
      .filter(Boolean)
      .join('\n\n'),
    ...(tools && { tools: [...tools, 'AskUserQuestion', ...own] }),
    ...(denied.length && { disallowedTools: denied }),
    ...(skills.length && { skills }),
    ...(servers.length && { mcpServers: servers }),
  };
};

export const startRun = (props: Props) => {
  const { agent, job, ways, place, chatId, isResumed, prompt, rules } = props;
  const { folder, root, copy, mayCommit } = place;
  const own = job === 'check' ? [SEND, MARK] : [SEND];
  const countTokens = createTokenCount();
  const unread = new Map<string, string[]>();
  const early: string[] = [];
  let isStarted = false;
  let isOver = false;
  let isStopped = false;
  let hasActed = false;
  let patience: NodeJS.Timeout | undefined;

  const guard: HookCallback = async (input) => {
    if (input.hook_event_name !== 'PreToolUse') return {};
    const { tool_name: name } = input;
    const isChange = CHANGES.test(name) && !own.includes(name);
    const reason =
      job === 'pick' && isChange
        ? ONLY_READS
        : checkAction(
            name,
            (input.tool_input ?? {}) as Record<string, unknown>,
            { cwd: input.cwd, root, copy, mayCommit }
          );
    if (!reason) {
      if (hasActed || !isChange) return {};
      hasActed = true;
      props.onChange();
      return {};
    }
    return {
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    };
  };

  const office = createSdkMcpServer({
    name: 'office',
    alwaysLoad: true,
    tools: [
      tool(
        'send_message',
        'Say something short to another agent on the team, or to `user`.',
        { to: z.string(), text: z.string().min(1).max(2000) },
        async ({ to, text }) => ({
          content: [{ type: 'text', text: props.onSend(to, text) }],
        })
      ),
      ...(job === 'check'
        ? [
            tool(
              'mark_check',
              'Show the user right away whether a check of the ticket passes.',
              {
                check: z
                  .number()
                  .int()
                  .describe('Its place in the list of checks, counted from 1.'),
                passed: z.boolean(),
              },
              async ({ check, passed }) => ({
                content: [{ type: 'text', text: props.onMark(check, passed) }],
              })
            ),
          ]
        : []),
    ],
  });

  const maxTurns = readAgent(agent.source).maxTurns ?? MOST_TURNS;
  const options: Options = {
    cwd: folder,
    agent: agent.name,
    agents: { [agent.name]: describeAgent(agent, own) },
    ...(agent.model !== 'inherit' && { model: agent.model }),
    ...(agent.effort && { effort: agent.effort }),
    // Inside the agent, it would only count for helpers.
    maxTurns,
    ...(isResumed ? { resume: chatId } : { sessionId: chatId }),
    permissionMode: 'auto',
    settings: { permissions: { ...rules, allow: [...rules.allow, ...own] } },
    mcpServers: { office },
    outputFormat: toOutputFormat(job, ways),
    hooks: { PreToolUse: [{ hooks: [guard] }] },
    // Tells when Claude got to a message that was sent while it worked.
    extraArgs: { 'replay-user-messages': null },
    canUseTool: props.asks.listen({
      project: folder,
      mayEdit: () => true,
      onAsk: props.onAsk,
      onAnswered: props.onAnswered,
      onPlanAccepted: () => undefined,
      onRefused: () => {
        isStopped = true;
      },
    }),
  };
  const link = props.claude.open(options);

  const push = (text: string, said: string[]) => {
    const id = randomUUID();
    unread.set(id, said);
    link.push({ id, text, images: [], missed: '' });
  };

  const follow = async (): Promise<Outcome> => {
    await link.checkPlan();
    if (isStopped) return { kind: 'stopped' };
    push([prompt, ...early].join('\n\n'), [props.note, ...early]);
    isStarted = true;
    for await (const message of link.query) {
      if (message.type === 'user' && message.uuid) {
        const said = unread.get(message.uuid);
        if (said) props.onRead(said);
        unread.delete(message.uuid);
      }
      if (message.type === 'rate_limit_event') {
        const limit = readLimit(message.rate_limit_info);
        if (limit) props.onLimit(limit);
      }
      if (message.type === 'assistant') {
        for (const item of readMessage(message, folder, () => undefined)) {
          if (item.kind !== 'step') continue;
          props.onAct(`${item.label} ${item.detail}`.trim());
        }
      }
      props.onTokens(countTokens(message));
      if (message.type !== 'result') continue;
      if (isStopped) return { kind: 'stopped' };
      if (message.subtype === 'error_max_turns') {
        const problem = `One run may take ${maxTurns} turns, and it needed more.`;
        return { kind: 'limit', problem };
      }
      if (message.subtype !== 'success') {
        const problem = message.errors.join('\n') || 'Claude had a problem.';
        return { kind: 'failed', problem };
      }
      // It goes on by itself with what it did not read yet.
      if (unread.size && !message.is_error) continue;
      const { data } = RESULTS[job].safeParse(message.structured_output);
      // Closing takes a moment, and what is said by then is for the next one.
      isOver = true;
      if (data) {
        const result = { job, value: data } as Result | Picked;
        return { kind: 'result', result };
      }
      const problem = message.result.trim() || 'It handed over nothing.';
      return { kind: 'failed', problem };
    }
    if (isStopped) return { kind: 'stopped' };
    return { kind: 'failed', problem: 'Claude closed before it was done.' };
  };

  const finish = async (): Promise<Outcome> => {
    try {
      return await follow();
    } catch (error) {
      if (isStopped) return { kind: 'stopped' };
      const text = error instanceof Error ? error.message : String(error);
      const problem = [text, link.lastWords()].filter(Boolean).join('\n');
      return { kind: 'failed', problem };
    } finally {
      isOver = true;
      clearTimeout(patience);
      link.close();
    }
  };

  return {
    finished: finish(),
    say: (text: string) => {
      if (isOver || isStopped) return false;
      if (isStarted) push(text, [text]);
      else early.push(text);
      return true;
    },
    stop: () => {
      if (isOver || isStopped) return;
      isStopped = true;
      patience = setTimeout(link.close, PATIENCE);
      link.query.interrupt().catch(() => undefined);
    },
  };
};
