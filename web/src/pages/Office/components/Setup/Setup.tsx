import type { KeyboardEvent } from 'react';

import { Pal } from '../Pal/Pal';
import { Stage } from '../Stage/Stage';

import { Loop } from './components/Loop/Loop';
import { StepCard } from './components/StepCard/StepCard';
import { useDragPal } from './hooks/useDragPal';

import { PixelIcon } from '~/components/PixelIcon/PixelIcon';
import { Problem } from '~/components/Problem/Problem';
import { NEW_AGENT } from '~/constants/agents';
import {
  useFlowError,
  useSaveAgent,
  useSaveFlow,
  useSetupQuery,
} from '~/hooks/queries/setupQueries';
import { chooseMascot } from '~/utils/chooseMascot';
import { findFreeName } from '~/utils/findFreeName';
import { listCrew } from '~/utils/listCrew';
import { placeAgent } from '~/utils/placeAgent';
import type { AgentFormSchema, FlowSchema } from '~shared/board';

const FRESH: Omit<AgentFormSchema, 'name'> = {
  model: 'inherit',
  effort: null,
  may: ['read'],
  skills: [],
  reads: [],
  job: '',
};

type Props = {
  project: string;
  selected: string | null;
  onSelect: (agent: string | null) => void;
};

export const Setup = ({ project, selected, onSelect }: Props) => {
  const { data: setup, ...query } = useSetupQuery(project);
  const saveFlow = useSaveFlow(project);
  const flowError = useFlowError(project);
  const hire = useSaveAgent();

  const flow = setup?.flow;
  const findStep = (agent: string | null) =>
    flow?.places.find((place) => place.agent === agent)?.step ?? null;
  const { held, follow } = useDragPal((agent, step) => {
    onSelect(agent);
    if (!flow || findStep(agent) === step) return false;
    saveFlow.mutate(placeAgent(flow, agent, step));
    return true;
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

  const change = (changes: Partial<FlowSchema>) =>
    saveFlow.mutate({ ...flow, ...changes });
  const placed = listCrew(flow);
  const bench = setup.agents
    .map(({ name }) => name)
    .filter((name) => !placed.includes(name));
  const hasStep = (step: string) =>
    flow.places.some((place) => place.step === step);

  const addAgent = () => {
    const name = findFreeName(
      NEW_AGENT,
      setup.agents.map((agent) => agent.name)
    );
    hire.mutate(
      { project, agent: { name, ...FRESH } },
      { onSuccess: () => onSelect(name) }
    );
  };
  const renderPal = (agent: string, onBench: boolean) => (
    <Pal
      key={agent}
      agent={agent}
      mascot={chooseMascot(agent, flow)}
      pose='idle'
      selected={selected === agent}
      about={onBench ? 'waits on the bench' : 'has a step'}
      nameless={!onBench}
      held={held?.agent === agent}
      onClick={() => onSelect(selected === agent ? null : agent)}
      {...follow(agent)}
    />
  );
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onSelect(null);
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
      <Stage
        className={held ? 'dragging' : ''}
        places={bench.length + 1}
        lit={(step) => step === (held ? held.over : findStep(selected))}
        renderStep={(step) => {
          const agents = listCrew({
            places: flow.places.filter((place) => place.step === step),
          });
          return (
            <>
              <div className='slot'>
                <div className='perch'>
                  {agents.map((agent) => renderPal(agent, false))}
                </div>
                <StepCard
                  step={step}
                  agents={agents}
                  flow={flow}
                  copies={setup.copies}
                  onChange={change}
                />
              </div>
              {step === 'review' && hasStep('review') && hasStep('doing') && (
                <Loop
                  rounds={flow.rounds}
                  onChange={(rounds) => change({ rounds })}
                />
              )}
            </>
          );
        }}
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
            {renderPal(agent, true)}
          </div>
        ))}
      </Stage>
    </section>
  );
};
