import { useId } from 'react';

import { Remove } from '../Remove/Remove';
import { SavedText } from '../SavedText/SavedText';

import { Picker } from '~/components/Picker/Picker';
import { KIND_TEXT, NEW_STEP } from '~/constants/kinds';
import { changeKind } from '~/utils/changeKind';
import { moveStep } from '~/utils/moveStep';
import { removeStep } from '~/utils/removeStep';
import type { FlowSchema, StepSchema } from '~shared/board';
import { KINDS } from '~shared/steps';

const SHARE = {
  split: { name: 'Split', about: 'The one before says who gets what.' },
  turns: {
    name: 'Take turns',
    about: 'Whoever is free takes the next ticket.',
  },
};
const SHARES = ['split', 'turns'] as const;

type Props = {
  flow: FlowSchema;
  step: StepSchema;
  onFlow: (flow: FlowSchema) => void;
  onAllSettings: () => void;
};

export const StepPanel = ({ flow, step, onFlow, onAllSettings }: Props) => {
  const group = useId();
  const { steps, routes } = flow;
  const { id, name, kind, share } = step;
  const at = steps.indexOf(step);
  const counts = routes.map(
    ({ blocks }) => blocks.filter((block) => block.step === id).length
  );
  const used = counts.filter((count) => count > 0).length;
  const change = (changes: Partial<StepSchema>) =>
    onFlow({
      ...flow,
      steps: steps.map((one) => (one === step ? { ...one, ...changes } : one)),
    });
  const move = (by: -1 | 1) =>
    onFlow({ ...flow, steps: moveStep(steps, id, by) });

  return (
    <>
      <SavedText
        label='Name'
        isName
        isNew={name === NEW_STEP}
        max={30}
        value={name}
        onSave={(next) => change({ name: next })}
      />
      <p>A step is a column on your board, for all routes.</p>
      <div className='buttons'>
        <button
          type='button'
          className='button line'
          disabled={at === 0}
          onClick={() => move(-1)}
        >
          Move left
        </button>
        <button
          type='button'
          className='button line'
          disabled={at === steps.length - 1}
          onClick={() => move(1)}
        >
          Move right
        </button>
        <button type='button' className='button line' onClick={onAllSettings}>
          All settings
        </button>
      </div>
      <div className='field across'>
        <span>What happens there</span>
        <Picker
          label='What happens there'
          value={kind}
          options={KINDS.map((one) => ({ value: one, ...KIND_TEXT[one] }))}
          onChange={(next) => onFlow(changeKind(flow, id, next))}
        />
        <small>{`${KIND_TEXT[kind].about}.`}</small>
      </div>
      {counts.some((count) => count > 1) && (
        <fieldset className='field'>
          <legend>How they share the work</legend>
          {SHARES.map((one) => (
            <label key={one} className='tick'>
              <input
                type='radio'
                name={group}
                checked={share === one}
                onChange={() => change({ share: one })}
              />
              <span>{SHARE[one].name}</span>
            </label>
          ))}
          <small>{SHARE[share].about}</small>
        </fieldset>
      )}
      {steps.length > 1 ? (
        <Remove
          what='step'
          note={
            used
              ? `Its agents leave ${used === 1 ? '1 route' : `${used} routes`} and wait on the bench.`
              : 'No route uses it.'
          }
          onRemove={() => {
            onFlow(removeStep(flow, id));
            onAllSettings();
          }}
        />
      ) : (
        <p className='remove'>
          This is your last step, so it can’t be removed.
        </p>
      )}
    </>
  );
};
