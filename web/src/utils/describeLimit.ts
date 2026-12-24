import type { LimitSchema } from '~shared/board';

type Told = { title: string; more: string; line: string };

const nameWaiting = (waiting: number) => {
  if (!waiting) return 'New tickets start by themselves';
  if (waiting === 1) return '1 ticket starts by itself';
  return `${waiting} tickets start by themselves`;
};

export const describeLimit = (
  { used, state }: LimitSchema,
  pauseAt: number,
  waiting: number,
  time: string
): Told => {
  const when = /^\d/.test(time) ? `at ${time}` : `on ${time}`;
  const share = `${used}% of your 5-hour limit is used.`;
  if (state === 'near') {
    const line = `${share} New work stops at ${pauseAt}%.`;
    return {
      title: 'You are getting close to your limit',
      more: `${line} The limit starts over ${when}.`,
      line,
    };
  }
  if (state === 'past') {
    const line = `Going on past your ${pauseAt}%. ${share}`;
    return { title: '', more: '', line };
  }
  const next = `${nameWaiting(waiting)} from ${time} on.`;
  if (state === 'full') {
    return {
      title: 'Your Claude limit is used up',
      more: `Nothing is stuck. Claude itself has stopped until then. ${next}`,
      line: `Your Claude limit is used up. ${next}`,
    };
  }
  return {
    title: `No new work until ${time}`,
    more: `Nothing is stuck. ${share} ${next}`,
    line: `Resting until ${time}. ${share}`,
  };
};
