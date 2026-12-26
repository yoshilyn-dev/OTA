const MOST = 50;

/** Started from the prompt. The newest is last. */
export type OwnCommand = { id: string; command: string };

export const addOwnCommand = (
  commands: OwnCommand[],
  next: OwnCommand
): OwnCommand[] => [...commands, next].slice(-MOST);
