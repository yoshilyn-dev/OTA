import { Notification } from 'electron';
import { z } from 'zod';

import { listNews, type WholeBoard } from './board/listNews';
import { createStore } from './createStore';

import type { TicketPayloadSchema } from '~shared/contract';

type Props = {
  file: string;
  icon: string;
  isInFront: () => boolean;
  onOpen: (ticket: TicketPayloadSchema) => void;
};

export const createNotices = async (props: Props) => {
  const { file, icon, isInFront, onOpen } = props;
  const store = createStore(file, z.boolean(), true);
  // Windows keeps them in its list, and a click there needs them too.
  const shown = new Map<string, Notification>();
  let on = await store.read();

  const closeAll = () => {
    for (const notice of shown.values()) notice.close();
    shown.clear();
  };

  return {
    isOn: () => on,
    turn: async (next: boolean) => {
      await store.change(() => next);
      on = next;
      if (!on) closeAll();
    },
    tell: (project: string, now: WholeBoard, before: WholeBoard | null) => {
      if (!on || isInFront()) return;
      for (const { ticket, title, body } of listNews(before, now)) {
        const key = `${ticket} ${project}`;
        shown.get(key)?.close();
        const notice = new Notification({ title, body, icon });
        notice.on('click', () => onOpen({ project, ticket }));
        notice.on('failed', (_, problem) => console.error(problem));
        notice.show();
        shown.set(key, notice);
      }
    },
    closeAll,
  };
};
