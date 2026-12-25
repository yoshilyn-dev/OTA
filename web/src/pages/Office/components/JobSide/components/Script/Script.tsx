import { useSteadyClicks } from '~/hooks/useSteadyClicks';

type Props = {
  name: string;
  does: string;
  isRunning: boolean;
  isDisabled: boolean;
  onClick: () => void;
};

export const Script = ({
  name,
  does,
  isRunning,
  isDisabled,
  onClick,
}: Props) => {
  const verb = isRunning ? 'Stop' : 'Start';
  const keepSteady = useSteadyClicks(verb);
  return (
    <li>
      <b>{name}</b>
      <code title={does}>{does}</code>
      <button
        type='button'
        className={isRunning ? 'button' : 'button line'}
        aria-label={`${verb} ${name}`}
        disabled={isDisabled}
        onClickCapture={keepSteady}
        onClick={onClick}
      >
        {verb}
      </button>
    </li>
  );
};
