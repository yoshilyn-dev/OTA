import { FEWEST_AGENTS, MOST_AGENTS } from '~/constants/swarm';

type Swarm = {
  agents: number;
  text: string;
  /** Empty when it can start. */
  problem: string;
};

/** Null when it is not the `/swarm` command. */
export const readSwarm = (typed: string): Swarm | null => {
  const parts = typed.trim().match(/^\/swarm(?:\s+(\S+)(?:\s+([\s\S]+))?)?$/i);
  if (!parts) return null;
  const [, count = '', text = ''] = parts;
  const agents = /^\d$/.test(count) ? Number(count) : 0;
  if (agents < FEWEST_AGENTS || agents > MOST_AGENTS) {
    const problem = `Say how many agents, from ${FEWEST_AGENTS} to ${MOST_AGENTS}. For example: /swarm 3 and then your request.`;
    return { agents, text, problem };
  }
  const problem = text ? '' : 'Say what they should build, after the number.';
  return { agents, text, problem };
};
