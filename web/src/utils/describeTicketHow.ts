import type { TicketHow } from './fitTicketHow';
import { nameModel } from './nameModel';

import { EFFORT_TEXT } from '~/constants/efforts';

/** Empty when every agent uses its own. */
export const describeTicketHow = ({ model, effort }: TicketHow): string =>
  [
    model && nameModel(model),
    effort && `${EFFORT_TEXT[effort].name.toLowerCase()} effort`,
  ]
    .filter(Boolean)
    .join(', ');
