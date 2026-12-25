import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AT_START,
  createPlayer,
  type PlayerState,
  SPEEDS,
} from './createPlayer';

const EVERY = 1500;

const open = () => {
  const seen = { now: AT_START };
  const player = createPlayer((now: PlayerState) => {
    seen.now = now;
  });
  return { player, seen };
};

describe('createPlayer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the first item at once, and then one per interval', () => {
    const { player, seen } = open();
    player.play(4);
    expect(seen.now).toMatchObject({ shown: 1, isPlaying: true });
    vi.advanceTimersByTime(EVERY - 1);
    expect(seen.now.shown).toBe(1);
    vi.advanceTimersByTime(1);
    expect(seen.now.shown).toBe(2);
    vi.advanceTimersByTime(EVERY);
    expect(seen.now.shown).toBe(3);
  });
  it('stops when paused, and goes on from there', () => {
    const { player, seen } = open();
    player.play(9);
    vi.advanceTimersByTime(EVERY);
    player.pause();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(EVERY * 10);
    expect(seen.now).toMatchObject({ shown: 2, isPlaying: false });
    player.play(9);
    expect(seen.now).toMatchObject({ shown: 2, isPlaying: true });
    vi.advanceTimersByTime(EVERY);
    expect(seen.now.shown).toBe(3);
  });
  it.each(SPEEDS)('waits as long as fits at %sx', (speed) => {
    const { player, seen } = open();
    player.setSpeed(speed);
    expect(seen.now).toMatchObject({ shown: 0, isPlaying: false, speed });
    player.play(9);
    vi.advanceTimersByTime(EVERY / speed - 1);
    expect(seen.now.shown).toBe(1);
    vi.advanceTimersByTime(1);
    expect(seen.now.shown).toBe(2);
  });
  it('changes its speed while it plays', () => {
    const { player, seen } = open();
    player.play(9);
    player.setSpeed(4);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime((EVERY / 4) * 3);
    expect(seen.now).toMatchObject({ shown: 4, isPlaying: true, speed: 4 });
  });
  it('stops at the end, and then starts over', () => {
    const { player, seen } = open();
    player.play(3);
    vi.advanceTimersByTime(EVERY * 9);
    expect(seen.now).toMatchObject({ shown: 3, isPlaying: false });
    expect(vi.getTimerCount()).toBe(0);
    player.play(3);
    expect(seen.now).toMatchObject({ shown: 1, isPlaying: true });
  });
  it('has nothing to play without items', () => {
    const { player, seen } = open();
    player.play(0);
    expect(seen.now).toMatchObject({ shown: 0, isPlaying: false });
    expect(vi.getTimerCount()).toBe(0);
  });
});
