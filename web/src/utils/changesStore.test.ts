import { beforeEach, describe, expect, it, vi } from 'vitest';

import { changesStore } from './changesStore';

const SHOP = 'D:\\shop';
const SITE = 'D:\\shop/site';

describe('changesStore', () => {
  beforeEach(() => {
    changesStore.clear(SHOP);
    changesStore.clear(SITE);
  });

  it('starts without ticks and without a message', () => {
    expect(changesStore.read(SHOP)).toEqual({ ticked: [], message: '' });
  });
  it('keeps the ticks and the message of each repository apart', () => {
    changesStore.setTicked(SHOP, ['a.ts']);
    changesStore.setMessage(SHOP, 'Fix the login');
    changesStore.setTicked(SITE, ['b.ts']);
    expect(changesStore.read(SHOP)).toEqual({
      ticked: ['a.ts'],
      message: 'Fix the login',
    });
    expect(changesStore.read(SITE)).toEqual({ ticked: ['b.ts'], message: '' });
  });
  it('clears one repository and leaves the others alone', () => {
    changesStore.setTicked(SHOP, ['a.ts']);
    changesStore.setMessage(SHOP, 'Fix the login');
    changesStore.setTicked(SITE, ['b.ts']);
    changesStore.setMessage(SITE, 'New page');
    changesStore.clear(SHOP);
    expect(changesStore.read(SHOP)).toEqual({ ticked: [], message: '' });
    expect(changesStore.read(SITE)).toEqual({
      ticked: ['b.ts'],
      message: 'New page',
    });
  });
  it('drops the tick of a file that has no changes left', () => {
    changesStore.setTicked(SHOP, ['a.ts', 'b.ts']);
    changesStore.setMessage(SHOP, 'Fix the login');
    changesStore.prune(SHOP, ['b.ts', 'c.ts']);
    expect(changesStore.read(SHOP)).toEqual({
      ticked: ['b.ts'],
      message: 'Fix the login',
    });
  });
  it('tells the page about a change until it stops listening', () => {
    const onChange = vi.fn();
    const stop = changesStore.subscribe(onChange);
    changesStore.setMessage(SHOP, 'Fix');
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    changesStore.setMessage(SHOP, 'Fix it');
    expect(onChange).toHaveBeenCalledTimes(1);
  });
  it('stays quiet when there is no tick to drop', () => {
    changesStore.setTicked(SHOP, ['a.ts']);
    const onChange = vi.fn();
    const stop = changesStore.subscribe(onChange);
    changesStore.prune(SHOP, ['a.ts', 'b.ts']);
    stop();
    expect(onChange).not.toHaveBeenCalled();
  });
});
