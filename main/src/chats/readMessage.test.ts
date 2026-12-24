import { describe, expect, it } from 'vitest';

import { describeMissed } from './describeMissed';
import { type RawMessage, readMessage } from './readMessage';

import type { ChatItem } from '~shared/contract';

const step: ChatItem = {
  id: 't1',
  kind: 'step',
  label: 'Read',
  detail: 'a.ts',
  state: 'running',
};
const read = (message: RawMessage) =>
  readMessage({ uuid: 'u', ...message }, 'D:\\shop', (id) =>
    id === 't1' ? step : undefined
  );
const yours = (content: unknown, rest = {}) =>
  read({ type: 'user', message: { content }, ...rest });

describe('readMessage', () => {
  it('splits a reply into words and steps', () => {
    const content = [
      { type: 'text', text: 'Looking.' },
      { type: 'tool_use', id: 't1', name: 'Read', input: { file_path: 'a' } },
    ];
    const items = read({ type: 'assistant', message: { content } });
    expect(items).toMatchObject([
      { kind: 'claude', text: 'Looking.' },
      { id: 't1', kind: 'step', state: 'running' },
    ]);
  });
  it('finishes the step a result belongs to', () => {
    const result = { type: 'tool_result', tool_use_id: 't1', content: 'Hi' };
    expect(yours([result])).toEqual([{ ...step, state: 'done', output: 'Hi' }]);
    expect(yours([{ ...result, is_error: true }])).toMatchObject([
      { state: 'failed' },
    ]);
    const refused = { ...result, is_error: true, content: 'The user said no.' };
    expect(yours([refused])).toMatchObject([{ state: 'stopped' }]);
  });
  it('shows your words, pictures and commands', () => {
    const picture = { type: 'image' };
    expect(yours([picture, { type: 'text', text: 'See?' }])).toMatchObject([
      { kind: 'you', text: 'See?', images: 1 },
    ]);
    const command =
      '<command-name>/compact</command-name>\n<command-args>short</command-args>';
    expect(yours(command)).toMatchObject([{ text: '/compact short' }]);
    const printed =
      '<local-command-stdout>\x1b[1mSet to\x1b[22m `opus`</local-command-stdout>';
    expect(yours(printed)).toMatchObject([
      { kind: 'note', text: 'Set to opus' },
    ]);
  });
  it('shows what Claude was told of another window apart from your words', () => {
    const text = describeMissed(
      [{ id: 'c', kind: 'claude', text: 'Hi' }],
      'last'
    );
    const own = { type: 'text', text: 'Next' };
    expect(yours([{ type: 'text', text }, own])).toMatchObject([
      { id: 'u-missed', kind: 'step' },
      { id: 'u', kind: 'you', text: 'Next' },
    ]);
  });
  it.each([
    ['a helper', { parent_tool_use_id: 't9' }, 'Hello'],
    ['a hidden note', { is_meta: true }, 'Hello'],
    ['a reminder', {}, '<system-reminder>x</system-reminder>'],
  ])('leaves out %s', (_, rest, text) => {
    expect(yours(text, rest)).toEqual([]);
  });
  it('says where a chat was stopped or summarised', () => {
    expect(yours('[Request interrupted by user]')).toMatchObject([
      { kind: 'note', text: 'Stopped.' },
    ]);
    expect(yours('Long…', { isCompactSummary: true })).toMatchObject([
      { kind: 'note' },
    ]);
  });
});
