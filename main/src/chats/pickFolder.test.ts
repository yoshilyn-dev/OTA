import { describe, expect, it } from 'vitest';

import { pickFolder } from './pickFolder';

describe('pickFolder', () => {
  const folders = ['D--shop', 'd--shop-my-server'];
  it('takes the copy that belongs to the project', () => {
    expect(pickFolder(folders, 'D:\\shop\\my_server')).toBe(folders[1]);
    expect(pickFolder(folders, 'd:\\Shop')).toBe(folders[0]);
  });
  it('takes the first one otherwise', () => {
    expect(pickFolder(folders, 'D:\\elsewhere')).toBe(folders[0]);
    expect(pickFolder(folders)).toBe(folders[0]);
    expect(pickFolder([])).toBeUndefined();
  });
});
