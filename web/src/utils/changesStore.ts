type Kept = { ticked: string[]; message: string };

const NOTHING: Kept = { ticked: [], message: '' };
const kept = new Map<string, Kept>();
const listeners = new Set<() => void>();

const read = (project: string) => kept.get(project) ?? NOTHING;

const change = (project: string, next: Partial<Kept>) => {
  kept.set(project, { ...read(project), ...next });
  for (const listener of listeners) listener();
};

/** What you have ready to commit in each repository, until Office closes. */
export const changesStore = {
  read,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  setTicked: (project: string, ticked: string[]) => change(project, { ticked }),
  setMessage: (project: string, message: string) =>
    change(project, { message }),
  /** A file with no changes left loses its tick. */
  prune: (project: string, changed: string[]) => {
    const { ticked } = read(project);
    const left = ticked.filter((path) => changed.includes(path));
    if (left.length < ticked.length) change(project, { ticked: left });
  },
  clear: (project: string) => change(project, NOTHING),
};
