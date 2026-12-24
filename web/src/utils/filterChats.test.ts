import { describe, expect, it } from 'vitest';

import { filterChats } from './filterChats';

import type { ChatSummarySchema } from '~shared/contract';

const chat = (id: string, title: string, first: string, name: string) =>
  ({
    id,
    title,
    first,
    project: `D:\\${name}`,
    projectName: name,
    startedAt: null,
    lastUsed: 0,
  }) satisfies ChatSummarySchema;

const CHATS = [
  chat('a', 'Fix the login', 'It fails on Safari', 'shop'),
  chat('b', 'Login page colors', 'Make it darker', 'blog'),
];
const ids = (find: string, project = '') =>
  filterChats(CHATS, find, project).map(({ id }) => id);

describe('filterChats', () => {
  it('finds words in any order and any case', () => {
    expect(ids('LOGIN fix')).toEqual(['a']);
    expect(ids('login')).toEqual(['a', 'b']);
  });
  it('looks in the first message and the project name too', () => {
    expect(ids('safari')).toEqual(['a']);
    expect(ids('blog')).toEqual(['b']);
  });
  it('keeps to one project', () => {
    expect(ids('', 'D:\\blog')).toEqual(['b']);
    expect(ids('safari', 'D:\\blog')).toEqual([]);
  });
});
