import { type RefObject, useEffect, useRef } from 'react';

import { drawEnvelope } from '~/utils/drawEnvelope';
import type { SaidSchema } from '~shared/board';

const FLIES_FOR = 850;
const HEIGHT = 70;
const MOST = 4;

const HALF = 16;
const YOU = 150;

const findPal = (box: HTMLElement, who: string) =>
  box.querySelector(`[data-agent="${CSS.escape(who)}"]`);

const fly = (box: HTMLElement, from: string, to: string) => {
  const envelope = drawEnvelope();
  envelope.className = 'envelope';
  const sentAt = performance.now();

  const find = (who: string) => {
    const edge = box.getBoundingClientRect();
    const pal = findPal(box, who)?.getBoundingClientRect();
    return pal
      ? { x: pal.left - edge.left + pal.width / 2, y: pal.top - edge.top }
      : { x: edge.width, y: edge.height - YOU };
  };
  const step = (now: number) => {
    const done = Math.max(0, (now - sentAt) / FLIES_FOR);
    if (done >= 1 || !box.isConnected) return envelope.remove();
    const eased = done * done * (3 - 2 * done);
    const start = find(from);
    const end = find(to);
    const x = start.x + (end.x - start.x) * eased - HALF;
    const y =
      start.y + (end.y - start.y) * eased - Math.sin(Math.PI * eased) * HEIGHT;
    envelope.style.transform = `translate(${x}px, ${y}px)`;
    if (!envelope.isConnected) box.append(envelope);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

export const useMail = (box: RefObject<HTMLElement>, said: SaidSchema[]) => {
  const known = useRef<Set<string>>();

  useEffect(() => {
    const before = known.current;
    known.current = new Set(said.map(({ id }) => id));
    const mail = said
      .filter(({ id, to }) => to && before && !before.has(id))
      .slice(-MOST);
    if (
      !box.current ||
      !mail.length ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    for (const { from, to } of mail) {
      if (!findPal(box.current, from) && !findPal(box.current, to ?? '')) {
        continue;
      }
      fly(box.current, from, to ?? '');
    }
  }, [box, said]);
};
