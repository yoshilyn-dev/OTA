import { z } from 'zod';

import {
  agentFormSchema,
  agentNameSchema,
  type BoardMoodSchema,
  type BoardSchema,
  type BoardTicketSchema,
  type FileChangeSchema,
  flowSchema,
  type SetupSchema,
  type StepPageSchema,
  slugSchema,
} from './board';
import { EFFORTS } from './efforts';

export const effortSchema = z.enum(EFFORTS);
export type EffortSchema = z.infer<typeof effortSchema>;

const IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
] as const;
/** Claude accepts pictures up to 5 MB; base64 makes them a third longer. */
const MAX_IMAGE = 7_000_000;

const pathSchema = z.string().min(1).max(1000);
const chatIdSchema = z.uuid();
const imageSchema = z.object({
  type: z.enum(IMAGE_TYPES),
  data: z.string().min(1).max(MAX_IMAGE),
});
export type ImageSchema = z.infer<typeof imageSchema>;

const howSchema = z.object({
  model: z.string().min(1).max(100),
  effort: effortSchema,
});
export type HowSchema = z.infer<typeof howSchema>;

const messageSchema = howSchema.extend({
  text: z.string().max(200_000),
  images: z.array(imageSchema).max(8),
  plan: z.boolean(),
});

const projectSchema = z.object({ project: pathSchema });
const ticketPayloadSchema = projectSchema.extend({
  ticket: z.number().int().positive(),
});

export type TicketPayloadSchema = z.infer<typeof ticketPayloadSchema>;

const wishSchema = z.string().trim().min(1).max(50_000);
const choiceSchema = projectSchema.extend({
  /** Without it, the first agent picks one. A swarm takes the first that fits. */
  route: z.string().max(40).optional(),
  /** Who starts, on a route where more than one agent can. */
  agent: z.string().max(60).optional(),
  /** For every agent on it. Without them, each one uses its own. */
  model: z.string().min(1).max(100).nullish(),
  effort: effortSchema.nullish(),
});

const jobIdSchema = z.object({ id: z.uuid() });

export const requestSchemas = {
  appVersion: z.undefined(),
  restart: z.undefined(),
  account: z.undefined(),
  signIn: z.undefined(),
  models: z.undefined(),

  listProjects: z.undefined(),
  addProject: z.undefined(),
  removeProject: z.object({ path: pathSchema }),
  projectDetail: z.object({ path: pathSchema }),
  trustProject: z.object({ path: pathSchema }),

  listRepos: projectSchema,
  projectChanges: projectSchema,
  commitProject: projectSchema.extend({
    /** Seen from the project, as `projectChanges` gives them. */
    paths: z.array(pathSchema).min(1),
    message: z.string().trim().min(1).max(5000),
  }),
  pushProject: projectSchema,

  listChats: z.undefined(),
  openChats: z.undefined(),
  readChat: z.object({ chatId: chatIdSchema }),
  readReplay: z.object({ chatIds: z.array(chatIdSchema).max(500) }),
  startChat: messageSchema.extend({
    project: pathSchema,
    agent: z.string().max(100).optional(),
  }),
  sendMessage: messageSchema.extend({ chatId: chatIdSchema }),
  setChatModel: howSchema.extend({ chatId: chatIdSchema }),
  setChatPlan: z.object({ chatId: chatIdSchema, plan: z.boolean() }),
  stopChat: z.object({ chatId: chatIdSchema }),
  listCommands: z.object({ project: pathSchema }),

  answerAsk: z.object({
    askId: z.uuid(),
    choice: z.enum(['once', 'always', 'no']),
    note: z.string().max(10_000).optional(),
    answers: z.record(z.string(), z.string().max(10_000)).optional(),
  }),

  readSetup: projectSchema,
  saveFlow: projectSchema.extend({ flow: flowSchema }),
  /** Without `was` the agent is new. With it, only the given fields change. */
  saveAgent: projectSchema.extend({
    was: agentNameSchema.optional(),
    agent: agentFormSchema.partial(),
  }),
  deleteAgent: projectSchema.extend({ name: agentNameSchema }),
  startTeam: projectSchema,

  listBoards: z.undefined(),
  readBoard: projectSchema,
  listTickets: projectSchema.extend({
    step: slugSchema,
    offset: z.number().int().min(0),
    limit: z.number().int().min(1).max(50),
  }),
  readTicket: ticketPayloadSchema,
  pauseBoard: projectSchema.extend({ paused: z.boolean() }),
  continueBoard: projectSchema,
  createTicket: choiceSchema.extend({ text: wishSchema }),
  /**
   * Several copies of your words, or of a ticket nobody started. The ticket
   * brings its own route and the rest.
   */
  startSwarm: choiceSchema
    .extend({
      agents: z.number().int().min(2).max(5),
      text: wishSchema.optional(),
      ticket: ticketPayloadSchema.shape.ticket.optional(),
    })
    .refine(
      ({ text, ticket }) => (text === undefined) !== (ticket === undefined),
      {
        error: 'A swarm needs either a text or a ticket.',
      }
    ),
  messageTicket: ticketPayloadSchema.extend({ text: wishSchema }),
  passTicket: ticketPayloadSchema,
  retryTicket: ticketPayloadSchema,
  stopTicket: ticketPayloadSchema,
  ticketChanges: ticketPayloadSchema,
  mergeTicket: ticketPayloadSchema,
  discardTicket: ticketPayloadSchema,

  listScripts: projectSchema,
  listJobs: z.undefined(),
  startJob: projectSchema.extend({
    /** Seen from the project. Empty is the project itself. */
    folder: z.string().max(500),
    command: z.string().trim().min(1).max(5000),
  }),
  stopJob: jobIdSchema,
  removeJob: jobIdSchema,
  readOutput: jobIdSchema,

  usage: z.undefined(),

  notices: z.undefined(),
  setNotices: z.object({ on: z.boolean() }),

  transcribe: z.object({
    audio: z.instanceof(Float32Array),
    hints: z.array(z.string().max(60)).max(60),
  }),
};

export type RequestName = keyof typeof requestSchemas;
export type RequestPayload<N extends RequestName> = z.infer<
  (typeof requestSchemas)[N]
>;

export type ModelSchema = {
  id: string;
  name: string;
  about: string;
  efforts: EffortSchema[];
};

export type ProjectSchema = {
  path: string;
  name: string;
  branch: string | null;
  changed: number | null;
  lastUsed: number | null;
  /** False until you say so. Git and Claude settings inside can run programs. */
  trusted: boolean;
};

export type ProjectDetailSchema = ProjectSchema & {
  entries: string[];
};

export type RepoSchema = {
  /** Seen from the project. Empty is the project itself. */
  folder: string;
  changed: number;
};

export type ProjectChangesSchema = {
  files: FileChangeSchema[];
  /** Null when git is not on a branch. */
  branch: string | null;
  hasRemote: boolean;
  isRepo: boolean;
};

export type ChatSummarySchema = {
  id: string;
  title: string;
  first: string;
  project: string;
  projectName: string;
  startedAt: number | null;
  lastUsed: number;
};

export type OpenChatSchema = {
  id: string;
  title: string;
  project: string;
  busy: boolean;
  asking: boolean;
};

/** What an agent said in one saved chat. */
export type SpokenSchema = {
  chatId: string;
  /** Its file is gone, or can't be read. */
  missing: boolean;
  lines: { id: string; at: number; text: string }[];
};

export type CommandSchema = { name: string; about: string; hint: string };

export type ScriptFolderSchema = {
  folder: string;
  scripts: { name: string; does: string; command: string }[];
};

/** A command that you started yourself. */
export type JobSchema = RequestPayload<'startJob'> & {
  id: string;
  state: 'running' | 'done' | 'failed' | 'stopped';
  code: number | null;
  startedAt: number;
  endedAt: number | null;
};

type SpanSchema = {
  /** From 0 to 100. */
  used: number;
  until: number;
};

export type UsageSchema = {
  limits: { five: SpanSchema | null; week: SpanSchema | null };
  /** 30 local days, today last. The day is written as 2026-12-25. */
  days: { day: string; tokens: number; projects: Record<string, number> }[];
  /** Over the same 30 days, biggest first. */
  models: { model: string; tokens: number }[];
};

export type VersionSchema = {
  version: string;
  /** A newer build than the one that is open. */
  next: { id: string; version: string } | null;
  mood: 'asking' | 'working' | 'background' | 'quiet';
};

export type ChatItem = { id: string } & (
  | { kind: 'you'; text: string; images: number }
  | { kind: 'claude'; text: string }
  | {
      kind: 'step';
      label: string;
      detail: string;
      state: 'running' | 'done' | 'failed' | 'stopped';
      output?: string;
      change?: { before: string; after: string };
    }
  | { kind: 'note'; text: string }
);

export type QuestionSchema = {
  question: string;
  header: string;
  multiSelect: boolean;
  options: { label: string; description: string }[];
};

export type AskSchema = { id: string } & (
  | {
      kind: 'permission';
      title: string;
      detail: string;
      about: string;
      always: string | null;
    }
  | { kind: 'question'; questions: QuestionSchema[] }
  | { kind: 'plan'; plan: string }
);

/** What Claude Code says it is really running with, not what was asked for. */
export type RunningWith = { model: string; effort: EffortSchema | null };

export type ChatState = {
  id: string;
  project: string;
  title: string;
  items: ChatItem[];
  live: string;
  busy: boolean;
  asks: AskSchema[];
  running: RunningWith | null;
  plan: boolean;
};

export type OfficeEvent = { seq: number; chatId: string } & (
  | { kind: 'started' }
  | { kind: 'running'; data: RunningWith }
  | { kind: 'text'; data: { text: string } }
  | { kind: 'item'; data: ChatItem }
  | { kind: 'elsewhere'; data: { items: ChatItem[] } }
  | { kind: 'ask'; data: AskSchema }
  | { kind: 'answered'; data: { askId: string } }
  | { kind: 'title'; data: { title: string } }
  | { kind: 'plan'; data: { plan: boolean } }
  | { kind: 'ended'; data: { stopped: boolean; problem?: string } }
  | { kind: 'closed'; data: { problem?: string } }
);

export type RequestResult = {
  appVersion: VersionSchema;
  restart: null;
  account: { plan: string | null };
  signIn: { plan: string | null };
  models: { models: ModelSchema[]; start: HowSchema };
  listProjects: ProjectSchema[];
  addProject: ProjectSchema | null;
  removeProject: null;
  projectDetail: ProjectDetailSchema;
  trustProject: null;
  listRepos: RepoSchema[];
  projectChanges: ProjectChangesSchema;
  commitProject: { commit: string };
  pushProject: { branch: string };
  listChats: ChatSummarySchema[];
  openChats: OpenChatSchema[];
  /** Apply only events with a higher `seq` on top of this. */
  readChat: { chat: ChatState; seq: number };
  readReplay: { chats: SpokenSchema[] };
  startChat: { chatId: string };
  sendMessage: null;
  setChatModel: null;
  setChatPlan: null;
  stopChat: null;
  listCommands: CommandSchema[];
  answerAsk: null;
  readSetup: SetupSchema;
  saveFlow: null;
  saveAgent: null;
  deleteAgent: null;
  startTeam: null;
  listBoards: BoardMoodSchema[];
  readBoard: BoardSchema;
  listTickets: StepPageSchema;
  /** Null when it is no longer on the board. */
  readTicket: (BoardTicketSchema & { asks: BoardSchema['asks'] }) | null;
  pauseBoard: null;
  continueBoard: null;
  createTicket: { ticket: number };
  startSwarm: { tickets: number[] };
  messageTicket: null;
  passTicket: null;
  retryTicket: null;
  stopTicket: null;
  ticketChanges: FileChangeSchema[];
  mergeTicket: null;
  discardTicket: null;
  listScripts: ScriptFolderSchema[];
  listJobs: JobSchema[];
  startJob: { id: string };
  stopJob: null;
  removeJob: null;
  /** The last lines, and how many came before them. */
  readOutput: { lines: string[]; dropped: number };
  usage: UsageSchema;
  notices: { on: boolean };
  setNotices: null;
  transcribe: { text: string };
};

export type Reply<T> = { result: T } | { error: { message: string } };

export type OfficeBridge = {
  request: <N extends RequestName>(
    name: N,
    payload: RequestPayload<N>
  ) => Promise<Reply<RequestResult[N]>>;
  onEvent: (listener: (event: OfficeEvent) => void) => () => void;
  onBoard: (listener: (board: BoardSchema) => void) => () => void;
  onOpenTicket: (listener: (ticket: TicketPayloadSchema) => void) => () => void;
};
