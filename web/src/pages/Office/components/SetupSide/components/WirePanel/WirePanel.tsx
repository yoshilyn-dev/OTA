import { SavedText } from '../SavedText/SavedText';

import { Amount } from '~/components/Amount/Amount';
import type { RouteSchema, WireSchema } from '~shared/board';
import { nameBlock } from '~shared/routes/nameBlock';
import { START } from '~shared/steps';

type Props = {
  route: RouteSchema;
  wire: WireSchema;
  onRoute: (route: RouteSchema) => void;
  onAllSettings: () => void;
};

export const WirePanel = ({ route, wire, onRoute, onAllSettings }: Props) => {
  const { from, to, when, ask, most, hint } = wire;
  const { wires } = route;
  const isBack = when === 'failed';
  const isFork =
    wires.filter((one) => one.from === from && one.when === when).length > 1;
  const change = (changes: Partial<WireSchema>) =>
    onRoute({
      ...route,
      wires: wires.map((one) => (one === wire ? { ...one, ...changes } : one)),
    });

  return (
    <>
      <h2>{`${nameBlock(from)} ${isBack ? 'back ' : ''}to ${nameBlock(to)}`}</h2>
      <p>
        {isBack
          ? `When ${nameBlock(from)} finds something wrong, the ticket goes back.`
          : from === START
            ? 'This is where new tickets start.'
            : `When ${nameBlock(from)} is done, the ticket goes on.`}
      </p>
      <div className='buttons'>
        <button type='button' className='button line' onClick={onAllSettings}>
          All settings
        </button>
      </div>
      {!isBack && from !== START && (
        <label className='field across'>
          <span>Ask me first</span>
          <input
            type='checkbox'
            role='switch'
            className='switch'
            checked={ask}
            aria-checked={ask}
            onChange={({ target }) => change({ ask: target.checked })}
          />
          <small>
            {ask
              ? 'The ticket waits here for your yes.'
              : 'The ticket goes on by itself.'}
          </small>
        </label>
      )}
      {isBack && (
        <div className='field across'>
          <span>{`At most ${most} time${most === 1 ? '' : 's'}`}</span>
          <Amount
            label='How often it goes back'
            value={most}
            min={1}
            max={9}
            onChange={(next) => change({ most: next })}
          />
          <small>After that it stops and asks you.</small>
        </div>
      )}
      {!isBack && (isFork || hint) && (
        <SavedText
          label='When to go this way'
          max={200}
          placeholder='When it is about the server'
          note={`${nameBlock(from)} has more than one way on, and picks with the help of this.`}
          value={hint}
          onSave={(next) => change({ hint: next })}
        />
      )}
      <div className='remove'>
        <button
          type='button'
          className='button line'
          onClick={() => {
            onRoute({ ...route, wires: wires.filter((one) => one !== wire) });
            onAllSettings();
          }}
        >
          Remove this wire
        </button>
      </div>
    </>
  );
};
