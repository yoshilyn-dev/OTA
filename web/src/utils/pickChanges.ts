import type { AgentFormSchema } from '~shared/board';

type Changes = Partial<AgentFormSchema>;

const isSame = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((one) => b.includes(one))
    : a === b;

export const pickChanges = (
  form: Changes,
  agent: AgentFormSchema
): Changes | null => {
  const changed = Object.entries(form).filter(
    ([field, value]) => !isSame(value, agent[field as keyof AgentFormSchema])
  );
  return changed.length ? Object.fromEntries(changed) : null;
};
