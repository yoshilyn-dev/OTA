import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';

type Props = {
  label: string;
  who: string;
  onRefuse: (note?: string) => void;
};

export const Refuse = ({ label, who, onRefuse }: Props) => {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onRefuse(note.trim() || undefined);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) submit(event);
    if (event.key !== 'Escape') return;
    setOpen(false);
    button.current?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type='button'
        className='button line'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <form className='refuse' onSubmit={submit}>
          <textarea
            ref={field}
            aria-label={`Tell ${who} what to do instead`}
            placeholder={`Tell ${who} what to do instead. You can leave this empty.`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button type='submit' className='button'>
            Send
          </button>
        </form>
      )}
    </>
  );
};
