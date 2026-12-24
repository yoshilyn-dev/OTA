import { Refuse } from '../Refuse/Refuse';

import type { AskSchema, RequestPayload } from '~shared/contract';

type Props = {
  ask: Extract<AskSchema, { kind: 'permission' }>;
  who: string;
  onAnswer: (answer: Omit<RequestPayload<'answerAsk'>, 'askId'>) => void;
};

export const PermissionAsk = ({ ask, who, onAnswer }: Props) => (
  <>
    <h3>{ask.title}</h3>
    {ask.about && <p>{ask.about}</p>}
    <section
      className='exactly'
      aria-label='Exactly what will happen'
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to be able to scroll it
      tabIndex={0}
    >
      <pre>{ask.detail}</pre>
    </section>
    <div className='buttons'>
      <button
        type='button'
        className='button'
        onClick={() => onAnswer({ choice: 'once' })}
      >
        Allow once
      </button>
      {ask.always && (
        <button
          type='button'
          className='button line'
          aria-describedby={`${ask.id}-always`}
          onClick={() => onAnswer({ choice: 'always' })}
        >
          Always allow
        </button>
      )}
      <Refuse
        label='No'
        who={who}
        onRefuse={(note) => onAnswer({ choice: 'no', note })}
      />
    </div>
    {ask.always && (
      <small id={`${ask.id}-always`}>
        {`Always allow means, from now on: ${ask.always}`}
      </small>
    )}
  </>
);
