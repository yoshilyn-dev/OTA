import { createArc } from './createArc';

export type Places = Map<string, DOMRect>;

const SLIDE = { duration: 800, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };
export const JUMP_TAKES = 700;

const findAll = (box: HTMLElement, selector: string) => [
  ...box.querySelectorAll<HTMLElement>(selector),
];

export const findPlaces = (box: HTMLElement): Places =>
  new Map(
    findAll(box, '[data-key]').map((element) => [
      element.dataset.key ?? '',
      element.getBoundingClientRect(),
    ])
  );

const measureAway = (element: HTMLElement, before: DOMRect) => {
  const now = element.getBoundingClientRect();
  return { x: before.left - now.left, y: before.top - now.top };
};
const isAway = ({ x, y }: { x: number; y: number }) =>
  Math.abs(x) > 1 || Math.abs(y) > 1;

/** Added to a slide that still goes on, so that one never stops or jumps. */
const move = (element: HTMLElement, points: string[], timing: object) =>
  element.animate(
    points.map((transform) => ({ transform })),
    {
      ...timing,
      composite: element.getAnimations().length ? 'add' : 'replace',
    }
  );

export const glide = (box: HTMLElement, before: Places) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  for (const ticket of findAll(box, '.ticket')) {
    const was = before.get(ticket.dataset.key ?? '');
    if (!was) {
      ticket.animate(
        [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }],
        { duration: 420, easing: SLIDE.easing }
      );
      continue;
    }
    const away = measureAway(ticket, was);
    const row = ticket.parentElement;
    if (!row || !isAway(away)) continue;
    move(row, [`translate(${away.x}px, ${away.y}px)`, 'none'], SLIDE);
  }

  // After the tickets, because an agent rides along on the one it stands on.
  for (const pal of findAll(box, '.pal')) {
    const was = before.get(pal.dataset.key ?? '');
    const away = was && measureAway(pal, was);
    if (!away || !isAway(away)) continue;
    move(pal, createArc(away.x, away.y), { duration: JUMP_TAKES });
    pal
      .closest('.slot')
      ?.animate([{ zIndex: 5 }, { zIndex: 5 }], { duration: JUMP_TAKES });
  }
};
