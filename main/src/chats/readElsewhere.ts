import { createReadStream } from 'node:fs';
import { buffer } from 'node:stream/consumers';

import { readLines } from './readLines';
import { toMessages } from './toMessages';

const THIS_APP = 'sdk-ts';
const LINE_END = 10;

export const readElsewhere = async (file: string, from: number) => {
  const added = await buffer(createReadStream(file, { start: from }));
  // The last line can be half written.
  const length = added.lastIndexOf(LINE_END) + 1;
  const lines = readLines(added.subarray(0, length).toString()).filter(
    ({ entrypoint }) => entrypoint && entrypoint !== THIS_APP
  );
  const messages = lines.flatMap(toMessages);
  const last = lines.findLast(({ uuid }) => uuid)?.uuid;
  return { messages, last, end: from + length };
};
