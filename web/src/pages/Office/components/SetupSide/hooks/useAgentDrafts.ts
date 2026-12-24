import { useEffect } from 'react';

import { useStored } from '~/hooks/useStored';
import { pickChanges } from '~/utils/pickChanges';
import type { AgentFormSchema, AgentSchema } from '~shared/board';

/** It held whole forms, which put old text back over edits in the md file. */
const OLD_KEY = 'office-agent-drafts';

type Drafts = Record<string, Partial<AgentFormSchema>>;

export const useAgentDrafts = (project: string) => {
  const [all, store] = useStored<Drafts>('office-agent-changes');
  const drafts = all ?? {};
  const nameKey = (agent: AgentSchema) => `${project}\n${agent.name}`;
  useEffect(() => localStorage.removeItem(OLD_KEY), []);

  return {
    read: (agent: AgentSchema) =>
      pickChanges(drafts[nameKey(agent)] ?? {}, agent),
    write: (agent: AgentSchema, form: AgentFormSchema | null) => {
      const { [nameKey(agent)]: _, ...others } = drafts;
      const changes = form && pickChanges(form, agent);
      store(changes ? { ...others, [nameKey(agent)]: changes } : others);
    },
  };
};
