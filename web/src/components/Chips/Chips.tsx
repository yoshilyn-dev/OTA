import { useState } from 'react';

const AT_ONCE = 12;

type Props<T extends string> = {
  label: string;
  options: { value: T; name: string }[];
  chosen: T[];
  onChange: (chosen: T[]) => void;
};

export const Chips = <T extends string>({
  label,
  options,
  chosen,
  onChange,
}: Props<T>) => {
  const [all, setAll] = useState(options.length <= AT_ONCE);
  const [first] = useState(chosen);
  const shown = all
    ? options
    : options.filter(
        ({ value }, index) =>
          index < AT_ONCE || chosen.includes(value) || first.includes(value)
      );

  const toggle = (value: T) =>
    onChange(
      chosen.includes(value)
        ? chosen.filter((one) => one !== value)
        : [...chosen, value]
    );

  return (
    <fieldset className='field'>
      <legend>{label}</legend>
      <div className='chips'>
        {shown.map(({ value, name }) => (
          <button
            key={value}
            type='button'
            className='chip'
            aria-pressed={chosen.includes(value)}
            onClick={() => toggle(value)}
          >
            {name}
          </button>
        ))}
        {shown.length < options.length && (
          <button type='button' className='link' onClick={() => setAll(true)}>
            {`Show all ${options.length}`}
          </button>
        )}
      </div>
    </fieldset>
  );
};
