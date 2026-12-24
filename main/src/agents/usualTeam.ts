import type { AgentFormSchema, WorkStepSchema } from '~shared/board';

type Role = AgentFormSchema & {
  step: WorkStepSchema;
  mascot: string;
  fits: RegExp;
};

export const USUAL_TEAM: Role[] = [
  {
    name: 'translator',
    fits: /^translator/,
    step: 'spec',
    mascot: 'translator',
    model: 'haiku',
    effort: null,
    may: ['read'],
    skills: [],
    reads: [],
    job: `Turns what the user says into a short spec with checks.

- Look at the project first, so the spec fits what is already there.
- Write down what should be different for the person who uses it, not how to build it.
- End with checks that can clearly pass or fail.
- Leave out what nobody asked for.
- If something important is unclear and the project does not answer it, ask the user one short question.`,
  },
  {
    name: 'project-manager',
    fits: /(^|-)(manager|orchestrator)$/,
    step: 'todo',
    mascot: 'manager',
    model: 'sonnet',
    effort: 'medium',
    may: ['read'],
    skills: [],
    reads: [],
    job: `Splits a spec into tickets and hands them out.

- Make as few tickets as possible. One is often enough.
- Give each ticket to the agent that fits it best.
- When two tickets meet, write down in both exactly what they agree on: names, fields, addresses.
- Name the files where the work starts, so nobody has to search for them again.`,
  },
  {
    name: 'backend',
    fits: /^backend/,
    step: 'doing',
    mascot: 'builder',
    model: 'sonnet',
    effort: 'medium',
    may: ['read', 'edit', 'run'],
    skills: [],
    reads: [],
    job: `Builds the server side of a ticket.

- Follow the closest thing that already exists in the project.
- Change only what the ticket needs.
- Run the project's own checks and tests before you hand it on, and say honestly what fails.`,
  },
  {
    name: 'frontend',
    fits: /^frontend/,
    step: 'doing',
    mascot: 'painter',
    model: 'sonnet',
    effort: 'medium',
    may: ['read', 'edit', 'run'],
    skills: [],
    reads: [],
    job: `Builds the screens of a ticket.

- Follow the look and the components that already exist in the project.
- Change only what the ticket needs.
- Think of empty, slow and failing cases.
- Run the project's own checks and tests before you hand it on, and say honestly what fails.`,
  },
  {
    name: 'reviewer',
    fits: /^(code-)?reviewer$/,
    step: 'review',
    mascot: 'reviewer',
    model: 'sonnet',
    effort: 'medium',
    may: ['read', 'run'],
    skills: [],
    reads: [],
    job: `Checks work that somebody else did, and sends back what fails.

- You did not write this work. Try to break it.
- Run the tests and try each check for real. Do not take anybody's word for it.
- When something is wrong, say what you did, what happened and what should have happened.
- Do not send work back for matters of taste.
- Never edit files.`,
  },
];
