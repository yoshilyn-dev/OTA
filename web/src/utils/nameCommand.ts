/** `npm run dev` is what people call `dev`. */
export const nameCommand = (command: string): string =>
  command
    .replace(/^(npm|pnpm|yarn|bun) run (?=\S)/, '')
    .replace(/^"(.+)"$/, '$1');
