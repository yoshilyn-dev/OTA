import { useMemo, useState } from 'react';

import { Share } from './components/Share/Share';

import { useUsageQuery } from '~/hooks/queries/usageQueries';
import { formatTokens } from '~/utils/formatTokens';
import { listUsedModels } from '~/utils/listUsedModels';
import { listUsedProjects } from '~/utils/listUsedProjects';
import { nameUsageDay } from '~/utils/nameUsageDay';

const MOST = 7;

type Props = {
  marked: string | null;
  onMark: (path: string | null) => void;
};

export const UsageSide = ({ marked, onMark }: Props) => {
  const { data } = useUsageQuery();
  const [table, setTable] = useState(false);
  const projects = useMemo(() => listUsedProjects(data?.days ?? []), [data]);
  const models = useMemo(() => listUsedModels(data?.models ?? []), [data]);
  const now = Date.now();

  // The marked one stays, or you could not unmark it.
  const shown = projects.filter(
    ({ path }, index) => index < MOST || path === marked
  );
  const all = projects.reduce((sum, { tokens }) => sum + tokens, 0);
  const rest = shown.reduce((sum, { tokens }) => sum - tokens, all);
  const used = data?.days.filter(({ tokens }) => tokens).toReversed() ?? [];

  return (
    <section className='detail usage-side' aria-label='Where it went'>
      <h2>Where it went</h2>
      {data && !all && (
        <p>Your projects will be here once you have talked to Claude.</p>
      )}
      {all > 0 && (
        <>
          <p>Click a project to see its days in the chart.</p>
          <h3>By project, last 30 days</h3>
          <ul className='shares'>
            {shown.map(({ path, name, tokens }) => (
              <Share
                key={path}
                name={name}
                about={path}
                tokens={tokens}
                all={all}
                pressed={path === marked}
                onClick={() => onMark(path === marked ? null : path)}
              />
            ))}
            {rest > 0 && (
              <Share name='Everything else' tokens={rest} all={all} />
            )}
          </ul>
          <h3>By model, last 30 days</h3>
          <ul className='shares'>
            {models.map(({ name, tokens }) => (
              <Share key={name} name={name} tokens={tokens} all={all} />
            ))}
          </ul>
          <p className='note'>
            Tokens are counted from the chats on this computer, without the text
            Claude reads again.
          </p>
          <button
            type='button'
            className='button line'
            aria-expanded={table}
            onClick={() => setTable(!table)}
          >
            {table ? 'Hide the table' : 'Show the days as a table'}
          </button>
          {table && (
            <table>
              <thead>
                <tr>
                  <th scope='col'>Day</th>
                  <th scope='col'>Tokens</th>
                </tr>
              </thead>
              <tbody>
                {used.map(({ day, tokens }) => (
                  <tr key={day}>
                    <td>{nameUsageDay(day, now)}</td>
                    <td>{formatTokens(tokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
};
