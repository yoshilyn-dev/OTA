import { useRef } from 'react';

import { AgentPanel } from './components/AgentPanel/AgentPanel';
import { General } from './components/General/General';
import { RoutePart } from './components/RoutePart/RoutePart';
import { StepPanel } from './components/StepPanel/StepPanel';
import { WirePanel } from './components/WirePanel/WirePanel';
import { useAgentDrafts } from './hooks/useAgentDrafts';

import {
  useDeleteAgent,
  useSaveAgent,
  useSaveFlow,
  useSetupQuery,
} from '~/hooks/queries/setupQueries';
import { keepSelected, type SetupSelected } from '~/utils/keepSelected';
import { putRoute } from '~/utils/putRoute';
import { readAgentForm } from '~/utils/readAgentForm';
import type { AgentSchema, RouteSchema, WireSchema } from '~shared/board';

type Props = {
  project: string;
  /** The first route, unless you opened another one. */
  open: string | undefined;
  selected: SetupSelected;
  dark: boolean;
  onSelect: (selected: SetupSelected) => void;
  onDark: (dark: boolean) => void;
};

export const SetupSide = ({
  project,
  open,
  selected: chosen,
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
  const route = flow.routes.find(({ id }) => id === open) ?? flow.routes[0];
  const selected = route ? keepSelected(chosen, flow, route) : chosen;
  const found =
    selected?.kind === 'agent'
      ? agents.find(({ name }) => name === selected.name)
      : undefined;
  if (found) last.current = found;
  // With a new name it is gone for a moment, until the list is read again.
  const isRenaming = selected?.kind === 'agent' && saveAgent.isPending;
  const agent = found ?? (isRenaming ? last.current : undefined);
  const changes = agent ? drafts.read(agent) : null;

  const save = async (was: AgentSchema) => {
    if (!changes) return;
    try {
      await saveAgent.mutateAsync({ project, was: was.name, agent: changes });
      drafts.write(was, null);
      if (changes.name) onSelect({ kind: 'agent', name: changes.name });
    } catch {
      // The panel says what went wrong, and the changes stay.
    }
  };

  const step =
    selected?.kind === 'step' &&
    flow.steps.find(({ id }) => id === selected.id);
  const wire =
    selected?.kind === 'wire' &&
    route?.wires.find(
      ({ from, to }) => from === selected.from && to === selected.to
    );
  const saveRoute = (next: RouteSchema) =>
    saveFlow.mutate(putRoute(flow, next));
  const selectWire = ({ from, to }: WireSchema) =>
    onSelect({ kind: 'wire', from, to });
  const selectNothing = () => onSelect(null);

  return (
    <section className='detail setup-side' aria-label='Settings'>
      {agent ? (
        <AgentPanel
          key={agent.name}
          setup={setup}
          route={route}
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
          onFlow={saveFlow.mutate}
          onRoute={saveRoute}
          onWire={selectWire}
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
          onAllSettings={selectNothing}
        />
      ) : step ? (
        <StepPanel
          key={step.id}
          flow={flow}
          step={step}
          onFlow={saveFlow.mutate}
          onAllSettings={selectNothing}
        />
      ) : wire && route ? (
        <WirePanel
          key={`${wire.from} ${wire.to}`}
          route={route}
          wire={wire}
          onRoute={saveRoute}
          onAllSettings={selectNothing}
        />
      ) : (
        <General
          setup={setup}
          unsaved={agents.filter(drafts.read).map(({ name }) => name)}
          dark={dark}
          onChange={(changes) => saveFlow.mutate({ ...flow, ...changes })}
          onSelect={(name) => onSelect({ kind: 'agent', name })}
          onDark={onDark}
        >
          {route && (
            <RoutePart
              key={route.id}
              flow={flow}
              route={route}
              onFlow={saveFlow.mutate}
              onRoute={saveRoute}
              onWire={selectWire}
            />
          )}
        </General>
      )}
    </section>
  );
};
