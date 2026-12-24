import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useState,
} from 'react';

import { useDraft } from '../../../Chat/hooks/useDraft';

import { MascotPicture } from '~/components/MascotPicture/MascotPicture';
import { MicButton } from '~/components/MicButton/MicButton';
import { Picker } from '~/components/Picker/Picker';
import { Problem } from '~/components/Problem/Problem';
import { useModelsQuery } from '~/hooks/queries/accountQueries';
import {
  useCreateTicket,
  useMessageTicket,
} from '~/hooks/queries/boardQueries';
import { useStartChat } from '~/hooks/queries/chatQueries';
import { useHoldToTalk } from '~/hooks/useHoldToTalk';
import { useSpeech } from '~/hooks/useSpeech';
import { useStored } from '~/hooks/useStored';
import { chooseMascot } from '~/utils/chooseMascot';
import { chooseRequest } from '~/utils/chooseRequest';
import { explainError } from '~/utils/explainError';
import type { Selected } from '~/utils/filterSaid';
import { CLAUDE, findReceiver } from '~/utils/findReceiver';
import { findTicketOf } from '~/utils/findTicketOf';
import { fitHow } from '~/utils/fitHow';
import { howOfAgent } from '~/utils/howOfAgent';
import { isWaitingForYou } from '~/utils/isWaitingForYou';
import { listChoices } from '~/utils/listChoices';
import { listCrew } from '~/utils/listCrew';
import { putBack } from '~/utils/putBack';
import { EMPTY_DRAFT } from '~/utils/readDrafts';
import type { BoardSchema, SetupSchema } from '~shared/board';
import type { HowSchema } from '~shared/contract';
import { nameAgent } from '~shared/nameAgent';

type Props = {
  project: string;
  board: BoardSchema;
  setup: SetupSchema;
  selected: Selected;
  hints: string[];
  input: RefObject<HTMLTextAreaElement>;
  onChat: (chatId: string) => void;
  onShowAll: () => void;
};

export const Say = ({
  project,
  board,
  setup,
  selected,
  hints,
  input,
  onChat,
  onShowAll,
}: Props) => {
  const { flow, agents } = setup;
  const [draft, change] = useDraft(`board ${project}`);
  const { text, problem } = draft;
  const usual = findReceiver(selected, board, flow);
  const turn = `${usual} ${isWaitingForYou(usual, board)}`;
  const [picked, setPicked] = useState(text ? { to: usual, turn } : null);
  const [way, setWay] = useState<string | null>(null);
  const [before, setBefore] = useState(selected);
  if (before !== selected) {
    setBefore(selected);
    setPicked(null);
    setWay(null);
  }
  const to = picked && (text || picked.turn === turn) ? picked.to : usual;
  const request = chooseRequest(to, selected, board, flow);
  const choices = request.kind === 'ticket' ? listChoices(flow) : [];
  const choice = choices.find(({ value }) => value === way) ?? choices[0];
  const starts = choice?.starts ?? [to];

  const models = useModelsQuery();
  const [lastHow] = useStored<HowSchema>('office-how');
  const createTicket = useCreateTicket();
  const messageTicket = useMessageTicket();
  const startChat = useStartChat();

  const write = (next: string) => {
    change({ text: next, problem: EMPTY_DRAFT.problem });
    setPicked({ to, turn });
  };
  const speech = useSpeech({ hints, text, onText: write });
  const listening = speech.state === 'on';
  const finishTalking = async () => {
    await speech.stop();
    input.current?.focus();
  };
  useHoldToTalk(speech.start, finishTalking);

  useEffect(() => {
    if (selected?.kind === 'agent') {
      input.current?.focus({ preventScroll: true });
    }
  }, [selected, input]);

  const sendAs = async (words: string) => {
    if (request.kind === 'ticket') {
      const { route, agent } = choice ?? {};
      await createTicket.mutateAsync({ project, text: words, route, agent });
      setWay(null);
    } else if (request.kind === 'message') {
      const { ticket } = request;
      await messageTicket.mutateAsync({ project, ticket, text: words });
    } else if (models.data) {
      const agent = agents.find(({ name }) => name === to);
      const how = fitHow(lastHow, models.data);
      const { chatId } = await startChat.mutateAsync({
        project,
        text: words,
        images: [],
        plan: false,
        ...howOfAgent(agent, how, models.data.models),
        ...(to !== CLAUDE && { agent: to }),
      });
      onChat(chatId);
    }
  };

  const needsModel = request.kind === 'chat' && !models.data;
  const canSend = text.trim() !== '' && speech.state === 'off' && !needsModel;
  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    const words = text.trim();
    change(EMPTY_DRAFT);
    try {
      await sendAs(words);
    } catch (error) {
      setPicked({ to, turn });
      change((now) => ({
        ...putBack({ text: words, pictures: [] }, now),
        problem: explainError(error),
      }));
    }
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && selected) onShowAll();
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    submit();
  };

  const describe = (agent: string) => {
    if (isWaitingForYou(agent, board)) return 'Waiting for you';
    const ticket = findTicketOf(agent, board);
    return ticket ? `Working on ${ticket.title}` : 'Free';
  };
  const crew = [...new Set([...listCrew(flow), to])].filter(
    (agent) => agent !== CLAUDE
  );
  const options = [
    ...crew.map((agent) => ({
      value: agent,
      name: nameAgent(agent),
      about: describe(agent),
      icon: <MascotPicture name={chooseMascot(agent, flow)} scale={1} />,
    })),
    {
      value: CLAUDE,
      name: 'Claude',
      about: 'A plain chat, no ticket',
      icon: <MascotPicture name='claude' scale={1} />,
    },
  ];

  const name = to === CLAUDE ? 'Claude' : nameAgent(to);
  const placeholder =
    request.kind === 'ticket'
      ? 'Say what you want. It becomes a ticket.'
      : request.kind === 'message' && isWaitingForYou(to, board)
        ? 'Type your own answer'
        : `Message ${name}`;

  return (
    <div className='composer-area say'>
      {needsModel && models.isError && (
        <Problem
          text='The models could not be loaded.'
          error={models.error}
          onRetry={models.refetch}
        />
      )}
      {(problem || speech.error) && <Problem text={problem || speech.error} />}
      <form className='composer' onSubmit={submit}>
        <div className='say-to'>
          <span aria-hidden='true'>To</span>
          <Picker
            label='To'
            opens='up'
            value={starts[0] ?? to}
            face={starts.length > 1 ? 'Whoever is free' : undefined}
            options={options}
            onChange={(next) => {
              setPicked({ to: next, turn });
              setWay(null);
              input.current?.focus();
            }}
          />
          {choice && (
            <>
              <span aria-hidden='true'>Route</span>
              <Picker
                label='Route'
                opens='up'
                value={choice.value}
                // To names the agent already.
                face={choices.find(({ value }) => value === choice.route)?.name}
                options={choices}
                onChange={(next) => {
                  setWay(next);
                  input.current?.focus();
                }}
              />
            </>
          )}
        </div>
        <textarea
          ref={input}
          rows={1}
          aria-label='Message'
          placeholder={listening ? 'Say what you need' : placeholder}
          value={text}
          readOnly={speech.state !== 'off'}
          onChange={(event) => write(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className='composer-row'>
          <div />
          <div>
            <MicButton
              listening={listening}
              loudness={speech.loudness}
              onToggle={listening ? finishTalking : speech.start}
            />
            <button type='submit' className='button' disabled={!canSend}>
              Send
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
