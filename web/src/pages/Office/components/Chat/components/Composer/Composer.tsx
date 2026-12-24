import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useId,
  useRef,
  useState,
} from 'react';

import { useDraft } from '../../hooks/useDraft';
import { useFileDrop } from '../../hooks/useFileDrop';
import { CommandMenu } from '../CommandMenu/CommandMenu';
import { Pictures } from '../Pictures/Pictures';
import { Status } from '../Status/Status';

import { EffortBar } from '~/components/EffortBar/EffortBar';
import { MicButton } from '~/components/MicButton/MicButton';
import { Picker } from '~/components/Picker/Picker';
import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { Problem } from '~/components/Problem/Problem';
import { EFFORT_TEXT } from '~/constants/efforts';
import { useModelsQuery } from '~/hooks/queries/accountQueries';
import {
  useCommandsQuery,
  useSetChatModel,
  useSetChatPlan,
  useStopChat,
} from '~/hooks/queries/chatQueries';
import { useHoldToTalk } from '~/hooks/useHoldToTalk';
import { useSpeech } from '~/hooks/useSpeech';
import { useStored } from '~/hooks/useStored';
import { checkPicture } from '~/utils/checkPicture';
import { explainError } from '~/utils/explainError';
import { filterCommands } from '~/utils/filterCommands';
import { fitHow } from '~/utils/fitHow';
import { putBack } from '~/utils/putBack';
import { EMPTY_DRAFT, type Picture } from '~/utils/readDrafts';
import { readPicture } from '~/utils/readPicture';
import type {
  CommandSchema,
  HowSchema,
  RequestPayload,
} from '~shared/contract';

type Props = {
  chatId: string | null;
  project: string;
  hints: string[];
  input: RefObject<HTMLTextAreaElement>;
  isOpen: boolean;
  busy: boolean;
  plan: boolean;
  pose: 'idle' | 'work' | 'ask' | 'sleep';
  answered: boolean;
  ready: boolean;
  onSend: (
    message: Omit<RequestPayload<'sendMessage'>, 'chatId'>
  ) => Promise<void>;
};

export const Composer = ({
  chatId,
  project,
  hints,
  input,
  isOpen,
  busy,
  plan: chatPlan,
  pose,
  answered,
  ready,
  onSend,
}: Props) => {
  const [draft, change] = useDraft(chatId ?? `new ${project}`);
  const { text, pictures, problem } = draft;
  const setProblem = (problem: string) => change({ problem });
  const report = (error: unknown) => setProblem(explainError(error));

  const models = useModelsQuery();
  const [lastHow, setLastHow] = useStored<HowSchema>('office-how');
  const wantedHow = draft.how ?? lastHow;
  const how = models.data ? fitHow(wantedHow, models.data) : wantedHow;
  const model = models.data?.models.find(({ id }) => id === how?.model);
  const plan = draft.plan ?? chatPlan;
  const setModel = useSetChatModel();
  const setPlan = useSetChatPlan();
  const stop = useStopChat();

  const chooseHow = (next: Partial<HowSchema>) => {
    if (!models.data || !how) return;
    const chosen = fitHow({ ...how, ...next }, models.data);
    change({ how: chosen });
    setLastHow(chosen);
    if (chatId && isOpen) {
      setModel.mutate({ chatId, ...chosen }, { onError: report });
    }
  };
  const togglePlan = () => {
    if (chatId && isOpen) {
      change({ plan: null });
      setPlan.mutate({ chatId, plan: !plan }, { onError: report });
    } else change({ plan: !plan });
  };

  const speech = useSpeech({ hints, text, onText: (text) => change({ text }) });
  const listening = speech.state === 'on';
  const finishTalking = async () => {
    await speech.stop();
    input.current?.focus();
  };
  useHoldToTalk(speech.start, finishTalking);

  const files = useRef<HTMLInputElement>(null);
  const addPictures = async (chosen: File[]) => {
    setProblem('');
    let count = pictures.length;
    for (const file of chosen) {
      const checked = checkPicture(file, count);
      if ('problem' in checked) {
        setProblem(checked.problem);
        continue;
      }
      count += 1;
      try {
        const data = await readPicture(file);
        const id = crypto.randomUUID();
        const picture: Picture = { id, name: file.name, data, ...checked };
        change((now) => ({ pictures: [...now.pictures, picture] }));
      } catch (error) {
        report(error);
      }
    }
  };
  const dropping = useFileDrop((dropped) => addPictures([...dropped]));
  const handlePaste = (event: ClipboardEvent) => {
    const { files, types } = event.clipboardData;
    // Word and Excel add a picture of the text you copied. You want the text.
    if (!files.length || types.includes('text/plain')) return;
    event.preventDefault();
    addPictures([...files]);
  };

  const menuId = useId();
  const [active, setActive] = useState(0);
  const [menuClosed, setMenuClosed] = useState(false);
  const commands = useCommandsQuery(project, text.startsWith('/'));
  const matches = menuClosed ? [] : filterCommands(commands.data ?? [], text);
  const fillIn = (command: CommandSchema | undefined) =>
    command && change({ text: `/${command.name} ` });
  const handleMenuKey = (event: KeyboardEvent) => {
    const last = matches.length - 1;
    const actions: Record<string, () => void> = {
      ArrowDown: () => setActive(active === last ? 0 : active + 1),
      ArrowUp: () => setActive(active === 0 ? last : active - 1),
      Enter: () => fillIn(matches[active]),
      Tab: () => fillIn(matches[active]),
      Escape: () => setMenuClosed(true),
    };
    const action = event.shiftKey ? undefined : actions[event.key];
    if (!action) return false;
    event.preventDefault();
    action();
    return true;
  };

  const canSend =
    ready &&
    how !== null &&
    speech.state === 'off' &&
    (text.trim() !== '' || pictures.length > 0);
  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend) return;
    change({ ...EMPTY_DRAFT, how });
    const images = pictures.map(({ type, data }) => ({ type, data }));
    try {
      await onSend({ text: text.trim(), images, plan, ...how });
    } catch (error) {
      report(error);
      change((now) => ({ ...putBack({ text, pictures }, now), plan, how }));
    }
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (matches.length && handleMenuKey(event)) return;
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    submit();
  };

  const placeholder = chatId ? 'Message Claude' : 'What should Claude do?';

  return (
    <div className='composer-area'>
      {models.isError && (
        <Problem
          text='The models could not be loaded.'
          error={models.error}
          onRetry={models.refetch}
        />
      )}
      {commands.isError && text.startsWith('/') && (
        <Problem
          text='The commands could not be loaded.'
          error={commands.error}
          onRetry={commands.refetch}
        />
      )}
      {(problem || speech.error) && <Problem text={problem || speech.error} />}
      <Status
        pose={listening ? 'listen' : pose}
        answered={answered}
        onStop={
          busy && chatId
            ? () => {
                stop.mutate(chatId, { onError: report });
                input.current?.focus();
              }
            : undefined
        }
      />
      <form
        className={`composer${dropping ? ' dropping' : ''}`}
        onSubmit={submit}
      >
        {matches.length > 0 && (
          <CommandMenu
            id={menuId}
            commands={matches}
            active={active}
            onActive={setActive}
            onChoose={fillIn}
          />
        )}
        {pictures.length > 0 && (
          <Pictures
            pictures={pictures}
            onRemove={(id) => {
              change({ pictures: pictures.filter((one) => one.id !== id) });
              input.current?.focus();
            }}
          />
        )}
        <textarea
          ref={input}
          rows={1}
          aria-label='Message'
          aria-autocomplete='list'
          aria-controls={matches.length ? menuId : undefined}
          aria-activedescendant={
            matches.length ? `${menuId}-${active}` : undefined
          }
          placeholder={
            dropping
              ? 'Drop pictures here'
              : listening
                ? 'Say what you need'
                : placeholder
          }
          value={text}
          readOnly={speech.state !== 'off'}
          onChange={(event) => {
            change({ text: event.target.value });
            setActive(0);
            setMenuClosed(false);
          }}
          onBlur={() => setMenuClosed(true)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
        />
        <div className='composer-row'>
          <div>
            {models.data && how && (
              <Picker
                label='Model and effort'
                opens='up'
                value={how.model}
                face={
                  model?.efforts.length
                    ? `${model.name}, ${EFFORT_TEXT[how.effort].name}`
                    : model?.name
                }
                options={models.data.models.map(({ id, name, about }) => ({
                  value: id,
                  name,
                  about,
                }))}
                onChange={(next) => chooseHow({ model: next })}
                footer={
                  model?.efforts.length ? (
                    <>
                      <span>Effort</span>
                      <EffortBar
                        value={how.effort}
                        levels={model.efforts}
                        onChange={(effort) => chooseHow({ effort })}
                      />
                    </>
                  ) : undefined
                }
              />
            )}
            <button
              type='button'
              className='toggle'
              aria-pressed={plan}
              title='Claude makes a plan and asks you before it changes anything'
              onClick={togglePlan}
            >
              Plan first
            </button>
          </div>
          <div>
            <input
              ref={files}
              type='file'
              accept='image/png,image/jpeg,image/gif,image/webp'
              multiple
              hidden
              onChange={(event) => {
                addPictures([...(event.target.files ?? [])]);
                event.target.value = '';
              }}
            />
            <button
              type='button'
              className='round'
              aria-label='Add pictures'
              title='Add pictures (or paste them)'
              onClick={() => files.current?.click()}
            >
              <PixelIcon name='picture' />
            </button>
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
