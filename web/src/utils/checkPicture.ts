import type { ImageSchema } from '~shared/contract';

const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const;
const MAX_SIZE = 5 * 1024 * 1024;
const MAX_COUNT = 8;

export const checkPicture = (
  { name, type, size }: Pick<File, 'name' | 'type' | 'size'>,
  already: number
): { type: ImageSchema['type'] } | { problem: string } => {
  const known = TYPES.find((one) => one === type);
  if (!known) {
    return {
      problem: `${name} is not a picture Claude can see. Use a PNG, JPEG, GIF or WebP file.`,
    };
  }
  if (size > MAX_SIZE) {
    return { problem: `${name} is too big. A picture can be up to 5 MB.` };
  }
  if (already >= MAX_COUNT) {
    return { problem: `One message can hold ${MAX_COUNT} pictures.` };
  }
  return { type: known };
};
