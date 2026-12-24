import { listStarts } from './listStarts';

import type { FlowSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';
import { findKind } from '~shared/routes/findKind';
import { listUsable } from '~shared/routes/listUsable';
import { readBlockId } from '~shared/routes/readBlockId';
import { START } from '~shared/steps';

export type Choice = {
  /** Empty for Automatic. */
  value: string;
  name: string;
  about: string;
  /** Who gets it. More than one means whoever is free. */
  starts: string[];
  route?: string;
  agent?: string;
};

/** The ways a new request can go. The first one is the usual one. */
export const listChoices = (
  flow: Pick<FlowSchema, 'routes' | 'steps'>
): Choice[] => {
  const usable = listUsable(flow);
  const [first] = usable;
  if (!first || usable.length < 2) return [];
  const starts = listStarts(first);
  const start = first.wires.find(({ from }) => from === START)?.to ?? '';
  const { step } = readBlockId(start);
  const kind = findKind(flow.steps, step);
  const automatic: Choice = {
    value: '',
    name: 'Automatic',
    about: 'The first agent picks',
    starts,
  };
  return [
    ...(kind === 'spec' && starts.length === 1 ? [automatic] : []),
    ...usable.flatMap((route): Choice[] => {
      const { id, name, about } = route;
      const all = listStarts(route);
      const whole = { value: id, name, about, starts: all, route: id };
      if (all.length < 2) return [whole];
      return [
        whole,
        ...all.map((agent) => ({
          value: `${id}/${agent}`,
          name: `${name}, ${nameAgent(agent)}`,
          about,
          starts: [agent],
          route: id,
          agent,
        })),
      ];
    }),
  ];
};
