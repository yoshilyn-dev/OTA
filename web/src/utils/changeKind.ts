import type { FlowSchema, KindSchema, WireSchema } from '~shared/board';
import { createWire } from '~shared/routes/createWire';
import { readBlockId } from '~shared/routes/readBlockId';

/** A step that becomes a commit asks you first, like one that always was. */
export const changeKind = (
  flow: FlowSchema,
  id: string,
  kind: KindSchema
): FlowSchema => {
  const steps = flow.steps.map((step) =>
    step.id === id ? { ...step, kind } : step
  );
  if (kind !== 'commit') return { ...flow, steps };
  const isBackTo = ({ when, to }: WireSchema) =>
    when === 'failed' && readBlockId(to).step === id;
  const routes = flow.routes.map((route) => ({
    ...route,
    wires: route.wires
      .filter((wire) => !isBackTo(wire))
      .map((wire) => ({
        ...wire,
        ask: wire.ask || createWire(wire, steps).ask,
      })),
  }));
  return { ...flow, steps, routes };
};
