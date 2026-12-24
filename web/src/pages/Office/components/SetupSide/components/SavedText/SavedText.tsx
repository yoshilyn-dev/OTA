import { useEffect, useRef, useState } from 'react';

type Props = {
  label: string;
  value: string;
  max: number;
  /** A name is one line, big, and never empty. */
  isName?: boolean;
  /** Selects it, so you can type the real name at once. */
  isNew?: boolean;
  note?: string;
  placeholder?: string;
  onSave: (text: string) => void;
};

/** Saved when you leave it, not on each letter. */
export const SavedText = ({
  label,
  value,
  max,
  isName,
  isNew,
  note,
  placeholder,
  onSave,
}: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  const [before, setBefore] = useState(value);
  if (before !== value) {
    setBefore(value);
    setText(value);
  }
  useEffect(() => {
    if (isNew) input.current?.select();
  }, [isNew]);

  const save = () => {
    const next = text.trim() || (isName ? value : '');
    setText(next);
    if (next !== value) onSave(next);
  };

  if (isName) {
    return (
      <input
        ref={input}
        className='name'
        aria-label={label}
        maxLength={max}
        spellCheck={false}
        value={text}
        onChange={({ target }) => setText(target.value)}
        onBlur={save}
        onKeyDown={({ key, currentTarget }) => {
          if (key === 'Enter') currentTarget.blur();
        }}
      />
    );
  }
  return (
    <label className='field'>
      <span>{label}</span>
      <textarea
        className='short'
        rows={2}
        maxLength={max}
        placeholder={placeholder}
        value={text}
        onChange={({ target }) => setText(target.value)}
        onBlur={save}
      />
      {note && <small>{note}</small>}
    </label>
  );
};
