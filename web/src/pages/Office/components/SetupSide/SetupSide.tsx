import { useRef } from 'react';

import { AgentPanel } from './components/AgentPanel/AgentPanel';
import { General } from './components/General/General';
import { useAgentDrafts } from './hooks/useAgentDrafts';

import {
  useDeleteAgent,
  useSaveAgent,
  useSaveFlow,
  useSetupQuery,
} from '~/hooks/queries/setupQueries';
import { readAgentForm } from '~/utils/readAgentForm';
import type { AgentSchema } from '~shared/board';

type Props = {
  project: string;
  selected: string | null;
  dark: boolean;
  onSelect: (agent: string | null) => void;
  onDark: (dark: boolean) => void;
};

export const SetupSide = ({
  project,
  selected,
  dark,
  onSelect,
  onDark,
}: Props) => {
  const { data: setup } = useSetupQuery(project);
  const saveFlow = useSaveFlow(project);
  const saveAgent = useSaveAgent();
  const remove = useDeleteAgent();
  const drafts = useAgentDrafts(project);
  const last = useRef<AgentSchema>();
  if (!setup) return null;

  const { agents, flow } = setup;
  const found = agents.find(({ name }) => name === selected);
  if (found) last.current = found;
  // With a new name it is gone for a moment, until the list is read again.
  const agent = found ?? (saveAgent.isPending ? last.current : undefined);
  const changes = agent ? drafts.read(agent) : null;

  const save = async (was: AgentSchema) => {
    if (!changes) return;
    try {
      await saveAgent.mutateAsync({ project, was: was.name, agent: changes });
      drafts.write(was, null);
      if (changes.name) onSelect(changes.name);
    } catch {
      // The panel says what went wrong, and the changes stay.
    }
  };

  return (
    <section className='detail setup-side' aria-label='Settings'>
      {agent ? (
        <AgentPanel
          key={agent.name}
          setup={setup}
          agent={agent}
          form={{ ...readAgentForm(agent), ...changes }}
          isChanged={changes !== null}
          isSaving={saveAgent.isPending}
          isRemoving={remove.isPending}
          problem={
            saveAgent.error && saveAgent.variables.was === agent.name
              ? { text: 'It could not be saved.', error: saveAgent.error }
              : remove.error && remove.variables.name === agent.name
                ? { text: 'It could not be removed.', error: remove.error }
                : null
          }
          onForm={(form) => drafts.write(agent, form)}
          onFlow={(next) => saveFlow.mutate(next)}
          onSave={() => save(agent)}
          onUndo={() => {
            drafts.write(agent, null);
            saveAgent.reset();
          }}
          onRemove={() =>
            remove.mutate(
              { project, name: agent.name },
              {
                onSuccess: () => {
                  drafts.write(agent, null);
                  onSelect(null);
                },
              }
            )
          }
          onAllSettings={() => onSelect(null)}
        />
      ) : (
        <General
          setup={setup}
          unsaved={agents.filter(drafts.read).map(({ name }) => name)}
          dark={dark}
          onChange={(changes) => saveFlow.mutate({ ...flow, ...changes })}
          onSelect={onSelect}
          onDark={onDark}
        />
      )}
    </section>
  );
};
