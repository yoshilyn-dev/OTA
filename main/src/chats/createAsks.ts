import { randomUUID } from 'node:crypto';

import type {
  CanUseTool,
  PermissionResult,
} from '@anthropic-ai/claude-agent-sdk';

import { describeAsk, pickLasting } from './describeAsk';

import type { AskSchema, RequestPayload } from '~shared/contract';

type Answer = Omit<RequestPayload<'answerAsk'>, 'askId'>;
/** Claude Code sends the type of its reason too, but its own types miss it. */
type Details = Parameters<CanUseTool>[2] & { decisionReasonType?: string };
type Listener = {
  project: string;
  mayEdit: () => boolean;
  onAsk: (ask: AskSchema) => void;
  onAnswered: (askId: string) => void;
  onPlanAccepted: () => void;
  onRefused: () => void;
};

const EDITS = ['Edit', 'Write', 'NotebookEdit'];

/** Files outside the project and your "ask" rules come with one of these. */
const isPlainEdit = (tool: string, details: Details) =>
  EDITS.includes(tool) &&
  !details.blockedPath &&
  !details.decisionReason &&
  !details.decisionReasonType &&
  !details.matchedAskRule;

export const createAsks = () => {
  const waiting = new Map<string, (answer: Answer | null) => void>();

  const refuse = (
    kind: AskSchema['kind'],
    note: string | undefined,
    onRefused: () => void
  ): PermissionResult => {
    if (kind === 'plan') {
      const message = note || 'Keep planning. Do not start yet.';
      return { behavior: 'deny', message };
    }
    if (note) {
      const message = `The user said no, and asks you to do this instead: ${note}`;
      return { behavior: 'deny', message };
    }
    onRefused();
    const message = 'The user said no. Stop and wait for them.';
    return { behavior: 'deny', message, interrupt: true };
  };

  const put = (id: string) =>
    new Promise<Answer | null>((resolve) => {
      waiting.set(id, resolve);
    }).finally(() => waiting.delete(id));
  const drop = (id: string) => waiting.get(id)?.(null);

  const listen =
    (listener: Listener): CanUseTool =>
    async (tool, input, details): Promise<PermissionResult> => {
      if (listener.mayEdit() && isPlainEdit(tool, details)) {
        return { behavior: 'allow' };
      }
      const id = randomUUID();
      const ask = describeAsk(id, tool, input, details, listener.project);
      const answered = put(id);
      details.signal.addEventListener('abort', () => drop(id));
      listener.onAsk(ask);
      const answer = await answered;
      listener.onAnswered(id);

      if (!answer) return { behavior: 'deny', message: 'Stopped.' };
      const { choice, note, answers } = answer;
      if (choice === 'no') return refuse(ask.kind, note, listener.onRefused);

      if (ask.kind === 'question') {
        return { behavior: 'allow', updatedInput: { ...input, answers } };
      }
      if (ask.kind === 'plan') {
        listener.onPlanAccepted();
        return {
          behavior: 'allow',
          updatedPermissions: [
            { type: 'setMode', mode: 'auto', destination: 'session' },
          ],
        };
      }
      return {
        behavior: 'allow',
        ...(choice === 'always' && {
          updatedPermissions: pickLasting(details.suggestions),
        }),
      };
    };

  const answer = ({ askId, ...rest }: RequestPayload<'answerAsk'>) => {
    const resolve = waiting.get(askId);
    if (!resolve) throw new Error('Claude is no longer waiting for this.');
    resolve(rest);
  };

  return { listen, answer };
};
