import { filterChats } from './filterChats';
import { nameFolder } from './nameFolder';

import type { TicketSchema } from '~shared/board';
import type {
  ChatSummarySchema,
  JobSchema,
  ProjectSchema,
} from '~shared/contract';

const MOST_OF_A_KIND = 3;

/** One row. Its kind is also what the row says. */
export type JumpRow<T extends string> = { key: string; name: string } & (
  | { kind: 'Ticket'; id: number }
  | { kind: 'Chat'; id: string; project: string }
  | { kind: 'Project'; path: string }
  | { kind: 'Command'; id: string }
  | { kind: 'Page'; id: T }
);

type Places<T extends string> = {
  tickets: Pick<TicketSchema, 'id' | 'title'>[];
  chats: ChatSummarySchema[];
  projects: Pick<ProjectSchema, 'path' | 'name'>[];
  jobs: Pick<JobSchema, 'id' | 'command' | 'folder' | 'project' | 'state'>[];
  pages: readonly { id: T; name: string }[];
};

export const listJumps = <T extends string>(
  { tickets, chats, projects, jobs, pages }: Places<T>,
  find: string
): JumpRow<T>[] => {
  const wanted = find.trim().toLowerCase();
  const rows: JumpRow<T>[] = [
    ...tickets.map(({ id, title }) => ({
      kind: 'Ticket' as const,
      key: `ticket ${id}`,
      name: `${id} ${title}`,
      id,
    })),
    ...filterChats(chats, find, '').map(({ id, title, first, project }) => ({
      kind: 'Chat' as const,
      key: `chat ${id}`,
      name: title || first,
      id,
      project,
    })),
    ...projects.map(({ path, name }) => ({
      kind: 'Project' as const,
      key: `project ${path}`,
      name,
      path,
    })),
    ...jobs
      .filter(({ state }) => state === 'running')
      .map(({ id, command, folder, project }) => ({
        kind: 'Command' as const,
        key: `command ${id}`,
        name: `${command}, ${nameFolder(folder || project)}`,
        id,
      })),
    ...pages.map(({ id, name }) => ({
      kind: 'Page' as const,
      key: `page ${id}`,
      name,
      id,
    })),
  ];
  const found = rows.filter(
    ({ kind, name }) => kind === 'Chat' || name.toLowerCase().includes(wanted)
  );
  return [...Map.groupBy(found, ({ kind }) => kind).values()].flatMap((same) =>
    same.slice(0, MOST_OF_A_KIND)
  );
};
