import { describe, expect, it } from 'vitest';

import { collectAnswers, type Picked } from './collectAnswers';

const question = (text: string) => ({
  question: text,
  header: '',
  multiSelect: true,
  options: ['Red', 'Blue'].map((label) => ({ label, description: '' })),
});
const pick = (next: Partial<Picked>): Picked => ({
  chosen: [],
  own: '',
  usesOwn: false,
  ...next,
});

describe('collectAnswers', () => {
  it('waits until every question has an answer', () => {
    const questions = [question('Color?'), question('Second color?')];
    const first = { 'Color?': pick({ chosen: ['Red'] }) };
    expect(collectAnswers(questions, first)).toBeNull();
    expect(
      collectAnswers(questions, {
        ...first,
        'Second color?': pick({ own: ' Green ', usesOwn: true }),
      })
    ).toEqual({ 'Color?': 'Red', 'Second color?': 'Green' });
  });
  it('joins several choices in the order they were offered', () => {
    const picks = {
      'Color?': pick({ chosen: ['Blue', 'Red'], own: 'Green', usesOwn: true }),
    };
    expect(collectAnswers([question('Color?')], picks)).toEqual({
      'Color?': 'Red, Blue, Green',
    });
  });
  it('waits for the words when your own answer is chosen but empty', () => {
    const picks = { 'Color?': pick({ chosen: ['Red'], usesOwn: true }) };
    expect(collectAnswers([question('Color?')], picks)).toBeNull();
  });
  it('ignores typed words once another option is chosen', () => {
    const picks = { 'Color?': pick({ chosen: ['Red'], own: 'Green' }) };
    expect(collectAnswers([question('Color?')], picks)).toEqual({
      'Color?': 'Red',
    });
  });
});
