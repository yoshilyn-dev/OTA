import { useState } from 'react';

import { useSteadyClicks } from '~/hooks/useSteadyClicks';

type Props = {
  what: string;
  note: string;
  disabled?: boolean;
  onRemove: () => void;
};

export const Remove = ({ what, note, disabled, onRemove }: Props) => {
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
          <small>{note}</small>
        </>
      ) : (
        <button
          type='button'
          className='button line'
          onClick={() => setSure(true)}
        >
          {`Remove this ${what}`}
        </button>
      )}
    </fieldset>
  );
};
