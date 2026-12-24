import { z } from 'zod';

import type { AskSchema } from './contract';
import { EFFORTS } from './efforts';
import { STEPS, WORK_STEPS } from './steps';

export const agentNameSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,59}$/, 'Use small letters, numbers and dashes.');
const stepSchema = z.enum(STEPS);
export type StepSchema = z.infer<typeof stepSchema>;
const workStepSchema = z.enum(WORK_STEPS);
export type WorkStepSchema = z.infer<typeof workStepSchema>;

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
  places: z
    .array(z.object({ agent: agentNameSchema, step: workStepSchema }))
    .max(40),
  mascots: z.record(z.string().max(60), z.string().max(40)),
  /** `split`: each gets a part. `turns`: whoever is free takes the next. */
  share: z.enum(['split', 'turns']),
  askAfter: z.array(z.enum(['spec', 'todo', 'doing'])),
  rounds: z.number().int().min(1).max(9),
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
  title: z.string(),
  step: stepSchema,
  /** `yours`: it needs you. `ready`: it waits for the rest of its request. */
  state: z.enum(['waiting', 'working', 'yours', 'ready', 'done']),
  /** `rounds`: it was sent back too often. `stuck`: see `problem`. */
  need: z.enum(['go', 'rounds', 'stuck', 'merge']).nullable(),
  problem: z.string(),
  agent: z.string().nullable(),
  wish: z.string(),
  brief: z.string(),
  checks: z.array(
    z.object({
      text: z.string(),
      state: z.enum(['open', 'passed', 'failed']),
    })
  ),
  rounds: z.number().int().min(0),
  after: z.array(z.number()),
  /** What it is expected to change. Empty means it could be anything. */
  files: z.array(z.string().max(300)).max(50).default([]),
  runs: z.array(
    z.object({ agent: z.string(), step: stepSchema, chatId: z.string() })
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

export type BoardSchema = {
  project: string;
  tickets: (TicketSchema & {
    act: string;
  })[];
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
