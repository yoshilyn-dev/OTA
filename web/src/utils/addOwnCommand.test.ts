import { describe, expect, it } from 'vitest';

import { addOwnCommand, type OwnCommand } from './addOwnCommand';

const own = (id: number): OwnCommand => ({
  id: String(id),
  command: `echo ${id}`,
});

describe('addOwnCommand', () => {
  it('puts the newest last', () => {
    expect(addOwnCommand([own(1)], own(2))).toEqual([own(1), own(2)]);
  });
  it('keeps the last 50', () => {
    let commands: OwnCommand[] = [];
    for (let id = 1; id <= 51; id += 1) {
      commands = addOwnCommand(commands, own(id));
    }
    expect(commands).toHaveLength(50);
    expect(commands[0]).toEqual(own(2));
    expect(commands.at(-1)).toEqual(own(51));
  });
});
