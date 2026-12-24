import type { ChatItem } from '~shared/contract';

export type StepItem = Extract<ChatItem, { kind: 'step' }>;
export type FeedRow =
  | Exclude<ChatItem, StepItem>
  | { id: string; kind: 'steps'; steps: StepItem[] };

export const groupSteps = (items: ChatItem[]): FeedRow[] => {
  const rows: FeedRow[] = [];
  for (const item of items) {
    const last = rows.at(-1);
    if (item.kind !== 'step') rows.push(item);
    else if (last?.kind === 'steps') last.steps.push(item);
    else rows.push({ id: item.id, kind: 'steps', steps: [item] });
  }
  return rows;
};
