import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { useContinueBoard } from '~/hooks/queries/boardQueries';
import { useStored } from '~/hooks/useStored';
import { describeLimit } from '~/utils/describeLimit';
import { formatUntil } from '~/utils/formatUntil';
import type { LimitSchema } from '~shared/board';
import { isResting } from '~shared/isResting';

type Props = {
  project: string;
  limit: LimitSchema;
  pauseAt: number;
  waiting: number;
};

export const LimitNote = ({ project, limit, pauseAt, waiting }: Props) => {
  const { state, until } = limit;
  const goOn = useContinueBoard();
  // Kept until the limit starts over, so each of them pops up once.
  const [seen, setSeen] =
    useStored<Partial<Record<LimitSchema['state'], number>>>('office-limit');
  const isSeen = state === 'past' || (seen?.[state] ?? 0) > Date.now();
  const rests = isResting(limit);
  const time = formatUntil(until, Date.now());
  const { title, more, line } = describeLimit(limit, pauseAt, waiting, time);

  const remember = () => setSeen({ ...seen, [state]: until });
  const problem = goOn.isError && (
    <Problem text='It could not go on.' error={goOn.error} />
  );
  const goOnButton = state === 'resting' && (
    <button
      type='button'
      className='button'
      disabled={goOn.isPending}
      onClick={() => {
        remember();
        goOn.mutate({ project });
      }}
    >
      Continue anyway
    </button>
  );

  if (isSeen) {
    return (
      <div className={rests ? 'rest bar' : 'rest'}>
        <p role='status'>{line}</p>
        {goOnButton}
        {problem}
      </div>
    );
  }
  return (
    <div className='limit-pop'>
      <div className='limit-card'>
        <Mascot name='claude' pose={rests ? 'sleep' : 'idle'} />
        <div>
          <div role='alert'>
            <h2>{title}</h2>
            <p>{more}</p>
          </div>
          <div className='buttons'>
            {goOnButton}
            <button
              type='button'
              className={goOnButton ? 'button line' : 'button'}
              onClick={remember}
            >
              {goOnButton ? `Wait until ${time}` : 'Okay'}
            </button>
          </div>
          {goOnButton && (
            <small>
              At 100% Claude itself stops, also in the terminal, until {time}.
            </small>
          )}
          {problem}
        </div>
      </div>
    </div>
  );
};
