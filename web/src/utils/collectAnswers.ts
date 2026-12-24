import type { QuestionSchema } from '~shared/contract';

export type Picked = {
  chosen: string[];
  own: string;
  usesOwn: boolean;
};

export const collectAnswers = (
  questions: QuestionSchema[],
  picks: Record<string, Picked>
): Record<string, string> | null => {
  const answers: Record<string, string> = {};
  for (const { question, options } of questions) {
    const picked = picks[question];
    if (!picked) return null;
    const own = picked.own.trim();
    if (picked.usesOwn && !own) return null;
    const answer = options
      .map(({ label }) => label)
      .filter((label) => picked.chosen.includes(label))
      .concat(picked.usesOwn ? own : [])
      .join(', ');
    if (!answer) return null;
    answers[question] = answer;
  }
  return answers;
};
