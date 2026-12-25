import type { ReactNode } from 'react';

import { TABS, type Tab } from '~/constants/tabs';

const ICONS: Record<Tab, ReactNode> = {
  board: (
    <>
      <rect x='2.5' y='3' width='4' height='14' rx='1.2' />
      <rect x='8' y='3' width='4' height='9' rx='1.2' />
      <rect x='13.5' y='3' width='4' height='11' rx='1.2' />
    </>
  ),
  projects: <path d='M2.5 15.5v-11h5l2 2.5h8v8.5z' />,
  changes: <path d='M10 3v8M6 7h8M6 16h8' />,
  usage: <path d='M3 17V11M8 17V4M13 17V8M18 17H2' />,
  setup: (
    <>
      <circle cx='5' cy='5' r='2.5' />
      <circle cx='15' cy='15' r='2.5' />
      <path d='M7.5 5H15v7.5' />
    </>
  ),
};

type Props = {
  tab: Tab;
  marks: Partial<Record<Tab, string | false>>;
  onTab: (tab: Tab) => void;
};

export const Rail = ({ tab, marks, onTab }: Props) => (
  <nav className='rail' aria-label='Pages'>
    {TABS.map(({ id, name }) => (
      <button
        key={id}
        type='button'
        aria-current={tab === id && 'page'}
        onClick={() => onTab(id)}
      >
        <svg viewBox='0 0 20 20' aria-hidden='true'>
          {ICONS[id]}
        </svg>
        {name}
        {marks[id] && <i className='asks' role='img' aria-label={marks[id]} />}
      </button>
    ))}
  </nav>
);
