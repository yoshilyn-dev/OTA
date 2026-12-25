import { describe, expect, it } from 'vitest';

import { readSwarm } from './readSwarm';

describe('readSwarm', () => {
  it('reads the number and the request', () => {
    const swarm = { agents: 3, text: 'Fix the login', problem: '' };
    expect(readSwarm('/swarm 3 Fix the login')).toEqual(swarm);
    expect(readSwarm('  /Swarm  3\nFix the login\n')).toEqual(swarm);
    expect(readSwarm('/swarm 2 a')?.agents).toBe(2);
    expect(readSwarm('/swarm 5 a')?.agents).toBe(5);
  });
  it('keeps every line of the request', () => {
    expect(readSwarm('/swarm 2 One\n\nTwo  three')?.text).toBe(
      'One\n\nTwo  three'
    );
  });
  it('asks for a number from 2 to 5', () => {
    const wrong = ['1', '6', 'x', '2.5', '0', '-3', '33', '3x', '3,', ''];
    for (const count of wrong) {
      const problem = readSwarm(`/swarm ${count} Fix the login`)?.problem;
      expect(problem, count).toContain('from 2 to 5');
    }
    expect(readSwarm('/swarm')?.problem).toContain('from 2 to 5');
  });
  it('asks for a request', () => {
    for (const typed of ['/swarm 3', '/swarm 3  \n ']) {
      expect(readSwarm(typed)?.problem).toContain('what they should build');
    }
  });
  it('leaves everything else alone', () => {
    const others = [
      '',
      'Fix the login',
      'Type /swarm 3 to start',
      '/swarms 3 Fix it',
      '/swarm-notes 3',
      'swarm 3 Fix it',
    ];
    for (const typed of others) expect(readSwarm(typed), typed).toBeNull();
  });
});
