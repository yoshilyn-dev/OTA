import { z } from 'zod';

import type { WorkStepSchema } from '~shared/board';

const messageSchema = z
  .string()
  .min(1)
  .describe(
    'What you say to whoever goes on with it. One or two short, plain sentences, the way colleagues talk.'
  );
const titleSchema = z.string().min(1).describe('At most six words.');
const checksSchema = z
  .array(z.string())
  .max(10)
  .describe('Each one short, and clearly true or false when tried.');

export const RESULTS = {
  spec: z.object({
    title: titleSchema,
    spec: z.string().min(1).describe('Markdown. Short.'),
    checks: checksSchema,
    message: messageSchema,
  }),
  todo: z.object({
    tickets: z
      .array(
        z.object({
          title: titleSchema,
          agent: z.string().describe('The name of the agent that builds it.'),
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
        })
      )
      .min(1)
      .max(8),
    commit: z
      .string()
      .describe(
        'One line for the git history about all of it, such as `feat: add a download button`.'
      ),
  }),
  doing: z.object({
    done: z.boolean().describe('False when you could not finish it.'),
    message: messageSchema,
  }),
  review: z.object({
    passed: z.boolean(),
    checks: z
      .array(z.boolean())
      .describe('For each check of the ticket, in the same order.'),
    message: messageSchema,
  }),
} satisfies Record<WorkStepSchema, z.ZodType>;

export type ResultOf<S extends WorkStepSchema> = z.infer<(typeof RESULTS)[S]>;
export type Result = {
  [S in WorkStepSchema]: { step: S; value: ResultOf<S> };
}[WorkStepSchema];

/** Claude Code only accepts this older version of the format. */
export const toOutputFormat = (step: WorkStepSchema) => ({
  type: 'json_schema' as const,
  schema: z.toJSONSchema(RESULTS[step], { target: 'draft-7' }),
});
