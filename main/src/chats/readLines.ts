import type { RawMessage } from './readMessage';

export type SavedLine = RawMessage & {
  entrypoint?: string;
  parentUuid?: string | null;
  logicalParentUuid?: string;
  timestamp?: string;
  isMeta?: boolean;
  isSidechain?: boolean;
  /** Only on a `last-prompt` line, which marks where a window was. */
  leafUuid?: string;
  attachment?: {
    type: string;
    commandMode?: string;
    prompt?: unknown;
    isMeta?: boolean;
    source_uuid?: string;
  };
};

export const readLines = (text: string) =>
  text.split('\n').flatMap((line): SavedLine[] => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
