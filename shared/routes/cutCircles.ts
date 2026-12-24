import type { WireSchema } from '../board';

import { findCircle } from './findCircle';

/** Leaves out each wire that would close a circle with the ones before it. */
export const cutCircles = (wires: WireSchema[]): WireSchema[] => {
  const kept: WireSchema[] = [];
  for (const wire of wires) {
    if (wire.when === 'failed' || !findCircle(kept, wire)) kept.push(wire);
  }
  return kept;
};
