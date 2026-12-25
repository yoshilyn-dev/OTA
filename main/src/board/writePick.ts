import type { SavedTicket } from './savedBoard';
import { describeMissing, introduce, section } from './writePrompt';

import type { FileChangeSchema } from '~shared/board';

type Build = {
  ticket: SavedTicket;
  folder: string;
  changes: FileChangeSchema[];
};

/** Shared by all builds, in characters. The rest it can read by itself. */
const MOST_SHOWN = 100_000;

const showChanges = (changes: FileChangeSchema[], most: number) => {
  let left = most;
  return changes.map(({ path, kind, patch }) => {
    if (patch.length > left) {
      return `${kind}: ${path} (too long to show here, so read the file)`;
    }
    left -= patch.length;
    return [`${kind}: ${path}`, patch].filter(Boolean).join('\n');
  });
};

const describeBuild = ({ ticket, folder, changes }: Build, most: number) =>
  section(
    'build',
    [
      `Ticket ${ticket.id}, in the folder ${folder}`,
      // You can have asked one of them for more.
      ticket.brief.replace(ticket.wish, () => '').trim(),
      ...(changes.length
        ? showChanges(changes, most)
        : ['It changed nothing.']),
    ]
      .filter(Boolean)
      .join('\n\n')
  );

export const writePick = (
  { id, wish, note }: SavedTicket,
  builds: Build[],
  missing: string[]
): string => {
  const others = builds
    .filter(({ ticket }) => ticket.id !== id)
    .map(({ ticket }) => ticket.note);
  return [
    introduce(''),
    'Your step: choose the best work. Each ticket below was built from the same request, in its own copy of the project. Look for what is really wrong or missing in each one, and choose the one that does best what the request asks. Nobody reviews it after you: the user can merge it right away.',
    'Do not change any files, and do not run commands. The changes are below. Look at everything else with the Read tool, by its full path in the folder of that ticket.',
    describeMissing(missing),
    section('request', wish),
    ...builds.map((build) => describeBuild(build, MOST_SHOWN / builds.length)),
    section('note', [note, ...others].filter(Boolean).join('\n\n')),
  ]
    .filter(Boolean)
    .join('\n\n');
};
