import { expect, it } from 'vitest';

import { listUsedProjects } from './listUsedProjects';

const day = (projects: Record<string, number>) => ({
  day: '2026-12-25',
  tokens: 0,
  projects,
});

it('adds up the days, biggest project first', () => {
  const days = [
    day({ 'D:\\shop': 5, 'D:\\blog': 7 }),
    day({}),
    day({ 'D:\\shop': 4 }),
  ];
  expect(listUsedProjects(days)).toEqual([
    { path: 'D:\\shop', name: 'shop', tokens: 9 },
    { path: 'D:\\blog', name: 'blog', tokens: 7 },
  ]);
});

it('tells two folders with the same name apart', () => {
  const days = [day({ 'D:\\shop\\api': 3, 'D:\\blog\\api': 2, 'D:\\web': 1 })];
  expect(listUsedProjects(days).map(({ name }) => name)).toEqual([
    'shop/api',
    'blog/api',
    'web',
  ]);
});
