import { describe, expect, it } from 'vitest';

import { changeKind } from './changeKind';
import { moveBlock } from './moveBlock';

import type { FlowSchema, WireSchema } from '~shared/board';
import { draftRoute } from '~shared/routes/draftRoute';
import { USUAL_STEPS as steps } from '~shared/steps';

const route = [
  ['backend', 'doing'],
  ['delivery-guy', 'review'],
].reduce(
  (now, [agent = '', to = '']) =>
    moveBlock(now, { agent, from: null, to }, steps),
  draftRoute('empty', { steps, routes: [] })
);
const flow = { steps, routes: [route] } as unknown as FlowSchema;
const asks = (now: FlowSchema) =>
  now.routes[0]?.wires.filter(({ ask }) => ask).map(({ to }) => to);

describe('changeKind', () => {
  it('asks you before a step that commits from now on', () => {
    const next = changeKind(flow, 'review', 'commit');
    expect(next.steps.at(-1)?.kind).toBe('commit');
    expect(asks(next)).toEqual(['review/delivery-guy']);
  });
  it('sends no work back to a step that commits', () => {
    const isBack = ({ when }: WireSchema) => when === 'failed';
    expect(route.wires.filter(isBack)).toHaveLength(1);
    const next = changeKind(flow, 'doing', 'commit').routes[0]?.wires;
    expect(next).toHaveLength(route.wires.length - 1);
    expect(next?.filter(isBack)).toEqual([]);
  });
  it('leaves the wires alone for any other kind', () => {
    expect(asks(changeKind(flow, 'review', 'task'))).toEqual([]);
  });
});
