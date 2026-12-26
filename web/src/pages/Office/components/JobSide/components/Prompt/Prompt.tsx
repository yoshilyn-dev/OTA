import { type FormEvent, type KeyboardEvent, useState } from 'react';

import type { OwnCommand } from '~/utils/addOwnCommand';
import { recallCommand } from '~/utils/recallCommand';

type Props = {
  folder: string;
  text: string;
  commands: OwnCommand[];
  onText: (text: string) => void;
  onRun: () => void;
  /** Only there while something can be stopped. */
  onStop?: () => void;
};

const NOT_BACK = { back: 0, typed: '' };

export const Prompt = ({
  folder,
  text,
  commands,
  onText,
  onRun,
  onStop,
}: Props) => {
  const [recalled, setRecalled] = useState(NOT_BACK);

  const write = (next: string) => {
    setRecalled(NOT_BACK);
    onText(next);
  };
  const recall = (step: 1 | -1) => {
    const line = recallCommand(commands, { text, ...recalled }, step);
    setRecalled({ back: line.back, typed: line.typed });
    onText(line.text);
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setRecalled(NOT_BACK);
    onRun();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key, ctrlKey, altKey, shiftKey, metaKey } = event;
    if (altKey || shiftKey || metaKey || event.nativeEvent.isComposing) return;
    if (!ctrlKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
      event.preventDefault();
      recall(key === 'ArrowUp' ? 1 : -1);
    }
    if (ctrlKey && key.toLowerCase() === 'c') {
      const { selectionStart, selectionEnd } = event.currentTarget;
      // Selected text is copied, as in the terminal of Windows.
      if (selectionStart !== selectionEnd) return;
      event.preventDefault();
      if (event.repeat) return;
      if (onStop) onStop();
      else write('');
    }
  };

  return (
    <form className='field' onSubmit={handleSubmit}>
      <label htmlFor='own-command'>Your own command</label>
      <label className='own-command'>
        <span>{folder}</span>
        <b>$</b>
        <input
          id='own-command'
          value={text}
          placeholder='npm install'
          autoComplete='off'
          spellCheck={false}
          onChange={({ target }) => write(target.value)}
          onKeyDown={handleKeyDown}
        />
      </label>
      <small>You can’t answer it when it asks something.</small>
    </form>
  );
};
