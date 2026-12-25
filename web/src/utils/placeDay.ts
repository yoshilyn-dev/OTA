import { nameUsageDay } from './nameUsageDay';

/** The day in the middle of a sentence. */
export const placeDay = (day: string, now: number): string => {
  const name = nameUsageDay(day, now);
  return /\d/.test(name) ? `on ${name}` : name.toLowerCase();
};
