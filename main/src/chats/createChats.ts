import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

import type { HookCallback, SDKMessage } from '@anthropic-ai/claude-agent-sdk';

import { findAgentEffort } from '../agents/findAgentEffort';
import { CLAUDE_FOLDER } from '../claude/claudeFolder';
import type { createClaude, Link } from '../claude/createClaude';

import type { createAsks } from './createAsks';
import type { createHistory } from './createHistory';
import { describeMissed } from './describeMissed';
import { readMessage } from './readMessage';
import { readMessages } from './readMessages';
import { readMissed } from './readMissed';

import { applyEvent } from '~shared/applyEvent';
import {
  type ChatState,
  effortSchema,
  type HowSchema,
  type OfficeEvent,
  type OpenChatSchema,
  type RequestPayload,
  type RequestResult,
} from '~shared/contract';

type EventBody = OfficeEvent extends infer E
  ? E extends OfficeEvent
    ? Omit<E, 'seq' | 'chatId'>
    : never
  : never;

type Chat = {
  state: ChatState;
  /** Claude Code's own id. It changes when you use `/clear`. */
  sessionId: string;
  saved: boolean;
  agent?: string;
  how?: HowSchema;
  link?: Promise<Link>;
  over?: Promise<void>;
  resting: boolean;
  searched: number;
  missed: Set<string>;
  missedUntil: string;
  sending: number;
  sent: Promise<unknown>;
  stopping: boolean;
  jobs: string[];
  retryNote?: string;
  rest?: NodeJS.Timeout;
};

type Props = {
  claude: ReturnType<typeof createClaude>;
  history: ReturnType<typeof createHistory>;
  asks: ReturnType<typeof createAsks>;
  checkFolder: (path: string) => Promise<void>;
  emit: (event: OfficeEvent) => void;
};

type Message = Omit<RequestPayload<'sendMessage'>, 'chatId'>;

/** Claude Code uses a few hundred MB per open chat, so quiet ones close. */
const REST_AFTER = 10 * 60_000;
const LONGEST_TITLE = 70;
/** Claude Code runs these itself, so Claude would not read what is with it. */
const COMMAND = /^\/[\w:-]+(\s|$)/;

const toMode = (plan: boolean) => (plan ? 'plan' : 'auto');

const createChat = (state: ChatState, searched = 0): Chat => ({
  state,
  sessionId: state.id,
  saved: true,
  resting: false,
  searched,
  missed: new Set(),
  missedUntil: '',
  sending: 0,
  sent: Promise.resolve(),
  stopping: false,
  jobs: [],
});

const isWorking = ({ state, jobs }: Chat) => state.busy || jobs.length > 0;

const makeTitle = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim() || 'New chat';
  if (line.length <= LONGEST_TITLE) return line;
  return `${line.slice(0, LONGEST_TITLE).trim()}…`;
};

export const createChats = (props: Props) => {
  const { claude, history, asks, checkFolder, emit } = props;
  const chats = new Map<string, Chat>();
  const loads = new Map<string, Promise<Chat>>();
  let seq = 0;
  let closing = false;

  const tell = (chat: Chat, body: EventBody) => {
    seq += 1;
    const event = { ...body, seq, chatId: chat.state.id } as OfficeEvent;
    chat.state = applyEvent(chat.state, event);
    emit(event);
  };

  const close = (chat: Chat, link: Link) => {
    if (chat.resting) return;
    chat.resting = true;
    link.close();
  };

  const moveTo = (chat: Chat, sessionId: string) => {
    if (chat.sessionId === sessionId) return;
    chat.sessionId = sessionId;
    chat.searched = 0;
    chat.missed.clear();
  };

  const refreshTitle = async (chat: Chat) => {
    const { project, title } = chat.state;
    const better = await history.findTitle(chat.sessionId, project);
    if (better && better !== title) {
      tell(chat, { kind: 'title', data: { title: better } });
    }
  };

  const catchUp = async (chat: Chat) => {
    const { sessionId, searched, state } = chat;
    const { messages, last, end } = await history.readNew(sessionId, searched);
    if (chat.sessionId !== sessionId || chat.searched !== searched) return;
    chat.searched = end;
    if (last) chat.missedUntil = last;
    const known = new Map(chat.state.items.map((item) => [item.id, item]));
    const items = readMessages(messages, state.project, known);
    if (!items.length) return;
    for (const { id } of items) if (!known.has(id)) chat.missed.add(id);
    tell(chat, { kind: 'elsewhere', data: { items } });
    refreshTitle(chat).catch(() => undefined);
  };

  const load = async (chatId: string): Promise<Chat> => {
    const known = chats.get(chatId);
    if (!known) {
      const end = await history.findEnd(chatId);
      return createChat(await history.read(chatId), end);
    }
    await catchUp(known);
    return known;
  };

  const find = async (chatId: string): Promise<Chat> => {
    const known = chats.get(chatId);
    if (known) return known;
    // Two messages at once wait for the same one, so they stay in order.
    const loading = loads.get(chatId) ?? load(chatId);
    loads.set(chatId, loading);
    try {
      const chat = await loading;
      chats.set(chatId, chat);
      return chat;
    } finally {
      loads.delete(chatId);
    }
  };

  const restLater = (chat: Chat, link: Link) => {
    clearTimeout(chat.rest);
    chat.rest = setTimeout(() => {
      if (!isWorking(chat) && !chat.sending) close(chat, link);
    }, REST_AFTER);
  };

  const settleRetry = (chat: Chat) => {
    if (!chat.retryNote) return;
    const text = 'Claude did not answer at first, so it was asked again.';
    const data = { id: chat.retryNote, kind: 'note', text } as const;
    chat.retryNote = undefined;
    tell(chat, { kind: 'item', data });
  };

  const handle = (chat: Chat, link: Link, message: SDKMessage) => {
    if (['stream_event', 'assistant', 'result'].includes(message.type)) {
      settleRetry(chat);
    }
    if ('session_id' in message && message.session_id) {
      moveTo(chat, message.session_id);
    }
    const inHelper =
      'parent_tool_use_id' in message && message.parent_tool_use_id;

    if (message.type === 'system' && message.subtype === 'init') {
      chat.saved = true;
      if (!chat.state.busy) tell(chat, { kind: 'started' });
      const effort = chat.state.running?.effort ?? null;
      tell(chat, { kind: 'running', data: { model: message.model, effort } });
    } else if (
      message.type === 'system' &&
      message.subtype === 'background_tasks_changed'
    ) {
      chat.jobs = message.tasks.flatMap(({ ambient, task_id }) =>
        ambient ? [] : [task_id]
      );
      if (!chat.jobs.length) restLater(chat, link);
    } else if (message.type === 'system' && message.subtype === 'api_retry') {
      const wait = Math.ceil(message.retry_delay_ms / 1000);
      const text = `Claude did not answer. Trying again in ${wait} s.`;
      chat.retryNote ??= message.uuid;
      const data = { id: chat.retryNote, kind: 'note', text } as const;
      tell(chat, { kind: 'item', data });
    } else if (
      message.type === 'system' &&
      message.subtype === 'local_command_output'
    ) {
      const { uuid: id, content: text } = message;
      tell(chat, { kind: 'item', data: { id, kind: 'note', text } });
    } else if (
      message.type === 'system' &&
      message.subtype === 'status' &&
      message.permissionMode
    ) {
      const plan = message.permissionMode === 'plan';
      if (plan !== chat.state.plan)
        tell(chat, { kind: 'plan', data: { plan } });
    } else if (message.type === 'conversation_reset') {
      const text =
        'Claude starts fresh here, and no longer sees what is above.';
      tell(chat, {
        kind: 'item',
        data: { id: message.uuid, kind: 'note', text },
      });
      moveTo(chat, message.new_conversation_id);
    } else if (message.type === 'stream_event') {
      const { event } = message;
      if (
        !inHelper &&
        event.type === 'content_block_delta' &&
        event.delta.type === 'text_delta'
      ) {
        tell(chat, { kind: 'text', data: { text: event.delta.text } });
      }
    } else if (message.type === 'result') {
      const failed = message.subtype !== 'success' && !chat.stopping;
      const problem = failed
        ? message.errors.join('\n') || 'Claude ran into a problem.'
        : undefined;
      tell(chat, { kind: 'ended', data: { stopped: chat.stopping, problem } });
      chat.stopping = false;
      restLater(chat, link);
      refreshTitle(chat).catch(() => undefined);
    } else {
      const items = readMessage(message, chat.state.project, (id) =>
        chat.state.items.findLast((item) => item.id === id)
      );
      for (const data of items) tell(chat, { kind: 'item', data });
    }
  };

  const follow = async (chat: Chat, link: Link) => {
    let problem: string | undefined;
    try {
      for await (const message of link.query) handle(chat, link, message);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      problem = [text, link.lastWords()].filter(Boolean).join('\n');
    }
    const wasClosed = chat.resting;
    chat.link = undefined;
    chat.resting = false;
    chat.stopping = false;
    chat.jobs = [];
    chat.retryNote = undefined;
    clearTimeout(chat.rest);
    if (closing) return;
    const data =
      chat.state.busy && !wasClosed
        ? { problem: problem ?? 'Claude closed. Send a message to go on.' }
        : {};
    tell(chat, { kind: 'closed', data });
  };

  const findMissed = async (chat: Chat) => {
    const { sessionId, state } = chat;
    const untold = await history.readUntold(sessionId, state.project);
    const known = new Set(chat.state.items.map(({ id }) => id));
    const items = untold.items.filter(({ id }) => !known.has(id));
    if (items.length) tell(chat, { kind: 'elsewhere', data: { items } });
    chat.missed = new Set(untold.items.map(({ id }) => id));
    if (untold.last) chat.missedUntil = untold.last;
  };

  const connect = async (chat: Chat, plan: boolean): Promise<Link> => {
    const { agent, how, sessionId, state } = chat;
    await checkFolder(state.project);
    if (chat.saved) await findMissed(chat);
    // Only hooks are told the effort a turn really runs with.
    const reportEffort: HookCallback = async ({ effort: used, agent_id }) => {
      const effort = effortSchema.safeParse(used?.level).data;
      const { running } = chat.state;
      if (running && effort && !agent_id && running.effort !== effort) {
        tell(chat, { kind: 'running', data: { ...running, effort } });
      }
      return {};
    };
    const hooks = [{ hooks: [reportEffort] }];
    const own =
      agent &&
      (await findAgentEffort(agent, [
        join(state.project, '.claude'),
        CLAUDE_FOLDER,
      ]));
    if (closing) throw new Error('The app is closing.');
    const link = claude.open({
      cwd: state.project,
      ...(chat.saved ? { resume: sessionId } : { sessionId }),
      ...(agent ? { agent } : { model: how?.model }),
      effort: own || how?.effort,
      permissionMode: toMode(plan),
      hooks: { PreToolUse: hooks, Stop: hooks },
      canUseTool: asks.listen({
        project: state.project,
        mayEdit: () => !chat.state.plan,
        onAsk: (data) => tell(chat, { kind: 'ask', data }),
        onAnswered: (askId) =>
          tell(chat, { kind: 'answered', data: { askId } }),
        onPlanAccepted: () =>
          tell(chat, { kind: 'plan', data: { plan: false } }),
        // A helper can ask while there is no turn to stop.
        onRefused: () => {
          chat.stopping = chat.state.busy;
        },
      }),
    });
    try {
      await link.checkPlan();
    } catch (error) {
      link.close();
      throw error;
    }
    chat.over = follow(chat, link);
    return link;
  };

  const setHow = async (chat: Chat, how: HowSchema) => {
    const link = await chat.link;
    const { model, effort } = how;
    if (!link || (chat.how?.model === model && chat.how.effort === effort)) {
      return;
    }
    await link.query.setModel(model);
    await link.query.applyFlagSettings({ effortLevel: effort });
    chat.how = how;
    const { running } = chat.state;
    if (!running) return;
    tell(chat, { kind: 'running', data: { ...running, effort: null } });
  };

  const setPlan = async (chat: Chat, plan: boolean) => {
    const link = await chat.link;
    if (chat.state.plan === plan) return;
    await link?.query.setPermissionMode(toMode(plan));
    tell(chat, { kind: 'plan', data: { plan } });
  };

  const reach = async (chat: Chat, how: HowSchema, plan: boolean) => {
    await chat.link;
    if (chat.resting) await chat.over;
    await setHow(chat, how);
    await setPlan(chat, plan);
    if (!chat.link) {
      chat.how = how;
      chat.link = connect(chat, plan);
    }
    const opening = chat.link;
    try {
      const link = await opening;
      if (chat.link === opening && !chat.resting) return link;
    } catch (error) {
      if (chat.link === opening) chat.link = undefined;
      throw error;
    }
    throw new Error('Claude closed before your message got there. Try again.');
  };

  const reachInformed = async (chat: Chat, how: HowSchema, plan: boolean) => {
    await catchUp(chat);
    const link = await chat.link;
    if (link && chat.missed.size && !isWorking(chat)) {
      const { sessionId, state } = chat;
      const untold = await history.readUntold(sessionId, state.project);
      // A new Claude would know all of it, and in full.
      if (!untold.items.length) close(chat, link);
    }
    return reach(chat, how, plan);
  };

  const deliver = async (chat: Chat, message: Message) => {
    const { text, images, plan, model, effort } = message;
    const link = await reachInformed(chat, { model, effort }, plan);
    if (closing) throw new Error('The app is closing.');
    clearTimeout(chat.rest);
    const id = randomUUID();
    const untold = chat.state.items.filter((item) => chat.missed.has(item.id));
    const missed = COMMAND.test(text)
      ? ''
      : describeMissed(untold, chat.missedUntil);
    if (missed) chat.missed.clear();
    const you = { id, kind: 'you', text, images: images.length } as const;
    for (const data of [...readMissed(id, missed), you]) {
      tell(chat, { kind: 'item', data });
    }
    tell(chat, { kind: 'started' });
    link.push({ id, text, images, missed });
  };

  const say = async (chat: Chat, message: Message) => {
    if (!message.text.trim() && !message.images.length)
      throw new Error('Write something first.');
    chat.sending += 1;
    const sent = chat.sent.then(() => deliver(chat, message));
    chat.sent = sent.catch(() => undefined);
    try {
      await sent;
    } catch (error) {
      const open = await chat.link?.catch(() => undefined);
      // Its time to rest can have passed while the message was on its way.
      if (open) restLater(chat, open);
      throw error;
    } finally {
      chat.sending -= 1;
    }
  };

  const start = async ({
    project,
    agent,
    ...message
  }: RequestPayload<'startChat'>) => {
    const id = randomUUID();
    const chat: Chat = {
      ...createChat({
        id,
        project,
        title: makeTitle(message.text),
        items: [],
        live: '',
        busy: false,
        asks: [],
        running: null,
        plan: message.plan,
      }),
      agent,
      saved: false,
    };
    chats.set(id, chat);
    try {
      await say(chat, message);
    } catch (error) {
      chats.delete(id);
      throw error;
    }
    return { chatId: id };
  };

  const stop = async (chatId: string) => {
    const chat = chats.get(chatId);
    const link = await chat?.link;
    if (!chat || !link || !chat.state.busy) return;
    chat.stopping = true;
    try {
      await link.query.interrupt();
    } catch (error) {
      chat.stopping = false;
      throw error;
    }
  };

  const read = async (chatId: string): Promise<RequestResult['readChat']> => {
    const { state } = await load(chatId);
    return { chat: state, seq };
  };

  const listOpen = (): OpenChatSchema[] =>
    [...chats.values()]
      .filter(({ link }) => link)
      .map(({ state }) => ({
        id: state.id,
        title: state.title,
        project: state.project,
        busy: state.busy,
        asking: state.asks.length > 0,
      }));

  /** After `/clear`, one open chat is saved as two. The list shows it once. */
  const isSameChat = (id: string) =>
    [...chats.values()].some(
      ({ state, sessionId }) => sessionId === id && state.id !== id
    );

  const findMood = (): 'asking' | 'working' | 'background' | 'quiet' => {
    const all = [...chats.values()];
    if (all.some(({ state }) => state.asks.length)) return 'asking';
    if (all.some(({ state, sending }) => state.busy || sending)) {
      return 'working';
    }
    return all.some(({ jobs }) => jobs.length) ? 'background' : 'quiet';
  };

  const closeAll = () => {
    closing = true;
    for (const chat of chats.values()) {
      clearTimeout(chat.rest);
      // Told that the app is gone, Claude would work on without it for a while.
      if (isWorking(chat)) continue;
      chat.link?.then((link) => link.close()).catch(() => undefined);
    }
  };

  return {
    start,
    send: async ({ chatId, ...message }: RequestPayload<'sendMessage'>) =>
      say(await find(chatId), message),
    setHow: async (chatId: string, how: HowSchema) => {
      const chat = chats.get(chatId);
      if (chat) await setHow(chat, how);
    },
    setPlan: async (chatId: string, plan: boolean) => {
      const chat = chats.get(chatId);
      if (chat) await setPlan(chat, plan);
    },
    stop,
    read,
    listOpen,
    findMood,
    isSameChat,
    closeAll,
  };
};
