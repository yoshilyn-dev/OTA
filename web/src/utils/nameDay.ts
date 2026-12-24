const DAY = 86_400_000;

const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** Made once, because making one is what takes the time. */
const createFormats = (options: Intl.DateTimeFormatOptions) => ({
  thisYear: new Intl.DateTimeFormat('en-GB', options),
  otherYear: new Intl.DateTimeFormat('en-GB', { ...options, year: 'numeric' }),
});
const FORMATS = {
  long: createFormats({ weekday: 'long', day: 'numeric', month: 'long' }),
  short: createFormats({ day: 'numeric', month: 'short' }),
};

export const nameDay = (
  time: number,
  now: number,
  style: keyof typeof FORMATS = 'long'
): string => {
  const ago = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (ago <= 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  const date = new Date(time);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return FORMATS[style][sameYear ? 'thisYear' : 'otherYear'].format(date);
};
