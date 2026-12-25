export const TABS = [
  { id: 'board', name: 'Board' },
  { id: 'projects', name: 'Projects' },
  { id: 'changes', name: 'Changes' },
  { id: 'usage', name: 'Usage' },
  { id: 'setup', name: 'Setup' },
] as const;
export type Tab = (typeof TABS)[number]['id'];
