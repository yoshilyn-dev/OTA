import type { ReactNode } from 'react';

import { MdFile } from '../MdFile/MdFile';
import { NoticeSwitch } from '../NoticeSwitch/NoticeSwitch';

import { Amount } from '~/components/Amount/Amount';
import { Chips } from '~/components/Chips/Chips';
import { formatTokens } from '~/utils/formatTokens';
import type { FlowSchema, SetupSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

const TOKEN_STEP = 250_000;

type Props = {
  setup: SetupSchema;
  /** The route that is open. */
  children: ReactNode;
  unsaved: string[];
  dark: boolean;
  onChange: (changes: Partial<FlowSchema>) => void;
  onSelect: (agent: string) => void;
  onDark: (dark: boolean) => void;
};

export const General = ({
  setup,
  children,
  unsaved,
  dark,
  onChange,
  onSelect,
  onDark,
}: Props) => {
  const { flow, agents, ignored, copies } = setup;
  const files = [...new Set([...ignored, ...flow.bring])];

  return (
    <>
      {unsaved.length > 0 && (
        <div className='unsaved'>
          <p>Not saved yet:</p>
          <div className='chips'>
            {unsaved.map((agent) => (
              <button
                key={agent}
                type='button'
                className='chip'
                onClick={() => onSelect(agent)}
              >
                {nameAgent(agent)}
              </button>
            ))}
          </div>
        </div>
      )}
      {children}
      <h2 className='for-all'>For all routes</h2>
      <div className='field across'>
        <span>Agent runs for one ticket</span>
        <Amount
          label='Agent runs for one ticket'
          value={flow.mostRuns}
          min={2}
          max={50}
          onChange={(mostRuns) => onChange({ mostRuns })}
        />
      </div>
      <div className='field across'>
        <span>New tokens for one ticket</span>
        <Amount
          label='New tokens for one ticket'
          value={flow.mostTokens}
          min={TOKEN_STEP}
          max={20_000_000}
          step={TOKEN_STEP}
          show={formatTokens}
          onChange={(mostTokens) => onChange({ mostTokens })}
        />
        <small>A ticket that uses more stops and asks you.</small>
      </div>
      <div className='field across'>
        <span>Agents working at once</span>
        <Amount
          label='Agents working at once'
          value={flow.atOnce}
          min={1}
          max={5}
          onChange={(atOnce) => onChange({ atOnce })}
        />
        <small>More at once uses up your limit faster.</small>
      </div>
      <div className='field across'>
        <span>Pause when my limit reaches</span>
        <Amount
          label='Pause when my limit reaches'
          value={flow.pauseAt}
          min={10}
          max={100}
          step={10}
          show={(share) => `${share}%`}
          onChange={(pauseAt) => onChange({ pauseAt })}
        />
        <small>No new work starts until the 5-hour limit starts over.</small>
      </div>
      {copies && files.length > 0 && (
        <>
          <Chips
            label='Files to bring along'
            options={files.map((file) => ({ value: file, name: file }))}
            chosen={flow.bring}
            onChange={(bring) => onChange({ bring })}
          />
          <small>
            Agents work in a copy of your project. Git leaves these files out,
            so pick the ones they need.
          </small>
        </>
      )}
      <label className='field across'>
        <span>Dark mode</span>
        <input
          type='checkbox'
          role='switch'
          className='switch'
          checked={dark}
          aria-checked={dark}
          onChange={({ target }) => onDark(target.checked)}
        />
      </label>
      <NoticeSwitch />
      {agents.length > 0 && (
        <div className='field'>
          <h3>Your agents are these files</h3>
          {agents.map((agent) => (
            <MdFile key={agent.path} agent={agent} />
          ))}
        </div>
      )}
    </>
  );
};
