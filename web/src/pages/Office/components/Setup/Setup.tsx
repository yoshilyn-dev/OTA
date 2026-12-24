import type { KeyboardEvent } from 'react';

import { Pal } from '../Pal/Pal';
import { Stage } from '../Stage/Stage';

import { Block } from './components/Block/Block';
import { RouteBar } from './components/RouteBar/RouteBar';
import { Wires } from './components/Wires/Wires';
import { useDragPal } from './hooks/useDragPal';
import { useDrawWire } from './hooks/useDrawWire';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { Problem } from '~/components/Problem/Problem';
import { NEW_AGENT } from '~/constants/agents';
import { NEW_STEP } from '~/constants/kinds';
import {
  useFlowError,
  useSaveAgent,
  useSaveFlow,
  useSetupQuery,
} from '~/hooks/queries/setupQueries';
import { chooseMascot } from '~/utils/chooseMascot';
import { createRoute, type Draft } from '~/utils/createRoute';
import { findFreeName } from '~/utils/findFreeName';
import { keepSelected, type SetupSelected } from '~/utils/keepSelected';
import { moveBlock } from '~/utils/moveBlock';
import { nameStep } from '~/utils/nameStep';
import { putRoute } from '~/utils/putRoute';
import type { AgentFormSchema, RouteSchema, StepSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { checkWire } from '~shared/routes/checkWire';
import { createWire } from '~shared/routes/createWire';
import { toBlockId } from '~shared/routes/toBlockId';
import { DONE, START } from '~shared/steps';
import { toSlug } from '~shared/toSlug';

const FRESH: Omit<AgentFormSchema, 'name'> = {
  model: 'inherit',
  effort: null,
  may: ['read'],
  skills: [],
  reads: [],
  job: '',
};
const MOST_STEPS = 12;
const NO_STEPS: StepSchema[] = [];

type Props = {
  project: string;
  /** The first route, unless you opened another one. */
  open: string | undefined;
  selected: SetupSelected;
  onOpen: (route: string) => void;
  onSelect: (selected: SetupSelected) => void;
};

export const Setup = ({
  project,
  open,
  selected: chosen,
  onOpen,
  onSelect,
}: Props) => {
  const { data: setup, ...query } = useSetupQuery(project);
  const saveFlow = useSaveFlow(project);
  const flowError = useFlowError(project);
  const hire = useSaveAgent();

  const flow = setup?.flow;
  const steps = flow?.steps ?? NO_STEPS;
  const route = flow?.routes.find(({ id }) => id === open) ?? flow?.routes[0];
  const change = (next: RouteSchema) =>
    flow && saveFlow.mutate(putRoute(flow, next));

  const { held, follow } = useDragPal(steps, ({ agent, from }, to) => {
    onSelect({ kind: 'agent', name: agent });
    if (!route || from === to) return false;
    change(moveBlock(route, { agent, from, to }, steps));
    return true;
  });
  const { drawn, refused, pull } = useDrawWire(route, steps, (ends) => {
    if (!route) return;
    const { from, to } = ends;
    change({ ...route, wires: [...route.wires, createWire(ends, steps)] });
    onSelect({ kind: 'wire', from, to });
  });

  if (!setup || !flow) {
    return (
      <section className='board-page' aria-label='Setup'>
        {query.isError && (
          <Problem
            text='The setup could not be opened.'
            error={query.error}
            onRetry={query.refetch}
          />
        )}
      </section>
    );
  }

  const selected = route ? keepSelected(chosen, flow, route) : chosen;
  const blocks = route?.blocks ?? [];
  const placed = new Set(blocks.map(({ agent }) => agent));
  const bench = setup.agents
    .map(({ name }) => name)
    .filter((name) => !placed.has(name));
  const isSelected = (agent: string) =>
    selected?.kind === 'agent' && selected.name === agent;

  const addAgent = () => {
    const name = findFreeName(
      NEW_AGENT,
      setup.agents.map((agent) => agent.name)
    );
    hire.mutate(
      { project, agent: { name, ...FRESH } },
      { onSuccess: () => onSelect({ kind: 'agent', name }) }
    );
  };
  const addStep = () => {
    const id = toSlug(
      NEW_STEP,
      steps.map((step) => step.id)
    );
    const step: StepSchema = {
      id,
      name: NEW_STEP,
      kind: 'task',
      share: 'split',
    };
    saveFlow.mutate({ ...flow, steps: [...steps, step] });
    onSelect({ kind: 'step', id });
  };
  const addRoute = (draft: Draft) => {
    const next = createRoute(draft, flow);
    saveFlow.mutate({ ...flow, routes: [...flow.routes, next] });
    onOpen(next.id);
    onSelect(null);
  };
  const openRoute = (id: string) => {
    onOpen(id);
    // Its wires are other wires. A second click shows the route itself.
    if (id === route?.id || selected?.kind === 'wire') onSelect(null);
  };

  const findState = (to: string) => {
    if (refused?.blocks.includes(to)) return 'wrong';
    if (!drawn || !route || to === drawn.from) return;
    if (to === drawn.over) return 'over';
    const { from, when } = drawn;
    return checkWire(route, { from, to, when }, steps) ? 'shut' : 'open';
  };
  const renderPal = (agent: string, step: string | null) => (
    <Pal
      key={agent}
      agent={agent}
      scale={2}
      mascot={chooseMascot(agent, flow)}
      pose='idle'
      selected={isSelected(agent)}
      about={step ? `works on ${nameStep(step, steps)}` : 'waits on the bench'}
      nameless={step !== null}
      held={held?.agent === agent && held.from === step}
      onClick={() =>
        onSelect(isSelected(agent) ? null : { kind: 'agent', name: agent })
      }
      {...follow(agent, step)}
    />
  );
  const renderBlock = (agent: string, { id: step, kind }: StepSchema) => {
    const id = toBlockId({ step, agent });
    return (
      <Block
        key={id}
        id={id}
        state={findState(id)}
        selected={isSelected(agent)}
        pal={renderPal(agent, step)}
        onPull={pull(id, 'done')}
        onPullBack={kind === 'check' ? pull(id, 'failed') : undefined}
      >
        <strong>{nameAgent(agent)}</strong>
      </Block>
    );
  };
  const renderStep = (id: string) => {
    if (id === DONE) {
      return (
        <Block id={DONE} state={findState(DONE)}>
          <strong>
            {setup.copies ? 'Merge the work' : 'Nothing to merge'}
          </strong>
          <small>
            {setup.copies
              ? 'Always asks you first.'
              : 'Agents change the folder itself, because it has no git or no commit yet.'}
          </small>
        </Block>
      );
    }
    const step = steps.find((one) => one.id === id);
    if (!step) return null;
    return blocks
      .filter((block) => block.step === id)
      .map(({ agent }) => renderBlock(agent, step));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') onSelect(null);
    const isRemoving = event.key === 'Delete' || event.key === 'Backspace';
    if (!isRemoving || !route || selected?.kind !== 'wire') return;
    const { from, to } = selected;
    const isIt = (wire: RouteSchema['wires'][number]) =>
      wire.from === from && wire.to === to;
    change({ ...route, wires: route.wires.filter((wire) => !isIt(wire)) });
    onSelect(null);
    event.currentTarget
      .querySelector<HTMLElement>(`[data-block="${from}"] button`)
      ?.focus();
  };

  return (
    <section
      className='board-page setup'
      aria-label='Setup'
      onKeyDown={handleKeyDown}
    >
      {flowError && (
        <Problem text='That change was not saved.' error={flowError} />
      )}
      {hire.isError && (
        <Problem text='The agent could not be made.' error={hire.error} />
      )}
      <RouteBar flow={flow} route={route} onOpen={openRoute} onAdd={addRoute} />
      <div className='refusal' role='status'>
        {refused && <p>{refused.problem}</p>}
      </div>
      <Stage
        className={held ? 'dragging' : drawn ? 'drawing' : ''}
        steps={steps}
        places={bench.length + 1}
        lit={(id) =>
          held
            ? id === held.over
            : selected?.kind === 'step'
              ? id === selected.id
              : blocks.some(
                  ({ agent, step }) => step === id && isSelected(agent)
                )
        }
        renderTitle={({ id, name }) =>
          id === DONE ? (
            name
          ) : (
            <button
              type='button'
              aria-pressed={selected?.kind === 'step' && selected.id === id}
              onClick={() => onSelect({ kind: 'step', id })}
            >
              {name}
            </button>
          )
        }
        renderStep={renderStep}
        start={
          <Block
            id={START}
            state={findState(START)}
            onPull={pull(START, 'done')}
          >
            <button type='button' onClick={() => onSelect(null)}>
              You
              <span className='unseen'>, shows the settings of this route</span>
            </button>
          </Block>
        }
        end={
          <button
            type='button'
            className='new-step'
            disabled={steps.length >= MOST_STEPS}
            onClick={addStep}
          >
            <PixelIcon name='plus' />
            New step
          </button>
        }
        over={
          route && (
            <Wires
              route={route}
              steps={steps}
              drawn={drawn}
              selected={selected}
              onSelect={({ from, to }) => onSelect({ kind: 'wire', from, to })}
            />
          )
        }
      >
        <div className='slot'>
          <button
            type='button'
            className='hire'
            disabled={hire.isPending}
            onClick={addAgent}
          >
            <PixelIcon name='hire' scale={3} />
            <span className='pal-name'>New agent</span>
          </button>
        </div>
        {bench.map((agent) => (
          <div key={agent} className='slot'>
            {renderPal(agent, null)}
          </div>
        ))}
      </Stage>
    </section>
  );
};
