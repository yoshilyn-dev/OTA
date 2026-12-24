type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  show?: (value: number) => string;
  onChange: (value: number) => void;
};

export const Amount = ({
  label,
  value,
  min,
  max,
  step = 1,
  show = String,
  onChange,
}: Props) => (
  <fieldset className='amount' aria-label={label}>
    <button
      type='button'
      aria-label='Less'
      disabled={value <= min}
      onClick={() => onChange(Math.max(min, value - step))}
    >
      −
    </button>
    <b aria-live='polite'>{show(value)}</b>
    <button
      type='button'
      aria-label='More'
      disabled={value >= max}
      onClick={() => onChange(Math.min(max, value + step))}
    >
      +
    </button>
  </fieldset>
);
