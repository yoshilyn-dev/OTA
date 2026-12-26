import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Board } from './components/Board/Board';
import { BoardTools } from './components/BoardTools/BoardTools';
import { Changes } from './components/Changes/Changes';
import { Chat } from './components/Chat/Chat';
import { Comms } from './components/Comms/Comms';
import { Divider } from './components/Divider/Divider';
import { History } from './components/History/History';
import { Jobs, type ShownJob } from './components/Jobs/Jobs';
import { Jump } from './components/Jump/Jump';
import { NewVersion } from './components/NewVersion/NewVersion';
import { ProjectChanges } from './components/ProjectChanges/ProjectChanges';
import { ProjectDetail } from './components/ProjectDetail/ProjectDetail';
import { Projects } from './components/Projects/Projects';
import { Rail } from './components/Rail/Rail';
import { Replay } from './components/Replay/Replay';
import { RunChat } from './components/RunChat/RunChat';
import { Setup } from './components/Setup/Setup';
import { SetupSide } from './components/SetupSide/SetupSide';
import { SignIn } from './components/SignIn/SignIn';
import { type Talk, TalkTabs } from './components/TalkTabs/TalkTabs';
import { Usage } from './components/Usage/Usage';
import { UsageSide } from './components/UsageSide/UsageSide';

import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { TABS, type Tab } from '~/constants/tabs';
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
import { useShortcuts } from '~/hooks/useShortcuts';
import { useStored } from '~/hooks/useStored';
import { addOwnCommand, type OwnCommand } from '~/utils/addOwnCommand';
import type { Selected } from '~/utils/filterSaid';
import { isSameFolder } from '~/utils/isSameFolder';
import type { SetupSelected } from '~/utils/keepSelected';
import type { JumpRow } from '~/utils/listJumps';
import { nameFolder } from '~/utils/nameFolder';

const USUAL_SHARE = 46;
const USUAL_BOARD_SHARE = 28;
const MOST_HINTS = 60;

/** The key stays the same when a new chat gets its id. */
type OpenChat = { key: number; project: string; chatId: string | null };
type Side = { kind: 'project'; path: string } | ({ kind: 'chat' } & OpenChat);

type View =
  | { kind: 'comms' }
  | { kind: 'chat'; chatId: string }
  | { kind: 'run'; agent: string; chatId: string; ticket: number }
  | { kind: 'changes'; ticket: number }
  | { kind: 'replay'; ticket: number };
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
  const [talk, setTalk] = useState<Talk>('comms');
  const [view, setView] = useState<View>(COMMS);
  const [chat, setChat] = useState<OpenChat | null>(null);
  const [listed, setListed] = useState(true);
  const [picked, setPicked] = useState<SetupSelected>(null);
  const [routes, setRoutes] = useState<Record<string, string>>({});
  const [drawer, setDrawer] = useStored<boolean>('office-drawer');
  const [job, setJob] = useState<ShownJob>(null);
  const [commands, setCommands] = useState<OwnCommand[]>([]);
  const [marked, setMarked] = useState<string | null>(null);
  const [jumping, setJumping] = useState(false);
  const hadFocus = useRef<Element | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const chatCount = useRef(0);

  useEffect(
    () =>
      window.office.onOpenTicket(({ project, ticket }) => {
        setTab('board');
        setLastProject(project);
        setSelected({ kind: 'ticket', id: ticket });
        setTalk('comms');
        setView(COMMS);
        setPicked(null);
      }),
    [setLastProject]
  );

  const signedOut = account.data?.plan === null;
  const startJump = () => {
    hadFocus.current ??= document.activeElement;
    setJumping(true);
  };
  useEffect(() => {
    if (signedOut) setJumping(false);
  }, [signedOut]);
  // Runs after the new tab's own effects, and some of those take the focus.
  useEffect(() => {
    if (jumping) return;
    const had = hadFocus.current;
    hadFocus.current = null;
    if (had instanceof HTMLElement) had.focus({ preventScroll: true });
  }, [jumping]);

  const trusted = useMemo(
    () => projects.data?.filter((project) => project.trusted) ?? [],
    [projects.data]
  );
  const project =
    trusted.find(({ path }) => path === lastProject)?.path ?? trusted[0]?.path;
  const tab =
    chosenTab ?? (project || projects.isPending ? 'board' : 'projects');
  const hasTalk = tab === 'board' || tab === 'changes';
  const onStage = hasTalk || tab === 'setup';
  const onProjects = tab === 'projects';
  const usual = onProjects ? USUAL_SHARE : USUAL_BOARD_SHARE;
  const share = (onProjects ? storedShare : storedBoardShare) ?? usual;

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

  const showTalk = (next: Talk) => {
    if (!hasTalk) setTab('board');
    setTalk(next);
  };
  const showView = (next: View) => {
    setTalk('comms');
    setView(next);
  };
  const readChat = (project: string, chatId: string | null) => {
    setListed(false);
    if (chatId && chat?.chatId === chatId) return;
    chatCount.current += 1;
    setChat({ key: chatCount.current, project, chatId });
  };
  const showJob = (next: ShownJob) => {
    setJob(next);
    setDrawer(true);
  };

  const chooseProject = (path: string) => {
    setLastProject(path);
    setSelected(null);
    setView(COMMS);
    setPicked(null);
  };
  const select = (next: Selected) => {
    setSelected(next);
    showView(COMMS);
  };
  const openSetup = (next: SetupSelected) => {
    setPicked(next);
    setTab('setup');
  };
  const openJump = (row: JumpRow<Tab>) => {
    setJumping(false);
    if (row.kind === 'Ticket') {
      setTab('board');
      select({ kind: 'ticket', id: row.id });
      setPicked(null);
    } else if (row.kind === 'Chat') {
      readChat(row.project, row.id);
      showTalk('chats');
    } else if (row.kind === 'Project') {
      openProject(row.path);
      setTab('projects');
    } else if (row.kind === 'Command') {
      showJob({ kind: 'job', id: row.id });
      setTab('board');
    } else {
      setTab(row.id);
    }
  };

  useShortcuts({
    k: () => !signedOut && startJump(),
    j: () => {
      if (signedOut || jumping) return;
      setDrawer(tab !== 'board' || !drawer);
      setTab('board');
    },
    h: () => {
      if (signedOut || jumping) return;
      showTalk(talk === 'comms' ? 'chats' : 'comms');
    },
  });
  if (signedOut) return <SignIn />;

  const inTalk =
    talk === 'chats'
      ? !listed && chat?.chatId
      : view.kind === 'chat' && view.chatId;
  const inProjects = onProjects && side?.kind === 'chat' && side.chatId;
  const chatInView = hasTalk ? inTalk : inProjects;
  const isAsking =
    openChats.data?.some(({ id, asking }) => asking && id !== chatInView) ??
    false;
  const marks: Partial<Record<Tab, string | false>> = {
    board: boards.data?.some(({ yours }) => yours > 0) && 'An agent is waiting',
    projects: isAsking && 'Claude is waiting',
  };
  const hasComms = hasTalk && talk === 'comms';

  return (
    <div
      ref={box}
      className='office'
      style={{ '--side': `${share}%` } as CSSProperties}
    >
      <div className='board'>
        <Rail tab={tab} marks={marks} onTab={setTab} />
        <div className='middle'>
          <header className='board-head'>
            <h1>Office of The Agents</h1>
            {app.data && <small className='version'>{app.data.version}</small>}
            <button type='button' className='jump-button' onClick={startJump}>
              Jump to anything
              <kbd>Ctrl K</kbd>
            </button>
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
            <>
              <Board
                key={project}
                project={project}
                selected={hasComms ? selected : null}
                onSelect={select}
                onReplay={(ticket) => showView({ kind: 'replay', ticket })}
                onSetup={() => openSetup(null)}
              />
              <Jobs
                project={project}
                isOpen={drawer ?? false}
                shown={job}
                commands={commands}
                onOpen={setDrawer}
                onShow={showJob}
                onOwn={(command) =>
                  setCommands((now) => addOwnCommand(now, command))
                }
              />
            </>
          )}
          {tab === 'changes' && project && (
            <ProjectChanges key={project} project={project} />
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
            hidden={!onProjects}
            selected={side?.kind === 'project' ? side.path : side?.project}
            onOpen={openProject}
          />
        </div>
      </div>
      <Divider
        share={share}
        usual={usual}
        onMove={(next) => box.current?.style.setProperty('--side', `${next}%`)}
        onChange={onProjects ? setShare : setBoardShare}
      />
      <main className='side'>
        <div className='talk' hidden={!hasTalk}>
          <TalkTabs talk={talk} isAsking={isAsking} onTalk={setTalk} />
          <History
            hidden={talk !== 'chats' || !listed}
            selected={chat?.chatId ?? null}
            onOpen={readChat}
          />
          {hasTalk && talk === 'chats' && !listed && chat && (
            <Chat
              key={chat.key}
              project={chat.project}
              projectName={nameProject(chat.project)}
              chatId={chat.chatId}
              hints={hints}
              onStarted={(chatId) =>
                setChat((now) =>
                  now?.key === chat.key ? { ...now, chatId } : now
                )
              }
              onNewChat={() => readChat(chat.project, null)}
              onProject={() => {
                openProject(chat.project);
                setTab('projects');
              }}
              onList={() => setListed(true)}
            />
          )}
          {hasComms && project && view.kind === 'comms' && (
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
          {hasComms && project && view.kind === 'chat' && (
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
          {hasComms && project && view.kind === 'run' && (
            <RunChat
              key={view.chatId}
              project={project}
              agent={view.agent}
              chatId={view.chatId}
              ticket={view.ticket}
              onBack={() => setView(COMMS)}
            />
          )}
          {hasComms && project && view.kind === 'changes' && (
            <Changes
              key={view.ticket}
              project={project}
              ticket={view.ticket}
              onBack={() => setView(COMMS)}
            />
          )}
          {hasComms && project && view.kind === 'replay' && (
            <Replay
              key={view.ticket}
              project={project}
              ticket={view.ticket}
              onBack={() => setView(COMMS)}
            />
          )}
        </div>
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
        {tab === 'usage' && <UsageSide marked={marked} onMark={setMarked} />}
        {onProjects && side?.kind === 'project' && (
          <ProjectDetail
            key={side.path}
            path={side.path}
            onChat={openChat}
            onRemoved={() => setChosen(null)}
          />
        )}
        {onProjects && side?.kind === 'chat' && (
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
        {onProjects && !side && projects.isSuccess && (
          <div className='nothing'>
            <Mascot name='claude' pose='sleep' scale={3} />
            <h2>No projects yet</h2>
            <p>Add a folder on the left, and Claude can start working in it.</p>
          </div>
        )}
      </main>
      {jumping && (
        <Jump
          project={project}
          pages={TABS}
          onOpen={openJump}
          onClose={() => setJumping(false)}
        />
      )}
    </div>
  );
};
