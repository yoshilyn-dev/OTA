const CLOCK = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
});
const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });

export const formatUntil = (until: number, now: number): string => {
  const time = CLOCK.format(until);
  const isToday =
    new Date(until).toDateString() === new Date(now).toDateString();
  return isToday ? time : `${DAY.format(until)} ${time}`;
};
