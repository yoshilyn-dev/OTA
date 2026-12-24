import { useId } from 'react';

import { joinWords } from '~/utils/joinWords';
import type { FlowSchema, StepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

const SHARE = {
  split: { name: 'Split', about: 'Each takes a part.' },
  turns: {
    name: 'Take turns',
    about: 'Whoever is free takes the next ticket.',
  },
};
const SHARES = ['split', 'turns'] as const;

const canAskAfter = (step: StepSchema) =>
  step === 'spec' || step === 'todo' || step === 'doing';

type Props = {
  step: StepSchema;
  agents: string[];
  flow: FlowSchema;
  copies: boolean;
  onChange: (changes: Partial<FlowSchema>) => void;
};

export const StepCard = ({ step, agents, flow, copies, onChange }: Props) => {
  const name = useId();
  if (step === 'done') {
    return (
      <div className='step-card'>
        <strong>{copies ? 'Merge the work' : 'Nothing to merge'}</strong>
        <p>
          {copies
            ? 'Always asks you first.'
            : 'Agents change the folder itself, because it has no git or no commit yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`step-card${agents.length ? ' has' : ''}`} data-step={step}>
      <strong>
        {agents.length ? joinWords(agents.map(nameAgent)) : 'Nobody yet'}
      </strong>
      {!agents.length && (
        <p>
          {step === 'doing'
            ? 'Somebody has to build. Drag an agent here.'
            : 'Tickets skip this step.'}
        </p>
      )}
      {step === 'doing' && agents.length > 1 && (
        <fieldset className='share'>
          <legend className='unseen'>How they share the work</legend>
          {SHARES.map((share) => (
            <label key={share} className='tick'>
              <input
                type='radio'
                name={name}
                checked={flow.share === share}
                onChange={() => onChange({ share })}
              />
              <span>{SHARE[share].name}</span>
            </label>
          ))}
          <p>{SHARE[flow.share].about}</p>
        </fieldset>
      )}
      {agents.length > 0 && canAskAfter(step) && (
        <label className='tick'>
          <input
            type='checkbox'
            checked={flow.askAfter.includes(step)}
            onChange={({ target }) =>
              onChange({
                askAfter: target.checked
                  ? [...flow.askAfter, step]
                  : flow.askAfter.filter((one) => one !== step),
              })
            }
          />
          <span>Ask me before the next step</span>
        </label>
      )}
    </div>
  );
};
