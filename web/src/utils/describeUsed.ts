import { formatTokens } from './formatTokens';

export const describeUsed = (runs: number, tokens: number): string =>
  `${runs} agent run${runs === 1 ? '' : 's'} and ${formatTokens(tokens)} new tokens`;
