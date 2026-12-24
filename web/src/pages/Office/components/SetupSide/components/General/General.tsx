import { MdFile } from '../MdFile/MdFile';

import { Amount } from '~/components/Amount/Amount';
import { Chips } from '~/components/Chips/Chips';
import type { FlowSchema, SetupSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

type Props = {
  setup: SetupSchema;
  unsaved: string[];
  dark: boolean;
  onChange: (changes: Partial<FlowSchema>) => void;
  onSelect: (agent: string) => void;
  onDark: (dark: boolean) => void;
};

export const General = ({
  setup,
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
      <h2>Setup</h2>
      <p>
        Drag a mascot onto a step to give it that job. Click one to change what
        it does.
      </p>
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
          unit='%'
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
