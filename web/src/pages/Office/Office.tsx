import { type CSSProperties, useMemo, useRef, useState } from 'react';

import { Board } from './components/Board/Board';
import { BoardTools } from './components/BoardTools/BoardTools';
import { Changes } from './components/Changes/Changes';
import { Chat } from './components/Chat/Chat';
import { Comms } from './components/Comms/Comms';
import { Divider } from './components/Divider/Divider';
import { History } from './components/History/History';
import { JobSide } from './components/JobSide/JobSide';
import { Jobs } from './components/Jobs/Jobs';
import { NewVersion } from './components/NewVersion/NewVersion';
import { ProjectDetail } from './components/ProjectDetail/ProjectDetail';
import { Projects } from './components/Projects/Projects';
import { RunChat } from './components/RunChat/RunChat';
import { Setup } from './components/Setup/Setup';
import { SetupSide } from './components/SetupSide/SetupSide';
import { SignIn } from './components/SignIn/SignIn';
import { Usage } from './components/Usage/Usage';
import { UsageSide } from './components/UsageSide/UsageSide';

import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import {
  useAccountQuery,
  useModelsQuery,
} from '~/hooks/queries/accountQueries';
import { useAppVersionQuery } from '~/hooks/queries/appQueries';
import { useBoardsQuery } from '~/hooks/queries/boardQueries';
import { useOpenChatsQuery } from '~/hooks/queries/chatQueries';
import { useProjectsQuery } from '~/hooks/queries/projectQueries';
import { useBoardEvents } from '~/hooks/useBoardEvents';
import { useDarkMode } from '~/hooks/useDarkMode';
import { useOfficeEvents } from '~/hooks/useOfficeEvents';
import { useStored } from '~/hooks/useStored';
import type { Selected } from '~/utils/filterSaid';
import { isSameFolder } from '~/utils/isSameFolder';
import type { SetupSelected } from '~/utils/keepSelected';
import { nameFolder } from '~/utils/nameFolder';

const TABS = [
  { id: 'board', name: 'Board' },
  { id: 'projects', name: 'Projects' },
  { id: 'history', name: 'History' },
  { id: 'usage', name: 'Usage' },
  { id: 'run', name: 'Run' },
  { id: 'setup', name: 'Setup' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const USUAL_SHARE = 46;
const USUAL_BOARD_SHARE = 28;
const MOST_HINTS = 60;

type Side =
  | { kind: 'project'; path: string }
  /** The key stays the same when a new chat gets its id. */
  | { kind: 'chat'; key: number; project: string; chatId: string | null };

type View =
  | { kind: 'comms' }
  | { kind: 'chat'; chatId: string }
  | { kind: 'run'; agent: string; chatId: string; ticket: number }
  | { kind: 'changes'; ticket: number };
const COMMS: View = { kind: 'comms' };

export const Office = () => {
  useOfficeEvents();
  useBoardEvents();
  const [dark, setDark] = useDarkMode();
  // Asked for early, because the first message has to say which model it wants.
  useModelsQuery();
  const account = useAccountQuery();
  const app = useAppVersionQuery();
  const projects = useProjectsQuery();
  const openChats = useOpenChatsQuery();
  const boards = useBoardsQuery();
  const [chosenTab, setTab] = useState<Tab | null>(null);
  const [chosen, setChosen] = useState<Side | null>(null);
  const [storedShare, setShare] = useStored<number>('office-side');
  const [storedBoardShare, setBoardShare] =
    useStored<number>('office-board-side');
  const [lastProject, setLastProject] = useStored<string>('office-project');
  const [selected, setSelected] = useState<Selected>(null);
  const [view, setView] = useState<View>(COMMS);
  const [picked, setPicked] = useState<SetupSelected>(null);
  const [routes, setRoutes] = useState<Record<string, string>>({});
  const [job, setJob] = useState<string | null>(null);
  const [marked, setMarked] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const chatCount = useRef(0);

  const trusted = useMemo(
    () => projects.data?.filter((project) => project.trusted) ?? [],
    [projects.data]
  );
  const project =
    trusted.find(({ path }) => path === lastProject)?.path ?? trusted[0]?.path;
  const tab =
    chosenTab ?? (project || projects.isPending ? 'board' : 'projects');
  const onStage = tab === 'board' || tab === 'setup' || tab === 'run';
  const hasChats = tab === 'projects' || tab === 'history';
  const usual = hasChats ? USUAL_SHARE : USUAL_BOARD_SHARE;
  const share = (hasChats ? storedShare : storedBoardShare) ?? usual;

  const latest = projects.data?.[0]?.path;
  const side: Side | null =
    chosen ?? (latest ? { kind: 'project', path: latest } : null);
  const hints = useMemo(() => {
    const names = projects.data?.map(({ name }) => name.slice(0, MOST_HINTS));
    return ['Claude', 'Office', ...(names ?? [])].slice(0, MOST_HINTS);
  }, [projects.data]);
  const nameProject = (wanted: string) =>
    projects.data?.find(({ path }) => isSameFolder(path, wanted))?.name ??
    nameFolder(wanted);

  const openProject = (path: string) => setChosen({ kind: 'project', path });
  const openChat = (project: string, chatId: string | null) => {
    if (chosen?.kind === 'chat' && chatId && chosen.chatId === chatId) return;
    chatCount.current += 1;
    setChosen({ kind: 'chat', key: chatCount.current, project, chatId });
  };
  const nameChat = (key: number, chatId: string) =>
    setChosen((now) =>
      now?.kind === 'chat' && now.key === key ? { ...now, chatId } : now
    );

  const chooseProject = (path: string) => {
    setLastProject(path);
    setSelected(null);
    setView(COMMS);
    setPicked(null);
  };
  const select = (next: Selected) => {
    setSelected(next);
    setView(COMMS);
  };
  const openSetup = (next: SetupSelected) => {
    setPicked(next);
    setTab('setup');
  };

  if (account.data?.plan === null) return <SignIn />;

  const shownChat = side?.kind === 'chat' ? side.chatId : null;
  const chatInView = hasChats
    ? shownChat
    : tab === 'board' && view.kind === 'chat'
      ? view.chatId
      : null;
  const marks: Partial<Record<Tab, string | false>> = {
    board: boards.data?.some(({ yours }) => yours > 0) && 'An agent is waiting',
    projects:
      openChats.data?.some(({ id, asking }) => asking && id !== chatInView) &&
      'Claude is waiting',
  };

  return (
    <div
      ref={box}
      className='office'
      style={{ '--side': `${share}%` } as CSSProperties}
    >
      <div className='board'>
        <header className='board-head'>
          <h1>Office of The Agents</h1>
          {app.data && <small className='version'>{app.data.version}</small>}
          <nav aria-label='Pages'>
            {TABS.map(({ id, name }) => (
              <button
                key={id}
                type='button'
                aria-current={tab === id && 'page'}
                onClick={() => setTab(id)}
              >
                {name}
                {marks[id] && (
                  <i className='asks' role='img' aria-label={marks[id]} />
                )}
              </button>
            ))}
          </nav>
          {onStage && project && (
            <BoardTools
              key={project}
              project={project}
              projects={trusted}
              canPause={tab === 'board'}
              onProject={chooseProject}
            />
          )}
        </header>
        {app.data && <NewVersion {...app.data} />}
        {account.isError && (
          <Problem
            text='Your sign-in could not be checked.'
            error={account.error}
            onRetry={account.refetch}
          />
        )}
        {tab === 'board' && project && (
          <Board
            key={project}
            project={project}
            selected={selected}
            onSelect={select}
            onSetup={() => openSetup(null)}
          />
        )}
        {tab === 'setup' && project && (
          <Setup
            key={project}
            project={project}
            open={routes[project]}
            selected={picked}
            onOpen={(route) => setRoutes({ ...routes, [project]: route })}
            onSelect={setPicked}
          />
        )}
        {tab === 'run' && project && <Jobs selected={job} onSelect={setJob} />}
        {tab === 'usage' && <Usage marked={marked} />}
        {onStage && !project && projects.isSuccess && (
          <div className='no-team'>
            <Mascot name='claude' pose='sleep' scale={3} />
            <h2>No projects yet</h2>
            <p>Agents work in a folder that you trust. Add one first.</p>
            <div className='buttons'>
              <button
                type='button'
                className='button'
                onClick={() => setTab('projects')}
              >
                Go to Projects
              </button>
            </div>
          </div>
        )}
        <Projects
          hidden={tab !== 'projects'}
          selected={side?.kind === 'project' ? side.path : side?.project}
          onOpen={openProject}
        />
        <History
          hidden={tab !== 'history'}
          selected={shownChat}
          onOpen={openChat}
        />
      </div>
      <Divider
        share={share}
        usual={usual}
        onMove={(next) => box.current?.style.setProperty('--side', `${next}%`)}
        onChange={hasChats ? setShare : setBoardShare}
      />
      <main className='side'>
        {tab === 'board' && project && view.kind === 'comms' && (
          <Comms
            key={project}
            project={project}
            selected={selected}
            hints={hints}
            onSelect={select}
            onChat={(chatId) => setView({ kind: 'chat', chatId })}
            onRun={({ agent, chatId }, ticket) =>
              setView({ kind: 'run', agent, chatId, ticket })
            }
            onChanges={(ticket) => setView({ kind: 'changes', ticket })}
            onEdit={(name) => openSetup({ kind: 'agent', name })}
          />
        )}
        {tab === 'board' && project && view.kind === 'chat' && (
          <Chat
            key={view.chatId}
            project={project}
            projectName={nameProject(project)}
            chatId={view.chatId}
            hints={hints}
            onStarted={() => {}}
            onProject={() => {
              openProject(project);
              setTab('projects');
            }}
            onBack={() => setView(COMMS)}
          />
        )}
        {tab === 'board' && project && view.kind === 'run' && (
          <RunChat
            key={view.chatId}
            project={project}
            agent={view.agent}
            chatId={view.chatId}
            ticket={view.ticket}
            onBack={() => setView(COMMS)}
          />
        )}
        {tab === 'board' && project && view.kind === 'changes' && (
          <Changes
            key={view.ticket}
            project={project}
            ticket={view.ticket}
            onBack={() => setView(COMMS)}
          />
        )}
        {tab === 'setup' && project && (
          <SetupSide
            key={project}
            project={project}
            open={routes[project]}
            selected={picked}
            dark={dark}
            onSelect={setPicked}
            onDark={setDark}
          />
        )}
        {tab === 'run' && project && (
          <JobSide key={project} project={project} onSelect={setJob} />
        )}
        {tab === 'usage' && <UsageSide marked={marked} onMark={setMarked} />}
        {hasChats && side?.kind === 'project' && (
          <ProjectDetail
            key={side.path}
            path={side.path}
            onChat={openChat}
            onRemoved={() => setChosen(null)}
          />
        )}
        {hasChats && side?.kind === 'chat' && (
          <Chat
            key={side.key}
            project={side.project}
            projectName={nameProject(side.project)}
            chatId={side.chatId}
            hints={hints}
            onStarted={(chatId) => nameChat(side.key, chatId)}
            onNewChat={() => openChat(side.project, null)}
            onProject={() => openProject(side.project)}
          />
        )}
        {hasChats && !side && projects.isSuccess && (
          <div className='nothing'>
            <Mascot name='claude' pose='sleep' scale={3} />
            <h2>No projects yet</h2>
            <p>Add a folder on the left, and Claude can start working in it.</p>
          </div>
        )}
      </main>
    </div>
  );
};
