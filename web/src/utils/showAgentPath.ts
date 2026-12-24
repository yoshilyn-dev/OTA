import type { AgentSchema } from '~shared/board';

export const showAgentPath = ({
  path,
  scope,
}: Pick<AgentSchema, 'path' | 'scope'>): string => {
  const whole = path.replaceAll('\\', '/');
  const start = whole.lastIndexOf('.claude/');
  if (start === -1) return whole;
  return `${scope === 'user' ? '~/' : ''}${whole.slice(start)}`;
};
