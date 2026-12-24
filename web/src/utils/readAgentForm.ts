import type { AgentFormSchema, AgentSchema } from '~shared/board';

export const readAgentForm = ({
  name,
  model,
  effort,
  may,
  skills,
  reads,
  job,
}: AgentSchema): AgentFormSchema => ({
  name,
  model,
  effort,
  may,
  skills,
  reads,
  job,
});
