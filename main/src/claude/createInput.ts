import type { SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';

import type { ImageSchema } from '~shared/contract';

type Message = {
  id: string;
  text: string;
  images: ImageSchema[];
  missed: string;
};

const toContent = ({
  text,
  images,
  missed,
}: Message): SDKUserMessage['message']['content'] => {
  if (!images.length && !missed) return text;
  const pictures = images.map(({ type, data }) => ({
    type: 'image' as const,
    source: { type: 'base64' as const, media_type: type, data },
  }));
  const words = (each: string) =>
    each ? [{ type: 'text' as const, text: each }] : [];
  return [...words(missed), ...pictures, ...words(text)];
};

export const createInput = () => {
  const waiting: SDKUserMessage[] = [];
  let wake: (() => void) | undefined;
  let open = true;

  const read = async function* () {
    while (true) {
      const next = waiting.shift();
      if (next) {
        yield next;
      } else if (open) {
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      } else {
        return;
      }
    }
  };

  return {
    messages: read(),
    push: (message: Message) => {
      waiting.push({
        type: 'user',
        uuid: message.id as SDKUserMessage['uuid'],
        message: { role: 'user', content: toContent(message) },
        parent_tool_use_id: null,
      });
      wake?.();
    },
    close: () => {
      open = false;
      wake?.();
    },
  };
};
