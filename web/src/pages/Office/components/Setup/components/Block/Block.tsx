import type { ComponentProps, ReactNode } from 'react';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';

type Pull = ComponentProps<'i'>;

type Props = {
  id: string;
  /** While a wire is drawn: whether it can end here. */
  state?: 'open' | 'shut' | 'over' | 'wrong';
  selected?: boolean;
  pal?: ReactNode;
  onPull?: Pull;
  onPullBack?: Pull;
  children: ReactNode;
};

export const Block = ({
  id,
  state,
  selected,
  pal,
  onPull,
  onPullBack,
  children,
}: Props) => {
  const classes = ['slot block', state, selected && 'selected'];
  return (
    <div className={classes.filter(Boolean).join(' ')} data-block={id}>
      <div className='perch'>{pal}</div>
      <div className='block-card'>
        {children}
        {state === 'wrong' && <PixelIcon name='cross' />}
      </div>
      {onPull && (
        <i
          className='port'
          title='Drag to who goes on when it is done'
          {...onPull}
        />
      )}
      {onPullBack && (
        <i
          className='port back'
          title='Drag to who gets it back when it fails'
          {...onPullBack}
        />
      )}
    </div>
  );
};
