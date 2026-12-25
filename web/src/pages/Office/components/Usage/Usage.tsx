import { useMemo } from 'react';

import { DayChart } from './components/DayChart/DayChart';
import { Meter } from './components/Meter/Meter';

import { Problem } from '~/components/Problem/Problem';
import { useUsageQuery } from '~/hooks/queries/usageQueries';
import { listUsedProjects } from '~/utils/listUsedProjects';

type Props = { marked: string | null };

export const Usage = ({ marked }: Props) => {
  const { data, ...query } = useUsageQuery();
  const projects = useMemo(() => listUsedProjects(data?.days ?? []), [data]);
  const now = Date.now();

  return (
    <section className='usage' aria-label='Usage'>
      {query.isPending && <p>Counting your tokens.</p>}
      {query.isError && (
        <Problem
          text='Your usage could not be read.'
          error={query.error}
          onRetry={query.refetch}
        />
      )}
      {data && (
        <>
          <div className='usage-meters'>
            <Meter name='5-hour limit' span={data.limits.five} now={now} />
            <Meter name='Weekly limit' span={data.limits.week} now={now} />
          </div>
          <DayChart
            days={data.days}
            projects={projects}
            marked={marked}
            now={now}
          />
        </>
      )}
    </section>
  );
};
