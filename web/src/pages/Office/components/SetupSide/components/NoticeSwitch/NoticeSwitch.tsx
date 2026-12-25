import { Problem } from '~/components/Problem/Problem';
import { useNoticesQuery, useSetNotices } from '~/hooks/queries/appQueries';

export const NoticeSwitch = () => {
  const { data } = useNoticesQuery();
  const save = useSetNotices();
  if (!data) return null;
  const on = save.isPending ? save.variables : data.on;

  return (
    <>
      <label className='field across'>
        <span>Notifications</span>
        <input
          type='checkbox'
          role='switch'
          className='switch'
          checked={on}
          aria-checked={on}
          onChange={({ target }) => save.mutate(target.checked)}
        />
        <small>
          While you use another window, Windows tells you when a ticket needs
          you, is done or stops at a limit. Windows has its own switch for this
          too.
        </small>
      </label>
      {save.isError && (
        <Problem text='That could not be saved.' error={save.error} />
      )}
    </>
  );
};
