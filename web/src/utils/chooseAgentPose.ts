import type { LoadedBoard } from './addTickets';
import { findTicketOf } from './findTicketOf';
import { isWaitingForYou } from './isWaitingForYou';

import type { Pose } from '~/constants/mascots';
import { isResting } from '~shared/isResting';

const AWAKE_FOR = 60_000;

export const chooseAgentPose = (
  agent: string,
  board: Pick<LoadedBoard, 'tickets' | 'asks' | 'said' | 'paused' | 'limit'>,
  now: number
): Extract<Pose, 'ask' | 'work' | 'idle' | 'sleep'> => {
  if (isWaitingForYou(agent, board)) return 'ask';
  if (findTicketOf(agent, board)) return 'work';
  if (board.paused || isResting(board.limit)) return 'sleep';
  const last = board.said.findLast(
    ({ from, to }) => from === agent || to === agent
  );
  return now - (last?.at ?? 0) < AWAKE_FOR ? 'idle' : 'sleep';
};
