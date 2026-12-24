import { formatTokens } from './formatTokens';

import type { FlowSchema, TicketSchema } from '~shared/board';

const NEAR = 0.8;

type Used = Pick<
  TicketSchema,
  'runCount' | 'runsFrom' | 'tokens' | 'tokensFrom'
>;

/** Only since your last yes, because that is what the limits count. */
export const describeNearLimit = (
  { runCount, runsFrom, tokens, tokensFrom }: Used,
  { mostRuns, mostTokens }: Pick<FlowSchema, 'mostRuns' | 'mostTokens'>
): string => {
  const runs = runCount - runsFrom;
  const used = tokens - tokensFrom;
  return [
    runs >= mostRuns * NEAR && `${runs} of ${mostRuns} agent runs`,
    used >= mostTokens * NEAR &&
      `${formatTokens(used)} of ${formatTokens(mostTokens)} tokens`,
  ]
    .filter(Boolean)
    .join(', ');
};
