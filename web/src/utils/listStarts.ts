import type { RouteSchema } from '~shared/board';
import { readBlockId } from '~shared/routes/readBlockId';
import { START } from '~shared/steps';

/** The agents that new tickets go to. */
export const listStarts = ({ wires }: Pick<RouteSchema, 'wires'>): string[] =>
  wires
    .filter(({ from }) => from === START)
    .flatMap(({ to }) => readBlockId(to).agent ?? []);
