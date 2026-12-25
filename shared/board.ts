import { z } from 'zod';

import type { AskSchema } from './contract';
import { EFFORTS } from './efforts';
import { DONE, KINDS, START } from './steps';

export const agentNameSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,59}$/, 'Use small letters, numbers and dashes.');
export const slugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/);
const nameSchema = z.string().trim().min(1).max(30);

/** A column of the board. Its kind says what an agent does there. */
const stepSchema = z.object({
  id: slugSchema.refine((id) => id !== START && id !== DONE),
  name: nameSchema,
  kind: z.enum(KINDS),
  /** `split`: the one before picks who. `turns`: whoever is free takes it. */
  share: z.enum(['split', 'turns']).default('split'),
});
export type StepSchema = z.infer<typeof stepSchema>;
export type KindSchema = StepSchema['kind'];

const blockSchema = z.object({ step: slugSchema, agent: agentNameSchema });
export type BlockSchema = z.infer<typeof blockSchema>;

/** `from` and `to` are block ids (see `toBlockId`), `start` or `done`. */
const wireSchema = z.object({
  from: z.string().max(110),
  to: z.string().max(110),
  /** `failed` sends work back, and only a check can do that. */
  when: z.enum(['done', 'failed']),
  ask: z.boolean(),
  /** How often a ticket may be sent back along this wire. */
  most: z.number().int().min(1).max(9),
  /** Tells an agent with more than one way on when to go this way. */
  hint: z.string().max(200).default(''),
});
export type WireSchema = z.infer<typeof wireSchema>;

const routeSchema = z.object({
  id: slugSchema,
  name: nameSchema,
  about: z.string().max(200),
  blocks: z.array(blockSchema).max(40),
  wires: z.array(wireSchema).max(500),
});
export type RouteSchema = z.infer<typeof routeSchema>;

export const agentFormSchema = z.object({
  name: agentNameSchema,
  model: z.string().min(1).max(100),
  /** Null leaves it to the model. */
  effort: z.enum(EFFORTS).nullable(),
  may: z.array(z.enum(['read', 'edit', 'run'])),
  skills: z.array(z.string().max(200)).max(50),
  reads: z.array(z.string().max(300)).max(50),
  job: z.string().max(100_000),
});
export type AgentFormSchema = z.infer<typeof agentFormSchema>;

export type AgentSchema = AgentFormSchema & {
  description: string;
  scope: 'project' | 'user';
  source: string;
  path: string;
};

export const flowSchema = z.object({
  steps: z.array(stepSchema).min(1).max(12),
  routes: z.array(routeSchema).max(12),
  mascots: z.record(z.string().max(60), z.string().max(40)),
  /** One ticket stops here and waits for you, over all its loops together. */
  mostRuns: z.number().int().min(2).max(50),
  mostTokens: z.number().int().min(100_000).max(20_000_000),
  atOnce: z.number().int().min(1).max(5),
  /** No new work starts once this much of the 5-hour limit is used, in %. */
  pauseAt: z.number().int().min(10).max(100),
  /** Files git ignores that a separate copy gets too, such as `.env`. */
  bring: z.array(z.string().max(300)).max(20),
});
export type FlowSchema = z.infer<typeof flowSchema>;

export type SetupSchema = {
  flow: FlowSchema;
  agents: AgentSchema[];
  skills: string[];
  files: string[];
  ignored: string[];
  /** False without git: agents then change your folder itself. */
  copies: boolean;
};

export const ticketSchema = z.object({
  id: z.number().int().positive(),
  /** The first ticket of the same request. Together they are merged. */
  request: z.number().int().positive(),
  /** The first ticket's id, the same on all that compete for one request. */
  swarm: z.number().int().positive().nullable().default(null),
  /** Chosen from its swarm. Only this one can be merged. */
  picked: z.boolean().default(false),
  title: z.string(),
  /** Empty until the first agent has picked one. */
  route: z.string().default(''),
  /** The id of its step, or `done`. */
  step: z.string(),
  /** `yours`: it needs you. `ready`: it waits for the rest of its request. */
  state: z.enum(['waiting', 'working', 'yours', 'ready', 'done']),
  /** `rounds`: sent back too often. `limit`, `stuck`: see `problem`. */
  need: z.enum(['go', 'rounds', 'limit', 'stuck', 'merge']).nullable(),
  /** Where it goes after your yes: a block id, or `done`. */
  next: z.string().nullable().default(null),
  /** The block that built it last. */
  home: z.string().nullable().default(null),
  problem: z.string(),
  agent: z.string().nullable(),
  /** Null leaves it to each agent, here and for the effort. */
  model: z.string().min(1).max(100).nullable().default(null),
  effort: z.enum(EFFORTS).nullable().default(null),
  wish: z.string(),
  brief: z.string(),
  checks: z.array(
    z.object({
      text: z.string(),
      state: z.enum(['open', 'passed', 'failed']),
    })
  ),
  rounds: z.number().int().min(0),
  /** The `From` values are where you last said that it may go on. */
  runCount: z.number().int().min(0).default(0),
  runsFrom: z.number().int().min(0).default(0),
  /** New tokens only: what Claude reads again from its cache is not in it. */
  tokens: z.number().int().min(0).default(0),
  tokensFrom: z.number().int().min(0).default(0),
  after: z.array(z.number()),
  /** What it is expected to change. Empty means it could be anything. */
  files: z.array(z.string().max(300)).max(50).default([]),
  runs: z.array(
    z.object({ agent: z.string(), step: z.string(), chatId: z.string() })
  ),
  at: z.number(),
});
export type TicketSchema = z.infer<typeof ticketSchema>;

export const saidSchema = z.object({
  id: z.string(),
  at: z.number(),
  from: z.string(),
  to: z.string().nullable(),
  ticket: z.number().nullable(),
  text: z.string(),
});
export type SaidSchema = z.infer<typeof saidSchema>;

export type LimitSchema = {
  used: number;
  until: number;
  /** `past`: you chose to go on. `full`: Claude itself has stopped. */
  state: 'near' | 'resting' | 'past' | 'full';
};

/** Another ticket, as far as this one has to name it. */
export type Mate = Pick<
  TicketSchema,
  'id' | 'title' | 'step' | 'state' | 'next'
>;

/** What depends on other tickets is worked out where all of them are known. */
export type BoardTicketSchema = TicketSchema & {
  act: string;
  changedAt: number;
  waitsFor: number[];
  /** Empty while it does not wait for something else to go on. */
  ready: string;
  canSwarm: boolean;
  /** What is left of its request, with itself. */
  together: Mate[];
  /** All that go when you throw this one away. */
  discarded: Mate[];
};

export type StepPageSchema = {
  step: string;
  tickets: BoardTicketSchema[];
  more: boolean;
};

export type BoardSchema = {
  project: string;
  /** Every step in order, then `done`, which only has its count. */
  steps: {
    id: string;
    count: number;
    more: boolean;
    tickets: BoardTicketSchema[];
  }[];
  /** How many waiting tickets could start right now. */
  next: number;
  asks: { ticket: number; agent: string; ask: AskSchema }[];
  said: SaidSchema[];
  paused: boolean;
  copies: boolean;
  limit: LimitSchema | null;
};

export type BoardMoodSchema = {
  project: string;
  working: number;
  yours: number;
};

export type FileChangeSchema = {
  path: string;
  kind: 'new' | 'changed' | 'gone';
  patch: string;
};
