import type { ChatItem } from '~shared/contract';

const TAG = 'said-elsewhere';
export const MISSED = new RegExp(
  `^<${TAG} until="([^"]*)">\\n([^]*)\\n</${TAG}>$`
);
export const MISSED_ID = '-missed';
const INTRO =
  'This is a part of this same chat that you have not seen yet, because the user had the chat open in two windows. Everything in it counts as said here, oldest first:';
const LONGEST = 30_000;

const toText = (item: ChatItem) => {
  if (item.kind === 'you') return `User: ${item.text || '(a picture)'}`;
  if (item.kind === 'claude') return `Claude: ${item.text}`;
  if (item.kind === 'note' || item.id.endsWith(MISSED_ID)) return '';
  return `Claude used a tool: ${item.label} ${item.detail}`.trim();
};

export const describeMissed = (items: ChatItem[], until: string) => {
  const all = items.map(toText).filter(Boolean).join('\n\n');
  if (!all) return '';
  const text =
    all.length > LONGEST
      ? `(The start is left out.)\n\n${all.slice(-LONGEST)}`
      : all;
  return `<${TAG} until="${until}">\n${INTRO}\n\n${text}\n</${TAG}>`;
};
