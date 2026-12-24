import { expect, it } from 'vitest';

import { addOthers } from './addOthers';

it('puts back what another window said, and what you typed meanwhile', () => {
  const line = (
    uuid: string,
    parentUuid: string | null,
    entrypoint: string,
    timestamp: string
  ) => ({ type: 'user', uuid, parentUuid, entrypoint, timestamp });
  const attachment = {
    type: 'queued_command',
    commandMode: 'prompt',
    prompt: 'Wait',
  };
  const lines = [
    line('start', null, 'sdk-ts', '1'),
    line('app', 'start', 'sdk-ts', '3'),
    line('terminal', 'start', 'cli', '2'),
    { ...line('typed', 'app', 'sdk-ts', '4'), type: 'attachment', attachment },
    line('end', 'typed', 'sdk-ts', '5'),
  ];
  const read = ['start', 'app', 'end'].map((uuid) => ({ type: 'user', uuid }));
  expect(addOthers(read, lines).map(({ uuid }) => uuid)).toEqual([
    'start',
    'terminal',
    'app',
    'typed',
    'end',
  ]);
  expect(addOthers(read, [])).toEqual(read);
});

it('leaves out what was typed before a summary', () => {
  const typed = (uuid: string, timestamp: string, parentUuid: string) => ({
    type: 'attachment',
    uuid,
    parentUuid,
    timestamp,
    attachment: { type: 'queued_command', commandMode: 'prompt', prompt: 'Hi' },
  });
  const lines = [
    { type: 'user', uuid: 'start', timestamp: '1' },
    typed('old', '2', 'start'),
    { type: 'user', uuid: 'summary', timestamp: '3', logicalParentUuid: 'old' },
    typed('new', '4', 'summary'),
    typed('newer', '5', 'new'),
    { type: 'user', uuid: 'end', timestamp: '6', parentUuid: 'newer' },
  ];
  const read = ['summary', 'end', 'unsaved'].map((uuid) => ({
    type: 'user',
    uuid,
  }));
  expect(addOthers(read, lines).map(({ uuid }) => uuid)).toEqual([
    'summary',
    'new',
    'newer',
    'end',
    'unsaved',
  ]);
});
