import { describe, expect, it } from 'vitest';

import { newTicket } from './flow';
import { writePick } from './writePick';

const build = (id: number, patch: string, brief = 'A file please') => ({
  ticket: newTicket(id, 'A file please', {
    ...{ route: 'feature', step: 'doing', swarm: 1, brief },
    note: `Backend says about ${id}: Built.`,
  }),
  folder: `D:\\shop\\office-${id}`,
  changes: patch ? [{ path: 'a.ts', kind: 'changed' as const, patch }] : [],
});

describe('writePick', () => {
  it('shows what every build changed, and where it is', () => {
    const builds = [
      build(1, '+one'),
      build(2, '+two', 'A file please\n\nThe user added: In blue'),
      build(3, ''),
    ];
    const ticket = newTicket(1, 'A file please', {
      ...{ route: 'feature', step: 'review' },
      note: 'The user says: Be strict',
    });
    const prompt = writePick(ticket, builds, ['D:\\shop\\CLAUDE.md']);
    expect(prompt).toContain('<request>\nA file please\n</request>');
    expect(prompt).toContain(
      '<build>\nTicket 1, in the folder D:\\shop\\office-1\n\nchanged: a.ts\n+one\n</build>'
    );
    expect(prompt).toContain('The user added: In blue\n\nchanged: a.ts\n+two');
    expect(prompt).toContain('office-3\n\nIt changed nothing.');
    expect(prompt).toContain('- D:\\shop\\CLAUDE.md');
    expect(prompt).toMatch(
      /<note>\nThe user says: Be strict\n\nBackend says about 2: Built\.\n\nBackend says about 3: Built\.\n<\/note>$/
    );
  });

  it('only names a file that is too long to show', () => {
    const builds = [build(1, '+'.repeat(60_000)), build(2, '+two')];
    const ticket = newTicket(1, 'A file please', { route: '', step: '' });
    const prompt = writePick(ticket, builds, []);
    expect(prompt).toContain('changed: a.ts (too long to show here');
    expect(prompt).toContain('+two');
    expect(prompt.length).toBeLessThan(5000);
  });
});
