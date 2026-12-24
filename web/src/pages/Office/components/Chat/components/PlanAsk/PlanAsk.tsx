import { Refuse } from '../Refuse/Refuse';

import { Markdown } from '~/components/Markdown/Markdown';
import type { AskSchema, RequestPayload } from '~shared/contract';

type Props = {
  ask: Extract<AskSchema, { kind: 'plan' }>;
  who: string;
  onAnswer: (answer: Omit<RequestPayload<'answerAsk'>, 'askId'>) => void;
};

export const PlanAsk = ({ ask, who, onAnswer }: Props) => (
  <>
    <h3>{`${who} has a plan`}</h3>
    <Markdown text={ask.plan} />
    <div className='buttons'>
      <button
        type='button'
        className='button'
        onClick={() => onAnswer({ choice: 'once' })}
      >
        Start working
      </button>
      <Refuse
        label='Keep planning'
        who={who}
        onRefuse={(note) => onAnswer({ choice: 'no', note })}
      />
    </div>
  </>
);
