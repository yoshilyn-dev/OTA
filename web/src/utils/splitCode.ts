export const splitCode = (text: string) =>
  text
    .split(/(`[^`\n]+`)/)
    .filter(Boolean)
    .map((part) => {
      const isCode = part.length > 2 && /^`.*`$/.test(part);
      return { text: isCode ? part.slice(1, -1) : part, isCode };
    });
