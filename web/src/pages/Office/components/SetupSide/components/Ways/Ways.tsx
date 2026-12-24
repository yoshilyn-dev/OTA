import { useState } from 'react';

import { Amount } from '~/components/Amount/Amount';
import { Picker } from '~/components/Picker/Picker';
import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { listTargets } from '~/utils/listTargets';
import { nameStep } from '~/utils/nameStep';
import type { RouteSchema, StepSchema, WireSchema } from '~shared/board';
import { createWire } from '~shared/routes/createWire';
import { nameBlock } from '~shared/routes/nameBlock';
import { readBlockId } from '~shared/routes/readBlockId';
import { DONE, START } from '~shared/steps';

type Props = {
  label: string;
  add: string;
  from: string;
  when: WireSchema['when'];
  route: RouteSchema;
  steps: StepSchema[];
  onRoute: (route: RouteSchema) => void;
  onWire: (wire: WireSchema) => void;
};

/** What the ports in the drawing do, for the keyboard. */
export const Ways = ({
  label,
  add,
  from,
  when,
  route,
  steps,
  onRoute,
  onWire,
}: Props) => {
  const [isAsking, setAsking] = useState(false);
  const { wires } = route;
  const own = wires.filter((wire) => wire.from === from && wire.when === when);
  const { open, shut } = listTargets(route, { from, when }, steps);
  const change = (wire: WireSchema, changes: Partial<WireSchema>) =>
    onRoute({
      ...route,
      wires: wires.map((one) => (one === wire ? { ...one, ...changes } : one)),
    });

  return (
    <fieldset className='field ways'>
      <legend>{label}</legend>
      {own.length > 0 && (
        <ul>
          {own.map((wire) => {
            const { to, ask, most } = wire;
            const name = nameBlock(to);
            return (
              <li key={to}>
                <button
                  type='button'
                  className='link'
                  onClick={() => onWire(wire)}
                >
                  {name}
                </button>
                {when === 'done' && from !== START && (
                  <label className='tick'>
                    <input
                      type='checkbox'
                      checked={ask}
                      onChange={({ target }) =>
                        change(wire, { ask: target.checked })
                      }
                    />
                    <span>
                      Ask me first
                      <span className='unseen'>{`, before ${name}`}</span>
                    </span>
                  </label>
                )}
                {when === 'failed' && (
                  <Amount
                    label={`How often it goes back to ${name}`}
                    value={most}
                    min={1}
                    max={9}
                    show={(times) => `${times}×`}
                    onChange={(next) => change(wire, { most: next })}
                  />
                )}
                <button
                  type='button'
                  className='drop'
                  aria-label={`Remove the way to ${name}`}
                  onClick={() =>
                    onRoute({
                      ...route,
                      wires: wires.filter((one) => one !== wire),
                    })
                  }
                >
                  <PixelIcon name='cross' />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 0 && (
        <Picker
          label={label}
          face={add}
          value=''
          options={open.map((to) => ({
            value: to,
            name: nameBlock(to),
            about:
              to === DONE
                ? 'Nobody goes on with it'
                : nameStep(readBlockId(to).step, steps),
          }))}
          onChange={(to) =>
            onRoute({
              ...route,
              wires: [...wires, createWire({ from, to, when }, steps)],
            })
          }
        />
      )}
      {shut.length > 0 && (
        <>
          <button
            type='button'
            className='link why-not'
            aria-expanded={isAsking}
            onClick={() => setAsking(!isAsking)}
          >
            {`Why not ${shut.length === 1 ? nameBlock(shut[0]?.to ?? '') : 'the others'}?`}
          </button>
          {isAsking && (
            <ul className='shut'>
              {shut.map(({ to, problem }) => (
                <li key={to}>
                  <b>{nameBlock(to)}</b> {problem}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </fieldset>
  );
};
