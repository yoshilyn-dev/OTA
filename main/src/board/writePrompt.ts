import type { SavedTicket } from './savedBoard';

import type { WorkStepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

type Mate = { name: string; description: string; step: WorkStepSchema };

type Props = {
  step: WorkStepSchema;
  ticket: SavedTicket;
  spec: string;
  mates: Mate[];
  isSplit: boolean;
  copy: string | null;
  missing: string[];
};

const section = (title: string, text: string) =>
  text.trim() && `<${title}>\n${text.trim()}\n</${title}>`;

const describeTicket = ({ id, title, brief }: SavedTicket) =>
  section('ticket', `${id}. ${title}\n\n${brief}`);

const list = (lines: string[]) => lines.map((line) => `- ${line}`).join('\n');

const describeStep = ({ step, mates, isSplit, copy }: Props) => {
  const builders = mates.filter((mate) => mate.step === 'doing');
  switch (step) {
    case 'spec':
      return 'Your step: turn the request below into a short spec with checks that can pass or fail. Do not change any files. Ask the user a question only when the answer changes what gets built.';
    case 'todo':
      return [
        'Your step: turn the spec below into tickets, as few as make sense. Do not change any files.',
        isSplit
          ? `Give each ticket to one of these agents:\n${list(builders.map(({ name, description }) => `${name}: ${description}`))}`
          : 'Whoever is free takes the next ticket, so each ticket has to make sense by itself.',
        'Tickets are built at the same time in the same folder. Use `after` only when one really needs the result of another.',
      ].join('\n');
    case 'doing':
      return 'Your step: build the ticket below. Build nothing else. Others may be working on other tickets in this folder at the same time, so leave their changes alone. Run what the project has to check your work before you hand it over. Stop every server or watcher you started.';
    default:
      return [
        'Your step: review the ticket below. You did not write this work. Try each check for real and do not change any files.',
        copy
          ? 'See what changed with `git status` and `git diff HEAD`. New files only show up in the status. Changes of other tickets are in there too: judge only this one.'
          : 'This folder is not kept in git, so look at the files the ticket is about.',
        'Send it back only for something that is really wrong, and say how to see it.',
      ].join('\n');
  }
};

export const writePrompt = (props: Props): string => {
  const { step, ticket, spec, mates, copy, missing } = props;
  const names = mates.map(({ name }) => nameAgent(name)).join(', ');
  const isRequest = step === 'spec' || !spec;
  const isOwn = step === 'doing' || step === 'review';
  const isWhole = isOwn && ticket.brief.startsWith(spec);
  return [
    `You are part of a small team that works on tickets${names && `, together with ${names}`}. An app moves the tickets along: do your own step, then hand over with the structured output. It shows your messages to the user, so write them in short, plain sentences.`,
    copy
      ? 'You work in a separate copy of the project, on its own git branch. Stay inside it. Never commit, push or switch branches: the user merges the work.'
      : 'You work in the user’s own folder. Never commit or push.',
    names &&
      'With `send_message` you can tell or ask someone on the team something short while you both work. Answers arrive by themselves, so do not wait for them.',
    describeStep(props),
    missing.length > 0 &&
      `Your copy misses these files of the project, so read them here first:\n${list(missing)}`,
    isRequest && section('request', ticket.wish),
    !isRequest && !isWhole && section('spec', spec),
    isOwn && describeTicket(ticket),
    step !== 'spec' &&
      section('checks', list(ticket.checks.map(({ text }) => text))),
    section('note', ticket.note),
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const writeFollowUp = (
  step: WorkStepSchema,
  ticket: SavedTicket
): string => {
  const { note, cut } = ticket;
  if (!note) return 'Go on where you stopped, then hand over.';
  if (cut === step && step !== 'review') {
    return `${note}\n\nYou were cut off before you handed over. Go on where you stopped and finish all of it, take care of this as well, then hand over.`;
  }
  const what = {
    spec: 'Change the spec accordingly and hand it over again.',
    todo: 'Split it again accordingly and hand all tickets over again.',
    doing: 'Take care of this and hand it over again.',
    review: `It was worked on again. Review the ticket again, with all its checks. This is what it says now:\n\n${describeTicket(ticket)}`,
  };
  return `${note}\n\n${what[step]}`;
};
