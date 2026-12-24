import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { Amount } from '~/components/Amount/Amount';

const BELOW = 44;
const LINE = 4;
const PATTERN = 28;

type Path = { left: number; right: number; from: number; to: number };

type Props = { rounds: number; onChange: (rounds: number) => void };

export const Loop = ({ rounds, onChange }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState<Path | null>(null);

  useLayoutEffect(() => {
    const columns = box.current?.closest('.columns');
    const [start, end] = ['review', 'doing'].map((step) =>
      columns?.querySelector(`[data-step="${step}"]`)
    );
    if (!columns || !start || !end) return;
    const measure = () => {
      const edge = columns.getBoundingClientRect();
      const [from, to] = [start, end].map((card) => {
        const { left, width, bottom } = card.getBoundingClientRect();
        return {
          x: Math.round(left + width / 2 - edge.left),
          y: Math.round(bottom - edge.top),
        };
      });
      if (!from || !to) return;
      setPath({ left: to.x, right: from.x, from: from.y, to: to.y });
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [columns, start, end]) observer.observe(element);
    return () => observer.disconnect();
  }, []);

  if (!path) return <div ref={box} className='loop' />;
  const { left, right, from, to } = path;
  const bottom = Math.max(from, to) + BELOW;
  const down = bottom - from - LINE * 2;
  const across = right - left;
  const shift = (length: number) =>
    ({ '--shift': `${length % PATTERN}px` }) as CSSProperties;

  return (
    <div ref={box} className='loop'>
      <i
        className='loop-down'
        style={{ left: right, top: from + LINE * 2, height: down }}
      >
        <i />
      </i>
      <i
        className='loop-back'
        style={{ left, top: bottom, width: across + LINE }}
      >
        <i style={shift(down)} />
      </i>
      <i
        className='loop-up'
        style={{ left, top: to + LINE * 5, height: bottom - to - LINE * 5 }}
      >
        <i style={shift(down + across)} />
      </i>
      <i
        className='loop-tip'
        style={{ left: left - LINE * 3, top: to + LINE * 2 }}
      />
      <div
        className='rounds'
        style={{ left: (left + right) / 2, top: bottom + LINE * 3 }}
      >
        <span>If it fails, back up to</span>
        <Amount
          label='How often it goes back'
          value={rounds}
          min={1}
          max={9}
          onChange={onChange}
        />
        <span>{`${rounds === 1 ? 'time' : 'times'}, then ask me`}</span>
      </div>
    </div>
  );
};
