import { type CSSProperties, useState } from 'react';

import { chooseStep } from '~/utils/chooseStep';
import { describeDays } from '~/utils/describeDays';
import { formatTokens } from '~/utils/formatTokens';
import type { UsedProject } from '~/utils/listUsedProjects';
import { nameUsageDay } from '~/utils/nameUsageDay';
import { placeDay } from '~/utils/placeDay';
import type { UsageSchema } from '~shared/contract';

const HEADROOM = 1.04;
const IN_POPUP = 3;
const WEEK = 7;

type Props = {
  days: UsageSchema['days'];
  projects: UsedProject[];
  marked: string | null;
  now: number;
};

export const DayChart = ({ days, projects, marked, now }: Props) => {
  const [hovered, setHovered] = useState<number | null>(null);

  const project = projects.find(({ path }) => path === marked);
  const most = Math.max(...days.map(({ tokens }) => tokens));
  const step = most ? chooseStep(most) : 0;
  const toHeight = (tokens: number) =>
    `${most ? (tokens / (most * HEADROOM)) * 100 : 0}%`;
  const lines = step
    ? Array.from({ length: Math.floor(most / step) }, (_, i) => step * (i + 1))
    : [];
  const caption = describeDays(days, now, project);
  const open = hovered === null ? undefined : days[hovered];
  const biggest = projects
    .map((each) => ({ ...each, tokens: open?.projects[each.path] ?? 0 }))
    .filter(({ tokens }) => tokens)
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, IN_POPUP);

  return (
    <section className='usage-days'>
      <h2>Last 30 days</h2>
      <p>{caption}</p>
      <div
        className='usage-plot'
        role='img'
        aria-label={`Tokens for each day. ${caption}`}
      >
        {lines.map((line) => (
          <div
            key={line}
            className='usage-line'
            style={{ bottom: toHeight(line) }}
          >
            {formatTokens(line)}
          </div>
        ))}
        <div className='usage-bars'>
          {days.map(({ day, tokens, projects }, index) => {
            const part = project ? (projects[project.path] ?? 0) : tokens;
            return (
              <div
                key={day}
                onPointerEnter={() => setHovered(index)}
                onPointerLeave={() => setHovered(null)}
              >
                {tokens > 0 && <i style={{ height: toHeight(tokens) }} />}
                {part > 0 && (
                  <i className='part' style={{ height: toHeight(part) }} />
                )}
              </div>
            );
          })}
          {open && hovered !== null && (
            <div
              className='usage-popup'
              style={
                {
                  '--middle': `${((hovered + 0.5) / days.length) * 100}%`,
                  '--height': toHeight(open.tokens),
                } as CSSProperties
              }
            >
              <p>
                <b>{formatTokens(open.tokens)}</b> {placeDay(open.day, now)}
              </p>
              {biggest.map(({ path, name, tokens }) => (
                <div key={path}>
                  <span>{name}</span>
                  <span>{formatTokens(tokens)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className='usage-dates' aria-hidden='true'>
        {days.map(({ day }, index) => (
          <span key={day}>
            {(days.length - 1 - index) % WEEK === 0 && nameUsageDay(day, now)}
          </span>
        ))}
      </div>
    </section>
  );
};
