import { nameDay } from './nameDay';

/** With only a date, `Date` would take midnight in London. */
export const nameUsageDay = (day: string, now: number): string =>
  nameDay(new Date(`${day}T00:00`).getTime(), now, 'short');
