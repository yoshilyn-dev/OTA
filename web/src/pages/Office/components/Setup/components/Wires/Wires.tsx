import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Drawn } from '../../hooks/useDrawWire';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { drawWire } from '~/utils/drawWire';
import type { SetupSelected } from '~/utils/keepSelected';
import { BACK_PORT, layWires, type Point, type Spot } from '~/utils/layWires';
import type { RouteSchema, StepSchema, WireSchema } from '~shared/board';
import { nameBlock } from '~shared/routes/nameBlock';

/** Half of a card with two lines of text, which is where its port is. */
const PORT = 28;
const TURN = 16;

/** Without `getBoundingClientRect`, because a block can still be moving. */
const findPlace = (element: HTMLElement, columns: Element): Point => {
  let [x, y] = [0, 0];
  let at: Element | null = element;
  while (at instanceof HTMLElement && at !== columns) {
    x += at.offsetLeft;
    y += at.offsetTop;
    at = at.offsetParent;
  }
  return { x, y };
};
const findSpots = (columns: Element): Spot[] =>
  [...columns.querySelectorAll<HTMLElement>('[data-block]')].flatMap(
    (block) => {
      const card = block.querySelector<HTMLElement>('.block-card');
      if (!card) return [];
      const { x, y } = findPlace(card, columns);
      return {
        id: block.dataset.block ?? '',
        left: x,
        right: x + card.offsetWidth,
        top: findPlace(block, columns).y,
        bottom: y + card.offsetHeight,
        port: y + PORT,
      };
    }
  );

const pullTo = ({ from, when, at }: Drawn, spots: Spot[]): Point[] => {
  const spot = spots.find(({ id }) => id === from);
  if (!spot) return [];
  if (when === 'failed') {
    const start = { x: spot.right - BACK_PORT, y: spot.bottom };
    const y = Math.max(start.y, at.y) + TURN;
    return [start, { ...start, y }, { x: at.x, y }, at];
  }
  const start = { x: spot.right, y: spot.port };
  const x = Math.max(start.x + TURN, at.x - TURN);
  return [start, { ...start, x }, { x, y: at.y }, at];
};

const describe = ({ from, to, when, ask, most }: WireSchema) => {
  const ends = `${nameBlock(from)} ${when === 'failed' ? 'back ' : ''}to ${nameBlock(to)}`;
  if (when === 'failed') return `${ends}, at most ${most} times`;
  return ask ? `${ends}, asks you first` : ends;
};

type Props = {
  route: RouteSchema;
  steps: StepSchema[];
  drawn: Drawn | null;
  selected: SetupSelected;
  onSelect: (wire: WireSchema) => void;
};

export const Wires = ({ route, steps, drawn, selected, onSelect }: Props) => {
  const picture = useRef<SVGSVGElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the blocks stand somewhere else then
  useLayoutEffect(() => {
    const columns = picture.current?.closest('.columns');
    if (!columns) return;
    const measure = () => setSpots(findSpots(columns));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(columns);
    for (const block of columns.querySelectorAll('[data-block]')) {
      observer.observe(block);
    }
    return () => observer.disconnect();
  }, [route.blocks, steps]);

  const { wires } = route;
  const isGood = drawn?.over && !drawn.refused;
  const next = isGood && {
    from: drawn.from,
    to: drawn.over ?? '',
    when: drawn.when,
  };
  const laid = layWires(next ? [...wires, next] : wires, spots);
  const pulled = next
    ? (laid.at(-1)?.points ?? [])
    : drawn && pullTo(drawn, spots);
  const pull = pulled && drawWire(pulled);
  const end = drawn?.at;

  const all = wires.flatMap((wire, index) => {
    const line = laid[index];
    if (!line) return [];
    const { from, to } = wire;
    const isSelected =
      selected?.kind === 'wire' && selected.from === from && selected.to === to;
    const key = `${from} ${to}`;
    return { wire, key, isSelected, mark: line.mark, ...drawWire(line.points) };
  });
  const selectedKey = all.find(({ isSelected }) => isSelected)?.key;
  useEffect(() => {
    // The keys that remove it have to arrive somewhere.
    if (!selectedKey || document.activeElement !== document.body) return;
    marks.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  }, [selectedKey]);

  return (
    <>
      <svg ref={picture} className='wires' aria-hidden='true'>
        {all.map(({ wire, key, isSelected, line, tip }) => (
          <g
            key={key}
            className={[
              'wire',
              wire.when === 'failed' && 'back',
              isSelected && 'selected',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <path className='wire-around' d={line} />
            <path className='wire-line' d={line} />
            <path className='wire-tip' d={tip} />
            {/* biome-ignore lint/a11y/noStaticElementInteractions: its button below takes the keyboard */}
            <path
              className='wire-hit'
              d={line}
              onClick={() => onSelect(wire)}
            />
          </g>
        ))}
        {pull && drawn && end && (
          <g
            className={[
              'wire pulled',
              drawn.when === 'failed' && 'back',
              drawn.refused && 'refused',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <path className='wire-line' d={pull.line} />
            {drawn.refused ? (
              <path
                className='wire-cross'
                d={`M${end.x - 7} ${end.y - 7}l14 14m0 -14l-14 14`}
              />
            ) : (
              next && <path className='wire-tip' d={pull.tip} />
            )}
          </g>
        )}
      </svg>
      <div ref={marks} className='wire-marks'>
        {all.map(({ wire, key, isSelected, mark }) => (
          <button
            key={key}
            type='button'
            style={{ left: mark.x, top: mark.y }}
            aria-label={describe(wire)}
            aria-pressed={isSelected}
            onClick={() => onSelect(wire)}
          >
            {wire.when === 'failed' && `${wire.most}×`}
            {wire.when === 'done' && wire.ask && (
              <span className='asks-first'>
                <PixelIcon name='ask' />
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
};
