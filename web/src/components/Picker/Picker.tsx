import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { findByTyping } from '~/utils/findByTyping';

const GAP = 8;
const EDGE = 10;
/** The widest the menu gets, also in the styles. */
const WIDTH = 356;
const TYPING_PAUSE = 700;

type PickerOption<T extends string> = {
  value: T;
  name: string;
  about?: string;
  icon?: ReactNode;
};

type Props<T extends string> = {
  label: string;
  value: T;
  options: PickerOption<T>[];
  onChange: (value: T) => void;
  face?: string;
  footer?: ReactNode;
  opens?: 'up' | 'down';
  onBoard?: boolean;
};

type Place = Pick<
  CSSProperties,
  'left' | 'right' | 'top' | 'bottom' | 'maxHeight'
>;

export const Picker = <T extends string>({
  label,
  value,
  options,
  onChange,
  face,
  footer,
  opens = 'down',
  onBoard,
}: Props<T>) => {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const typing = useRef({ text: '', at: 0 });
  const [place, setPlace] = useState<Place | null>(null);
  const [active, setActive] = useState(0);
  const open = place !== null;
  const chosen = options.find((option) => option.value === value);

  const show = () => {
    if (!button.current) return;
    const at = button.current.getBoundingClientRect();
    const offset = opens === 'up' ? innerHeight - at.top : at.bottom;
    setPlace({
      ...(onBoard
        ? {
            right: Math.min(innerWidth - at.right, innerWidth - WIDTH - EDGE),
          }
        : { left: Math.min(at.left, innerWidth - WIDTH - EDGE) }),
      [opens === 'up' ? 'bottom' : 'top']: offset + GAP,
      maxHeight: innerHeight - offset - GAP - EDGE,
    });
    const index = options.findIndex((option) => option.value === value);
    setActive(Math.max(0, index));
  };
  const close = () => {
    setPlace(null);
    button.current?.focus({ preventScroll: true });
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    setActive(index);
    if (option.value !== value) onChange(option.value);
    if (!footer) close();
  };

  useLayoutEffect(() => {
    if (!open) return;
    menu.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => {
      const target = event.target as Node;
      const inside =
        menu.current?.contains(target) || button.current?.contains(target);
      if (!inside) setPlace(null);
    };
    const shut = () => setPlace(null);
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPlace(null);
      button.current?.focus({ preventScroll: true });
    };
    addEventListener('pointerdown', leave, true);
    addEventListener('focusin', leave);
    addEventListener('keydown', handleEscape);
    addEventListener('resize', shut);
    return () => {
      removeEventListener('pointerdown', leave, true);
      removeEventListener('focusin', leave);
      removeEventListener('keydown', handleEscape);
      removeEventListener('resize', shut);
    };
  }, [open]);

  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(options.length - 1, index));
    setActive(next);
    document
      .getElementById(`${id}-${next}`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  const jumpTo = (key: string) => {
    const now = performance.now();
    const fresh = now - typing.current.at > TYPING_PAUSE;
    const text = fresh ? key : typing.current.text + key;
    typing.current = { text, at: now };
    const names = options.map((option) => option.name);
    moveTo(findByTyping(names, text, active));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    // Ctrl+Space means talk, not open.
    if (event.ctrlKey || event.metaKey) return;
    if (!open) {
      if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) return;
      event.preventDefault();
      show();
      return;
    }
    if (key === 'Tab') {
      const extra = menu.current?.querySelector<HTMLElement>('[tabindex="0"]');
      if (!extra || event.shiftKey) return setPlace(null);
      event.preventDefault();
      extra.focus();
      return;
    }
    const moves: Record<string, () => void> = {
      ArrowDown: () => moveTo(active + 1),
      ArrowUp: () => moveTo(active - 1),
      Home: () => moveTo(0),
      End: () => moveTo(options.length - 1),
      Enter: () => {
        choose(active);
        close();
      },
      ' ': () => choose(active),
    };
    const move = moves[key];
    if (move) move();
    else if (key.length === 1) jumpTo(key);
    else return;
    event.preventDefault();
  };

  const handleMenuKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    close();
  };

  return (
    <>
      <button
        ref={button}
        type='button'
        className='picker'
        role='combobox'
        aria-haspopup='listbox'
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-label={`${label}: ${face ?? chosen?.name ?? ''}`}
        onClick={() => (open ? setPlace(null) : show())}
        onKeyDown={handleKeyDown}
      >
        {chosen?.icon}
        <span>{face ?? chosen?.name}</span>
        <i className='picker-arrow' aria-hidden='true' />
      </button>
      {open &&
        createPortal(
          // biome-ignore lint/a11y/noStaticElementInteractions: only listens for the keys that close it
          <div
            ref={menu}
            className={`menu picker-menu ${opens}`}
            style={place}
            onKeyDown={handleMenuKeyDown}
          >
            <div
              id={`${id}-list`}
              role='listbox'
              aria-label={label}
              onMouseDown={(event) => event.preventDefault()}
            >
              {options.map((option, index) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: the button keeps the focus and takes the keyboard
                // biome-ignore lint/a11y/useFocusableInteractive: the button points here with aria-activedescendant
                <div
                  key={option.value}
                  id={`${id}-${index}`}
                  role='option'
                  aria-selected={option.value === value}
                  className={
                    (index === active ? 'active' : '') +
                    (option.icon ? ' with-icon' : '')
                  }
                  onPointerMove={() => index !== active && setActive(index)}
                  onClick={() => choose(index)}
                >
                  {option.icon}
                  <b>{option.name}</b>
                  {option.about && <small>{option.about}</small>}
                </div>
              ))}
            </div>
            {footer && <div className='picker-footer'>{footer}</div>}
          </div>,
          document.body
        )}
    </>
  );
};
