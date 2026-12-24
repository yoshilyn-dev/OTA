/** The agent is null when anybody on that step may take it. */
export const readBlockId = (
  id: string
): { step: string; agent: string | null } => {
  const [step = '', agent] = id.split('/');
  return { step, agent: agent || null };
};
