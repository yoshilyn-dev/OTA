import { type FormEvent, useId, useState } from 'react';

import { collectAnswers, type Picked } from '~/utils/collectAnswers';
import type {
  AskSchema,
  QuestionSchema,
  RequestPayload,
} from '~shared/contract';

const NOTHING: Picked = { chosen: [], own: '', usesOwn: false };

type QuestionProps = {
  question: QuestionSchema;
  picked: Picked;
  onPick: (picked: Picked) => void;
};

const Question = ({ question, picked, onPick }: QuestionProps) => {
  const name = useId();
  const { multiSelect, options } = question;
  const type = multiSelect ? 'checkbox' : 'radio';

  const choose = (label: string, on: boolean) => {
    if (!multiSelect)
      return onPick({ ...picked, chosen: [label], usesOwn: false });
    const others = picked.chosen.filter((one) => one !== label);
    onPick({ ...picked, chosen: on ? [...others, label] : others });
  };
  const chooseOwn = (usesOwn: boolean, own = picked.own) =>
    onPick({ chosen: multiSelect ? picked.chosen : [], own, usesOwn });

  return (
    <fieldset>
      <legend>{question.question}</legend>
      {options.map(({ label, description }) => (
        <label key={label} className='option'>
          <input
            type={type}
            name={name}
            checked={picked.chosen.includes(label)}
            onChange={(event) => choose(label, event.target.checked)}
          />
          <b>{label}</b>
          {description && <small>{description}</small>}
        </label>
      ))}
      <div className='option'>
        <input
          type={type}
          name={name}
          aria-label='Your own answer'
          checked={picked.usesOwn}
          onChange={(event) => chooseOwn(event.target.checked)}
        />
        <input
          type='text'
          aria-label='Type your own answer'
          placeholder='Something else'
          value={picked.own}
          onChange={(event) =>
            chooseOwn(event.target.value !== '', event.target.value)
          }
        />
      </div>
    </fieldset>
  );
};

type Props = {
  ask: Extract<AskSchema, { kind: 'question' }>;
  onAnswer: (answer: Omit<RequestPayload<'answerAsk'>, 'askId'>) => void;
};

export const QuestionAsk = ({ ask, onAnswer }: Props) => {
  const [picks, setPicks] = useState<Record<string, Picked>>({});
  const answers = collectAnswers(ask.questions, picks);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (answers) onAnswer({ choice: 'once', answers });
  };

  return (
    <form onSubmit={submit}>
      {ask.questions.map((question) => (
        <Question
          key={question.question}
          question={question}
          picked={picks[question.question] ?? NOTHING}
          onPick={(picked) =>
            setPicks((all) => ({ ...all, [question.question]: picked }))
          }
        />
      ))}
      <div className='buttons'>
        <button type='submit' className='button' disabled={!answers}>
          Send
        </button>
      </div>
    </form>
  );
};
