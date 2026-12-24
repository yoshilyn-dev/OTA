import { useEffect, useRef } from 'react';

import type { CommandSchema } from '~shared/contract';

type Props = {
  id: string;
  commands: CommandSchema[];
  active: number;
  onActive: (index: number) => void;
  onChoose: (command: CommandSchema) => void;
};

export const CommandMenu = ({
  id,
  commands,
  active,
  onActive,
  onChoose,
}: Props) => {
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div className='menu commands'>
      <div
        ref={list}
        id={id}
        role='listbox'
        aria-label='Commands'
        onMouseDown={(event) => event.preventDefault()}
      >
        {commands.map((command, index) => (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the message box takes the keyboard
          // biome-ignore lint/a11y/useFocusableInteractive: the message box points here with aria-activedescendant
          <div
            key={command.name}
            id={`${id}-${index}`}
            role='option'
            aria-selected={index === active}
            onPointerMove={() => index !== active && onActive(index)}
            onClick={() => onChoose(command)}
          >
            <b>
              /{command.name} <i>{command.hint}</i>
            </b>
            {command.about && <small>{command.about}</small>}
          </div>
        ))}
      </div>
    </div>
  );
};
