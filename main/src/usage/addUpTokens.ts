import type { Spent } from './readTokens';

import type { UsageSchema } from '~shared/contract';

export const DAYS = 30;

const twoDigits = (part: number) => String(part).padStart(2, '0');
const toDay = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(twoDigits)
    .join('-');

const listDays = (now: number): UsageSchema['days'] => {
  const today = new Date(now);
  const [year, month, date] = [
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ];
  return Array.from({ length: DAYS }, (_, index) => ({
    day: toDay(new Date(year, month, date - (DAYS - 1 - index))),
    tokens: 0,
    projects: {},
  }));
};

/** One message is on several lines, and a chat that went on elsewhere copies it. */
const joinMessages = (spent: Spent[]) => {
  const messages = new Map<string, Spent>();
  for (const line of spent) {
    const known = messages.get(line.id);
    if (!known) messages.set(line.id, line);
    else if (known.tokens < line.tokens) {
      messages.set(line.id, { ...known, tokens: line.tokens });
    }
  }
  return messages.values();
};

export const addUpTokens = (
  spent: Spent[],
  now: number,
  findProject: (cwd: string) => string
): Pick<UsageSchema, 'days' | 'models'> => {
  const days = listDays(now);
  const byDay = new Map(days.map((day) => [day.day, day]));
  const models = new Map<string, number>();
  for (const { time, cwd, model, tokens } of joinMessages(spent)) {
    const day = byDay.get(toDay(new Date(time)));
    if (!day || !tokens) continue;
    const project = findProject(cwd);
    day.tokens += tokens;
    day.projects[project] = (day.projects[project] ?? 0) + tokens;
    models.set(model, (models.get(model) ?? 0) + tokens);
  }
  return {
    days,
    models: [...models]
      .map(([model, tokens]) => ({ model, tokens }))
      .sort((a, b) => b.tokens - a.tokens),
  };
};
