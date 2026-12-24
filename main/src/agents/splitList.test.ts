import { expect, it } from 'vitest';

import { splitList } from './splitList';

it('reads both ways to write a list', () => {
  expect(splitList('Read,  Bash')).toEqual(['Read', 'Bash']);
  expect(splitList('["Read", \'Bash\']')).toEqual(['Read', 'Bash']);
  expect(splitList()).toEqual([]);
});
