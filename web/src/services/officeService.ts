import type {
  RequestName,
  RequestPayload,
  RequestResult,
} from '~shared/contract';

export const askOffice = async <N extends RequestName>(
  name: N,
  payload: RequestPayload<N>
): Promise<RequestResult[N]> => {
  const reply = await window.office.request(name, payload);
  if ('error' in reply) throw new Error(reply.error.message);
  return reply.result;
};
