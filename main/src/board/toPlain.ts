/** The same path always looks the same, also from Git Bash (`/d/x`). */
export const toPlain = (text: string) =>
  text
    .replace(/\\+/g, '/')
    .replace(/(^|[\s"'=(])\/([a-z])\//gi, '$1$2:/')
    .toLowerCase();
