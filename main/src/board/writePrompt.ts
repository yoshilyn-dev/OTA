import type { Way } from './listWays';
import type { SavedTicket } from './savedBoard';

import type { KindSchema, RouteSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { readBlockId } from '~shared/routes/readBlockId';
import { DONE } from '~shared/steps';

type Mate = { name: string; description: string };

type Props = {
  job: KindSchema;
  ways: Way[];
  routes: RouteSchema[];
  ticket: SavedTicket;
  spec: string;
  mates: Mate[];
  copy: string | null;
  missing: string[];
};

export const section = (title: string, text: string) =>
  text.trim() && `<${title}>\n${text.trim()}\n</${title}>`;

const describeTicket = ({ id, title, brief }: SavedTicket) =>
  section('ticket', `${id}. ${title}\n\n${brief}`);

const list = (lines: string[]) => lines.map((line) => `- ${line}`).join('\n');

const describeWays = ({ job, ways, routes, mates, ticket }: Props) => {
  if (ways.length < 2) return '';
  const lines = ways.map(({ key, route, to, hint }) => {
    const { agent } = readBlockId(to);
    const mate = mates.find(({ name }) => name === agent);
    const known = routes.find(({ id }) => id === route);
    const path = !ticket.route && known && `${known.name} (${known.about})`;
    const who =
      to === DONE
        ? 'nobody goes on with it, you finish it yourself'
        : (mate && `${nameAgent(mate.name)}: ${mate.description}`) ||
          'whoever is free there';
    const parts = [path, who, hint && `Choose this when: ${hint}`]
      .filter((part) => typeof part === 'string' && part !== '')
      .map((part) => String(part).replace(/\.$/, ''));
    return `\`${key}\`: ${parts.join('. ')}`;
  });
  const what = job === 'split' ? 'each ticket' : 'it';
  return `Choose in \`next\` who goes on with ${what}:\n${list(lines)}`;
};

const describeStep = ({ job, copy, ticket }: Props) => {
  switch (job) {
    case 'spec':
      return 'Your step: turn the request below into a short spec with checks that can pass or fail. Do not change any files. Ask the user a question only when the answer changes what gets built.';
    case 'split':
      return [
        'Your step: turn the spec below into tickets, as few as make sense. Do not change any files.',
        'Tickets are built at the same time in the same folder. Use `after` only when one really needs the result of another.',
      ].join('\n');
    case 'build':
      return 'Your step: build the ticket below. Build nothing else. Others may be working on other tickets in this folder at the same time, so leave their changes alone. Run what the project has to check your work before you hand it over. Stop every server or watcher you started.';
    case 'check':
      return [
        'Your step: review the ticket below. You did not write this work. Try each check for real and do not change any files.',
        copy
          ? 'See what changed with `git status` and `git diff HEAD`. New files only show up in the status. Changes of other tickets are in there too: judge only this one.'
          : 'This folder is not kept in git, so look at the files the ticket is about.',
        ticket.checks.length > 0 &&
          'Mark each check with `mark_check` as soon as you know whether it passes, before you try the next one. The user sees them count up.',
        'Send it back only for something that is really wrong, and say how to see it.',
      ]
        .filter(Boolean)
        .join('\n');
    case 'commit':
      return copy
        ? 'Your step: write the line for the git history about the work below, in `commit`, the way this project writes them. Look at `git diff HEAD` first. Do not commit: the app does that with your line when the user merges. Do not change any files.'
        : 'Your step: commit the work of the ticket below. The user has approved this commit, so it is fine even where the project’s rules say to ask first. Find the git repository its files are in, and follow the project’s rules for commits. Stage only the files this ticket changed, each by its name. When something else is staged already, leave it staged and name your files in the commit too: `git commit -m "…" -- file`. When one of them also has changes from something else, do not commit: say so and hand it over as not done. Never push.';
    default:
      return 'Your step: do your own job for the ticket below, the way your instructions say. When it is a question, look up what you need and answer it. Change files only when your job asks for it.';
  }
};

const describeFolder = ({ job, copy }: Props) => {
  if (copy) {
    return 'You work in a separate copy of the project, on its own git branch. Stay inside it. Never commit, push or switch branches: the user merges the work.';
  }
  return job === 'commit'
    ? 'You work in the user’s own folder.'
    : 'You work in the user’s own folder. Never commit or push.';
};

export const introduce = (names: string) =>
  `You are part of a small team that works on tickets${names && `, together with ${names}`}. An app moves the tickets along: do your own step, then hand over with the structured output. It shows your messages to the user, so write them in short, plain sentences.`;

export const describeMissing = (missing: string[]) =>
  missing.length > 0 &&
  `Your copy misses these files of the project, so read them here first:\n${list(missing)}`;

export const writePrompt = (props: Props): string => {
  const { job, ticket, spec, mates, missing } = props;
  const names = mates.map(({ name }) => nameAgent(name)).join(', ');
  const isRequest = job === 'spec' || !spec;
  const isOwn =
    job !== 'spec' && job !== 'split' && Boolean(ticket.brief || spec);
  const isWhole = isOwn && ticket.brief.startsWith(spec);
  return [
    introduce(names),
    describeFolder(props),
    names &&
      'With `send_message` you can tell or ask someone on the team something short while you both work. Answers arrive by themselves, so do not wait for them.',
    describeStep(props),
    describeWays(props),
    describeMissing(missing),
    isRequest && section('request', ticket.wish),
    !isRequest && !isWhole && section('spec', spec),
    isOwn && describeTicket(ticket),
    job !== 'spec' &&
      section('checks', list(ticket.checks.map(({ text }) => text))),
    section('note', ticket.note),
  ]
    .filter(Boolean)
    .join('\n\n');
};

export const writeFollowUp = (job: KindSchema, ticket: SavedTicket): string => {
  const { note, cut, step } = ticket;
  if (!note) return 'Go on where you stopped, then hand over.';
  if (cut === step && job !== 'check') {
    return `${note}\n\nYou were cut off before you handed over. Go on where you stopped and finish all of it, take care of this as well, then hand over.`;
  }
  const again = 'Take care of this and hand it over again.';
  const what: Record<KindSchema, string> = {
    spec: 'Change the spec accordingly and hand it over again.',
    split: 'Split it again accordingly and hand all tickets over again.',
    build: again,
    check: `It was worked on again. Review the ticket again, and mark each of its checks again as soon as you know. This is what it says now:\n\n${describeTicket(ticket)}`,
    commit: again,
    task: again,
  };
  return `${note}\n\n${what[job]}`;
};
