import { z } from 'zod';

import type { Way } from './listWays';

import type { KindSchema } from '~shared/board';
import { DONE } from '~shared/steps';

const SHORT =
  'What you say to whoever goes on with it. One or two short, plain sentences, the way colleagues talk.';
const LAST =
  'Nobody goes on with it after you, so this is what the user gets: your whole answer, or what you did. Markdown, in plain words, as short as it can be.';
const WHY =
  'Why you chose it over the others. One or two short, plain sentences, for the user.';

const messageSchema = z.string().min(1);
const nextSchema = z.string().optional();
const titleSchema = z.string().min(1).describe('At most six words.');
const checksSchema = z
  .array(z.string())
  .max(10)
  .describe('Each one short, and clearly true or false when tried.');
const workSchema = z.object({
  done: z.boolean().describe('False when you could not finish it.'),
  message: messageSchema,
  next: nextSchema,
});
const partSchema = z.object({
  title: titleSchema,
  brief: z
    .string()
    .describe('Markdown. All that agent needs, besides the spec.'),
  checks: checksSchema,
  after: z
    .array(z.number().int())
    .describe(
      'Places in this list, counted from 1, of tickets that have to be built first. Usually empty.'
    ),
  files: z
    .array(z.string().max(300))
    .max(50)
    .default([])
    .describe(
      'The paths, from the project root, of every file the ticket is expected to change. Tickets with no shared file can be built at the same time. A ticket with an empty list runs alone.'
    ),
  message: z
    .string()
    .min(1)
    .describe(
      'What you say to the agent that builds it, in one or two short sentences. Such as: Please add the button. It links to /api/grades.csv.'
    ),
  next: nextSchema,
});
const commitSchema = z
  .string()
  .describe(
    'One line for the git history about all of it, such as `feat: add a download button`.'
  );

/** An agent picks from a swarm in place of a step. */
export type Job = KindSchema | 'pick';

export const RESULTS = {
  spec: z.object({
    title: titleSchema,
    spec: z.string().min(1).describe('Markdown. Short.'),
    checks: checksSchema,
    message: messageSchema,
    next: nextSchema,
  }),
  split: z.object({
    tickets: z.array(partSchema).min(1).max(8),
    commit: commitSchema,
  }),
  build: workSchema,
  check: z.object({
    passed: z.boolean(),
    checks: z
      .array(z.boolean())
      .describe('For each check of the ticket, in the same order.'),
    message: messageSchema,
    next: nextSchema,
  }),
  commit: workSchema.extend({ commit: commitSchema }),
  task: workSchema,
  pick: z.object({
    ticket: z
      .number()
      .int()
      .describe('The number of the ticket whose work you choose.'),
    message: messageSchema,
  }),
} satisfies Record<Job, z.ZodType>;

export type ResultOf<J extends Job> = z.infer<(typeof RESULTS)[J]>;
export type Result = {
  [J in KindSchema]: { job: J; value: ResultOf<J> };
}[KindSchema];
export type Picked = { job: 'pick'; value: ResultOf<'pick'> };

/** Claude Code only accepts this older version of the format. */
export const toOutputFormat = (job: Job, ways: Way[]) => {
  const hasChoice = ways.length > 1;
  const next = z
    .enum(ways.map(({ key }) => key))
    .describe('Who goes on with it, from the list you were given.');
  const limit = ({ next: _, ...shape }: z.ZodRawShape) => ({
    ...shape,
    ...(hasChoice && { next }),
  });
  const isLast = ways.some(({ to }) => to === DONE);
  const last = hasChoice ? `${SHORT} When nobody goes on: ${LAST}` : LAST;
  const about = job === 'pick' ? WHY : isLast && job !== 'check' ? last : SHORT;
  const schema =
    job === 'split'
      ? RESULTS.split.extend({
          tickets: z
            .array(z.object(limit(partSchema.shape)))
            .min(1)
            .max(8),
        })
      : z.object({
          ...limit(RESULTS[job].shape),
          message: messageSchema.describe(about),
        });
  return {
    type: 'json_schema' as const,
    schema: z.toJSONSchema(schema, { target: 'draft-7' }),
  };
};
