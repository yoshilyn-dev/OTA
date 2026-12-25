import { join } from 'node:path';

import { type BrowserWindow, dialog, ipcMain } from 'electron';
import { z } from 'zod';

import type { createBoards } from './board/createBoards';
import type { createSetup } from './board/createSetup';
import type { createAsks } from './chats/createAsks';
import type { createChats } from './chats/createChats';
import type { createHistory } from './chats/createHistory';
import { CLAUDE_FOLDER } from './claude/claudeFolder';
import type { createClaude } from './claude/createClaude';
import type { createNotices } from './createNotices';
import type { createJobs } from './jobs/createJobs';
import type { createChanges } from './projects/createChanges';
import type { createProjects } from './projects/createProjects';
import { findRepos } from './projects/findRepos';
import { createUsage } from './usage/createUsage';
import type { createTranscriber } from './voice/createTranscriber';

import {
  type Reply,
  type RequestName,
  type RequestPayload,
  type RequestResult,
  requestSchemas,
  type VersionSchema,
} from '~shared/contract';

type Handlers = {
  [N in RequestName]: (
    payload: RequestPayload<N>
  ) => RequestResult[N] | Promise<RequestResult[N]>;
};

type Props = {
  window: BrowserWindow;
  claude: ReturnType<typeof createClaude>;
  history: ReturnType<typeof createHistory>;
  projects: ReturnType<typeof createProjects>;
  changes: ReturnType<typeof createChanges>;
  chats: ReturnType<typeof createChats>;
  asks: ReturnType<typeof createAsks>;
  setup: ReturnType<typeof createSetup>;
  boards: ReturnType<typeof createBoards>;
  jobs: ReturnType<typeof createJobs>;
  notices: Awaited<ReturnType<typeof createNotices>>;
  transcribe: ReturnType<typeof createTranscriber>;
  findVersion: () => Promise<VersionSchema>;
  restart: () => Promise<void>;
  isOwnPage: (url: string) => boolean;
};

const explain = (error: unknown) => {
  if (error instanceof z.ZodError) return z.prettifyError(error);
  return error instanceof Error ? error.message : String(error);
};

const nothing = async (work: unknown) => {
  await work;
  return null;
};

export const handleRequests = (props: Props) => {
  const { window, claude, history, projects, chats, transcribe } = props;
  const { changes, asks, setup, boards, jobs, notices } = props;
  const setUp = async (project: string, work: () => Promise<unknown>) => {
    await projects.check(project);
    await work();
    return nothing(boards.refresh(project));
  };
  const readUsage = createUsage({
    folder: join(CLAUDE_FOLDER, 'projects'),
    askLimits: claude.usage,
  });
  const handlers: Handlers = {
    appVersion: props.findVersion,
    restart: () => nothing(props.restart()),
    account: claude.account,
    signIn: claude.signIn,
    models: claude.models,

    listProjects: projects.list,
    addProject: async () => {
      const { filePaths } = await dialog.showOpenDialog(window, {
        title: 'Add a folder',
        buttonLabel: 'Add this folder',
        properties: ['openDirectory', 'createDirectory'],
      });
      return filePaths[0] ? projects.add(filePaths[0]) : null;
    },
    removeProject: ({ path }) => nothing(projects.remove(path)),
    projectDetail: ({ path }) => projects.detail(path),
    trustProject: ({ path }) => nothing(projects.trust(path)),

    listRepos: async ({ project }) => {
      await projects.check(project);
      return findRepos(project);
    },
    projectChanges: async ({ project }) => {
      await projects.check(project);
      return changes.list(project);
    },
    commitProject: async (work) => {
      await projects.check(work.project);
      return changes.commit(work);
    },
    pushProject: async ({ project }) => {
      await projects.check(project);
      return changes.push(project);
    },

    listChats: async () => {
      const all = await history.list();
      return all.filter(
        ({ id }) => !chats.isSameChat(id) && !boards.isTicketChat(id)
      );
    },
    openChats: chats.listOpen,
    readChat: ({ chatId }) => chats.read(chatId),
    readReplay: async ({ chatIds }) => ({
      chats: await Promise.all(chatIds.map(history.readSaid)),
    }),
    startChat: chats.start,
    sendMessage: (message) => nothing(chats.send(message)),
    setChatModel: ({ chatId, ...how }) => nothing(chats.setHow(chatId, how)),
    setChatPlan: ({ chatId, plan }) => nothing(chats.setPlan(chatId, plan)),
    stopChat: ({ chatId }) => nothing(chats.stop(chatId)),
    listCommands: async ({ project }) => {
      await projects.check(project);
      return claude.commands(project);
    },
    answerAsk: (answer) => nothing(asks.answer(answer)),

    readSetup: async ({ project }) => {
      await projects.check(project);
      return setup.read(project);
    },
    saveFlow: ({ project, flow }) =>
      setUp(project, () => setup.saveFlow(project, flow)),
    saveAgent: ({ project, agent, was }) =>
      setUp(project, () => setup.saveAgent(project, agent, was)),
    deleteAgent: ({ project, name }) =>
      setUp(project, () => setup.removeAgent(project, name)),
    startTeam: ({ project }) => setUp(project, () => setup.startTeam(project)),

    listBoards: boards.list,
    readBoard: ({ project }) => boards.read(project),
    listTickets: boards.listTickets,
    readTicket: boards.readTicket,
    pauseBoard: (choice) => nothing(boards.pause(choice)),
    continueBoard: ({ project }) => nothing(boards.goPast(project)),
    createTicket: boards.create,
    startSwarm: boards.startSwarm,
    messageTicket: (message) => nothing(boards.message(message)),
    passTicket: (ticket) => nothing(boards.pass(ticket)),
    retryTicket: (ticket) => nothing(boards.retry(ticket)),
    stopTicket: (ticket) => nothing(boards.stop(ticket)),
    ticketChanges: boards.listChanges,
    mergeTicket: (ticket) => nothing(boards.merge(ticket)),
    discardTicket: (ticket) => nothing(boards.discard(ticket)),

    listScripts: ({ project }) => jobs.listScripts(project),
    listJobs: jobs.list,
    startJob: jobs.start,
    stopJob: ({ id }) => nothing(jobs.stop(id)),
    removeJob: ({ id }) => nothing(jobs.remove(id)),
    readOutput: ({ id }) => jobs.read(id),

    usage: () => readUsage(),

    notices: () => ({ on: notices.isOn() }),
    setNotices: ({ on }) => nothing(notices.turn(on)),

    transcribe: async ({ audio, hints }) => ({
      text: await transcribe(audio, hints),
    }),
  };

  const answer = async <N extends RequestName>(
    name: N,
    payload: unknown
  ): Promise<Reply<RequestResult[N]>> => {
    try {
      const parsed = requestSchemas[name].parse(payload);
      return { result: await handlers[name](parsed as RequestPayload<N>) };
    } catch (error) {
      return { error: { message: explain(error) } };
    }
  };

  ipcMain.handle('request', (event, name: unknown, payload: unknown) => {
    const known =
      typeof name === 'string' && Object.hasOwn(requestSchemas, name);
    if (!known || !props.isOwnPage(event.senderFrame?.url ?? '')) {
      return { error: { message: 'That request is not allowed.' } };
    }
    return answer(name as RequestName, payload);
  });
};
