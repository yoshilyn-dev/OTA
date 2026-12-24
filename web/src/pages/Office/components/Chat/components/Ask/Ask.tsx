import { useRef } from 'react';

import { PermissionAsk } from '../PermissionAsk/PermissionAsk';
import { PlanAsk } from '../PlanAsk/PlanAsk';
import { QuestionAsk } from '../QuestionAsk/QuestionAsk';

import { Problem } from '~/components/Problem/Problem';
import { useAnswerAsk } from '~/hooks/queries/chatQueries';
import type { AskSchema, RequestPayload } from '~shared/contract';

/** A second click on the last card must not answer the one that follows. */
const TOO_SOON = 500;

type Props = {
  ask: AskSchema;
  who?: string;
  more: number;
  onAnswered: () => void;
};

export const Ask = ({ ask, who = 'Claude', more, onAnswered }: Props) => {
  const answer = useAnswerAsk();
  const shownAt = useRef(performance.now());

  const send = (reply: Omit<RequestPayload<'answerAsk'>, 'askId'>) => {
    if (performance.now() - shownAt.current < TOO_SOON) return;
    answer.mutate({ askId: ask.id, ...reply });
    onAnswered();
  };

  return (
    <section className='ask' aria-label={`${who} needs your answer`}>
      <fieldset disabled={answer.isPending || answer.isSuccess}>
        {ask.kind === 'permission' && (
          <PermissionAsk ask={ask} who={who} onAnswer={send} />
        )}
        {ask.kind === 'question' && <QuestionAsk ask={ask} onAnswer={send} />}
        {ask.kind === 'plan' && <PlanAsk ask={ask} who={who} onAnswer={send} />}
      </fieldset>
      {more > 0 && <small>{`${more} more after this.`}</small>}
      {answer.isError && (
        <Problem text='Your answer did not arrive.' error={answer.error} />
      )}
    </section>
  );
};
