import { describe, expect, it } from 'vitest';

import { applyEvent } from './applyEvent';
import type { ChatState, OfficeEvent } from './contract';

const EMPTY: ChatState = {
  id: 'a',
  project: 'C:/shop',
  title: 'Shop',
  items: [],
  live: '',
  busy: false,
  asks: [],
  running: null,
  plan: false,
};
type Bare = OfficeEvent extends infer E
  ? E extends OfficeEvent
    ? Omit<E, 'seq' | 'chatId'>
    : never
  : never;
const play = (events: Bare[]) =>
  events
    .map((event, seq) => ({ ...event, seq, chatId: 'a' }) as OfficeEvent)
    .reduce(applyEvent, EMPTY);
const step = (state: 'running' | 'done'): Bare => ({
  kind: 'item',
  data: { id: 's', kind: 'step', label: 'Read', detail: 'a.ts', state },
});

describe('applyEvent', () => {
  it('swaps the live words for the finished message', () => {
    const { items, live, busy } = play([
      { kind: 'started' },
      { kind: 'text', data: { text: 'Hel' } },
      { kind: 'text', data: { text: 'lo' } },
      { kind: 'item', data: { id: 'm', kind: 'claude', text: 'Hello' } },
      { kind: 'ended', data: { stopped: false } },
    ]);
    expect({ items, live, busy }).toEqual({
      items: [{ id: 'm', kind: 'claude', text: 'Hello' }],
      live: '',
      busy: false,
    });
  });
  it('updates a step in place', () => {
    const { items } = play([step('running'), step('done')]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ state: 'done' });
  });
  it('keeps half an answer and ends open steps when it is stopped', () => {
    const { items } = play([
      step('running'),
      { kind: 'text', data: { text: 'Half' } },
      { kind: 'ended', data: { stopped: true } },
    ]);
    expect(items).toMatchObject([
      { state: 'stopped' },
      { kind: 'claude', text: 'Half' },
      { kind: 'note', text: 'Stopped.' },
    ]);
  });
  it('says only once that a turn was stopped', () => {
    const note = { id: 'n', kind: 'note', text: 'Stopped.' } as const;
    const { items } = play([
      { kind: 'item', data: note },
      { kind: 'ended', data: { stopped: true } },
    ]);
    expect(items).toEqual([note]);
  });
  it('adds what was said elsewhere, and keeps the reply being written', () => {
    const said = { id: 'm', kind: 'claude', text: 'There' } as const;
    const { items, live } = play([
      { kind: 'text', data: { text: 'Half' } },
      { kind: 'elsewhere', data: { items: [said] } },
    ]);
    expect({ items, live }).toEqual({ items: [said], live: 'Half' });
  });
  it('takes away a question once it is answered, or when Claude is gone', () => {
    const ask = (id: string): Bare => ({
      kind: 'ask',
      data: { id, kind: 'plan', plan: 'Do it' },
    });
    const answered: Bare = { kind: 'answered', data: { askId: 'one' } };
    expect(play([ask('one'), ask('two'), answered]).asks).toHaveLength(1);
    const ended: Bare = { kind: 'ended', data: { stopped: false } };
    expect(play([ask('one'), ended]).asks).toHaveLength(1);
    const closed: Bare = { kind: 'closed', data: { problem: 'Gone.' } };
    expect(play([ask('one'), closed])).toMatchObject({
      asks: [],
      items: [{ kind: 'note', text: 'Gone.' }],
    });
  });
});
