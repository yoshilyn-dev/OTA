import type { Words } from './readDrafts';

type Now = Words & { unsent: Words };

export const putBack = (message: Words, now: Now): Now => {
  const { unsent } = now;
  const isWhole = now.text.startsWith(unsent.text);
  const before = isWhole ? unsent.text : '';
  const typed = now.text.slice(before.length).replace(/^\n+/, '');
  const isBack = ({ id }: Words['pictures'][number]) =>
    unsent.pictures.some((one) => one.id === id);

  const text = [before, message.text].filter(Boolean).join('\n\n');
  const pictures = [...now.pictures.filter(isBack), ...message.pictures];
  return {
    text: [text, typed].filter(Boolean).join('\n\n'),
    pictures: [...pictures, ...now.pictures.filter((one) => !isBack(one))],
    unsent: { text, pictures },
  };
};
