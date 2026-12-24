import { useState } from 'react';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { showAgentPath } from '~/utils/showAgentPath';
import type { AgentSchema } from '~shared/board';

type Props = { agent: Pick<AgentSchema, 'path' | 'scope' | 'source'> };

export const MdFile = ({ agent }: Props) => {
  const [open, setOpen] = useState(false);
  return (
    <div className='md-file'>
      <button
        type='button'
        aria-expanded={open}
        title={agent.path}
        onClick={() => setOpen(!open)}
      >
        <i className='step-state'>
          <PixelIcon name='more' scale={1} />
        </i>
        <code>{showAgentPath(agent)}</code>
      </button>
      {open && (
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to be able to scroll it
        <pre className='source' tabIndex={0}>
          {agent.source}
        </pre>
      )}
    </div>
  );
};
