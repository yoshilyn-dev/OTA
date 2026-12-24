import type { FlowSchema, RouteSchema } from '../board';
import { toSlug } from '../toSlug';

import { addBlock } from './addBlock';
import { findKind } from './findKind';
import { removeBlock } from './removeBlock';
import { toBlockId } from './toBlockId';

const DRAFTS = {
  feature: ['Feature', 'New things and bigger changes'],
  quick: ['Quick fix', 'Small changes where it is clear what to do'],
  question: ['Question', 'Questions about the project. Nothing gets changed'],
  empty: ['New route', ''],
} as const;

/** A new route to start from, with the people of your first route. */
export const draftRoute = (
  draft: keyof typeof DRAFTS,
  { steps, routes }: Pick<FlowSchema, 'steps' | 'routes'>
): RouteSchema => {
  const [name, about] = DRAFTS[draft];
  const id = toSlug(
    name,
    routes.map((route) => route.id)
  );
  const [first] = routes;
  const empty: RouteSchema = { id, name, about, blocks: [], wires: [] };
  if (!first || draft === 'empty') return empty;
  if (draft === 'feature') return { ...first, id, name, about };
  const isKind = (kinds: string[], step: string) =>
    kinds.includes(findKind(steps, step) ?? '');
  if (draft === 'question') {
    const one =
      first.blocks.find(({ step }) => isKind(['spec', 'task'], step)) ??
      first.blocks[0];
    return one ? addBlock(empty, one, steps) : empty;
  }
  return first.blocks
    .filter(({ step }) => isKind(['spec', 'split'], step))
    .reduce<RouteSchema>(
      (route, block) => removeBlock(route, toBlockId(block)),
      {
        ...first,
        ...{ id, name, about },
      }
    );
};
