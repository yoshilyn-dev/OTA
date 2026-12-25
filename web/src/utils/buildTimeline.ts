import type { SaidSchema, TicketSchema } from '~shared/board';
import type { SpokenSchema } from '~shared/contract';
import { DONE } from '~shared/steps';

/** The board keeps no more than this, over all its tickets together. */
const MOST_SAID = 300;

type Run = TicketSchema['runs'][number];
type Word = { id: string; at: number } & (
  | { kind: 'said'; said: SaidSchema }
  | { kind: 'chat'; said?: never; chatId: string; agent: string; text: string }
);
type Move = { id: string; at: number; kind: 'move'; from: string; to: string };
export type TimelineItem = Word | Move;
export type TimelineNotice = { kind: 'chat'; run: Run } | { kind: 'said' };

type Props = {
  ticket: Pick<TicketSchema, 'id' | 'runs' | 'at'>;
  said: SaidSchema[];
  chats: SpokenSchema[];
};

/** Runs have no time of their own, so this looks for their first sign. */
const findStarts = (runs: Run[], words: Word[]) => {
  let since = 0;
  return runs.map(({ agent, chatId }) => {
    const find = (isSign: (word: Word) => boolean) =>
      words.findIndex((word, index) => index >= since && isSign(word));
    const spoke = find(
      (word) => word.kind === 'chat' && word.chatId === chatId
    );
    const index =
      spoke >= 0
        ? spoke
        : find(({ said }) => said?.to === agent || said?.from === agent);
    const sign = words[index];
    if (!sign) return undefined;
    // It starts after what it was asked, and before what it said itself.
    since = sign.said?.to === agent ? index + 1 : index;
    return { index: since, at: sign.at };
  });
};

export const buildTimeline = ({ ticket, said, chats }: Props) => {
  const { runs } = ticket;
  // An agent that came back went on in the same chat.
  const once = runs.filter(
    ({ chatId }, index) =>
      runs.findIndex((run) => run.chatId === chatId) === index
  );
  const saved = once.map((run) => ({
    run,
    chat: chats.find(({ chatId }) => chatId === run.chatId),
  }));
  const words: Word[] = [
    ...said
      .filter((one) => one.ticket === ticket.id)
      .map((one) => ({
        id: one.id,
        at: one.at,
        kind: 'said' as const,
        said: one,
      })),
    ...saved.flatMap(({ run: { agent, chatId }, chat }) =>
      (chat?.lines ?? []).map(({ id, at, text }) => ({
        id: `${chatId} ${id}`,
        at,
        kind: 'chat' as const,
        chatId,
        agent,
        text,
      }))
    ),
  ].toSorted((a, b) => a.at - b.at);

  const end = words.findLastIndex(({ at }) => at <= ticket.at) + 1;
  const places = [
    ...findStarts(runs, words.slice(0, end)),
    { index: end, at: ticket.at },
  ];
  const steps = [...runs.map(({ step }) => step), DONE];
  const moves = steps.flatMap((to, i) => {
    const from = steps[i - 1];
    // Without any sign, it only came before the next one.
    const place = places.slice(i).find((one) => one !== undefined);
    if (!from || from === to || !place) return [];
    const { index, at } = place;
    return [
      { index, move: { id: `move ${i}`, at, kind: 'move' as const, from, to } },
    ];
  });
  const listMoves = (place: number): TimelineItem[] =>
    moves.flatMap(({ index, move }) => (index === place ? [move] : []));
  const items: TimelineItem[] = [
    ...words.flatMap((word, index) => [...listMoves(index), word]),
    ...listMoves(words.length),
  ];

  const firstSpoken =
    words.find(({ kind }) => kind === 'chat')?.at ?? -Infinity;
  const oldestSaid = said[0]?.at ?? 0;
  const notices: TimelineNotice[] = saved.flatMap(({ run, chat }) =>
    !chat || chat.missing ? [{ kind: 'chat' as const, run }] : []
  );
  if (said.length >= MOST_SAID && oldestSaid > firstSpoken) {
    notices.push({ kind: 'said' });
  }
  return { items, notices };
};
