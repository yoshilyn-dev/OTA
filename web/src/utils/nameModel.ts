export const nameModel = (id: string): string => {
  const [, family = id, version = ''] =
    id.match(/^claude-([a-z]+)-(\d+(?:-\d{1,2})?)(?!\d)/) ?? [];
  const name = family.charAt(0).toUpperCase() + family.slice(1);
  return [name, version.replace('-', '.')].filter(Boolean).join(' ');
};
