import { memo, useState } from 'react';

import { Message } from '../../../Chat/components/Message/Message';
import { Speaker } from '../Speaker/Speaker';
import { Typed } from '../Typed/Typed';
import { Words } from '../Words/Words';

import { Markdown } from '~/components/Markdown/Markdown';
import type { MascotName, Pose } from '~/constants/mascots';
import type { SaidSchema } from '~shared/board';
import { nameAgent } from '~shared/nameAgent';

/** Typing it letter by letter would show its signs, and then jump. */
const hasMarkdown = (text: string) => /\n|\*\*|\]\(/.test(text);

type Props = {
  said: SaidSchema;
  mascot: MascotName;
  pose?: Pose;
  isNew: boolean;
  onTyped: (id: string) => void;
};

export const Line = memo(({ said, mascot, pose, isNew, onTyped }: Props) => {
  const { id, from, to, text } = said;
  const isAnswer = to === 'you';
  const [typing, setTyping] = useState(
    isNew && !(isAnswer && hasMarkdown(text))
  );

  if (to === null) return <p className='said-note'>{text}</p>;
  if (from === 'you') {
    return <Message text={text} images={0} to={nameAgent(to)} />;
  }
  return (
    <Speaker
      agent={from}
      mascot={mascot}
      pose={pose}
      to={isAnswer ? 'you' : nameAgent(to)}
    >
      <div className='speaker-text'>
        {typing ? (
          <Typed
            text={text}
            onTyped={() => {
              onTyped(id);
              setTyping(false);
            }}
          />
        ) : isAnswer ? (
          <Markdown text={text} />
        ) : (
          <Words text={text} />
        )}
      </div>
    </Speaker>
  );
});
