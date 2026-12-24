import { useState } from 'react';

import { useSteadyClicks } from '~/hooks/useSteadyClicks';

type Props = { disabled: boolean; onRemove: () => void };

export const Remove = ({ disabled, onRemove }: Props) => {
  const [sure, setSure] = useState(false);
  const keepSteady = useSteadyClicks(String(sure));

  return (
    <fieldset
      className='remove'
      disabled={disabled}
      onClickCapture={keepSteady}
    >
      {sure ? (
        <>
          <button type='button' className='button' onClick={onRemove}>
            Yes, remove it
          </button>
          <button
            type='button'
            className='button line'
            onClick={() => setSure(false)}
          >
            Keep it
          </button>
          <small>Its md file will be deleted.</small>
        </>
      ) : (
        <button
          type='button'
          className='button line'
          onClick={() => setSure(true)}
        >
          Remove this agent
        </button>
      )}
    </fieldset>
  );
};
