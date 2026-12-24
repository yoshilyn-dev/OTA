import type { TicketSchema } from '~shared/board';

export const Checks = ({ checks }: Pick<TicketSchema, 'checks'>) => {
  const passed = checks.filter(({ state }) => state === 'passed').length;
  return (
    <span className='checks'>
      {checks.map(({ state }, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the checks never change place
        <i key={index} className={state} aria-hidden='true' />
      ))}
      <span>{`${passed} of ${checks.length} checks`}</span>
    </span>
  );
};
