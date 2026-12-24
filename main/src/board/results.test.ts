import { describe, expect, it } from 'vitest';

import type { Way } from './listWays';
import { RESULTS, toOutputFormat } from './results';

const way = (key: string): Way => ({
  ...{ key, to: key, route: 'feature', ask: false, hint: '' },
});
const read = (...args: Parameters<typeof toOutputFormat>) =>
  toOutputFormat(...args).schema as unknown as {
    properties: Record<string, { enum?: string[]; description?: string }>;
    required: string[];
  };

describe('toOutputFormat', () => {
  it('only asks who is next when there is a choice', () => {
    const one = read('build', [way('review/ann')]);
    expect(Object.keys(one.properties)).toEqual(['done', 'message']);
    const two = read('build', [way('review/ann'), way('done')]);
    expect(two.properties.next?.enum).toEqual(['review/ann', 'done']);
    expect(two.required).toContain('next');
  });
  it('asks a splitter who is next for each ticket', () => {
    const { properties } = read('split', [way('doing/a'), way('doing/b')]);
    expect(properties.next).toBeUndefined();
    expect(JSON.stringify(properties.tickets)).toContain(
      '"enum":["doing/a","doing/b"]'
    );
  });
  it('asks the last one for the whole answer', () => {
    const last = read('task', [way('done')]).properties.message;
    expect(last?.description).toContain('your whole answer');
    const more = read('task', [way('review/ann')]).properties.message;
    expect(more?.description).not.toContain('whole answer');
  });
  it('still understands an agent that names nobody', () => {
    const value = { done: true, message: 'Ok' };
    expect(RESULTS.task.parse(value)).toEqual(value);
  });
});
