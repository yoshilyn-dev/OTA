import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WholeBoard } from './board/listNews';
import { createNotices } from './createNotices';

type Fake = {
  options: { title: string };
  isClosed: boolean;
  emit: (name: string) => void;
};
const { fakes } = vi.hoisted(() => ({ fakes: [] as Fake[] }));

vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events');
  class Notification extends EventEmitter {
    isClosed = false;
    constructor(readonly options: { title: string }) {
      super();
    }
    show() {
      fakes.push(this);
    }
    close() {
      this.isClosed = true;
    }
  }
  return { Notification };
});

const SHOP = 'C:\\shop';
const board = (need: 'go' | 'merge' | null): WholeBoard => ({
  tickets: [
    {
      ...{ id: 7, request: 7, title: 'File', step: 'doing', need },
      ...{ state: need ? 'yours' : 'working', problem: '', runCount: 1 },
    },
  ],
  asks: [],
  paused: false,
  limit: null,
});

describe('createNotices', () => {
  let root = '';
  let isFront = false;
  const onOpen = vi.fn();
  const open = () =>
    createNotices({
      file: join(root, 'notices.json'),
      icon: '',
      isInFront: () => isFront,
      onOpen,
    });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'office-notices-'));
    isFront = false;
    fakes.length = 0;
    onOpen.mockClear();
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('opens the ticket you click', async () => {
    const notices = await open();
    notices.tell(SHOP, board('go'), board(null));
    expect(fakes.map(({ options }) => options.title)).toEqual([
      'Ticket 7 needs you',
    ]);
    fakes[0]?.emit('click');
    expect(onOpen).toHaveBeenCalledWith({ project: SHOP, ticket: 7 });
  });

  it('says nothing while Office is in front', async () => {
    const notices = await open();
    isFront = true;
    notices.tell(SHOP, board('go'), board(null));
    isFront = false;
    notices.tell(SHOP, board('go'), board('go'));
    expect(fakes).toEqual([]);
  });

  it('stays off after a restart, and takes back what it showed', async () => {
    const notices = await open();
    expect(notices.isOn()).toBe(true);
    notices.tell(SHOP, board('go'), board(null));
    await notices.turn(false);
    expect(fakes[0]?.isClosed).toBe(true);
    const later = await open();
    expect(later.isOn()).toBe(false);
    later.tell(SHOP, board('go'), board(null));
    expect(fakes).toHaveLength(1);
    await later.turn(true);
    later.tell(SHOP, board('go'), board(null));
    expect(fakes).toHaveLength(2);
  });

  it('shows only the latest of a ticket, and tells projects apart', async () => {
    const notices = await open();
    notices.tell(SHOP, board('go'), board(null));
    notices.tell('C:\\blog', board('go'), board(null));
    notices.tell(SHOP, board('merge'), board('go'));
    expect(fakes.map(({ isClosed }) => isClosed)).toEqual([true, false, false]);
    notices.closeAll();
    expect(fakes.every(({ isClosed }) => isClosed)).toBe(true);
  });
});
