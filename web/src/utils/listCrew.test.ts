import { describe, expect, it } from 'vitest';

import { listCrew } from './listCrew';

describe('listCrew', () => {
  it('follows the columns, and names everybody once', () => {
    expect(
      listCrew({
        places: [
          { agent: 'reviewer', step: 'review' },
          { agent: 'backend', step: 'doing' },
          { agent: 'frontend', step: 'doing' },
          { agent: 'translator', step: 'spec' },
          { agent: 'translator', step: 'todo' },
        ],
      })
    ).toEqual(['translator', 'backend', 'frontend', 'reviewer']);
  });
});
