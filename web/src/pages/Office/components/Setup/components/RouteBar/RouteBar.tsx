import { Picker } from '~/components/Picker/Picker';
import type { Draft } from '~/utils/createRoute';
import type { FlowSchema, RouteSchema } from '~shared/board';
import { countMostRuns } from '~shared/routes/countMostRuns';
import { listProblems } from '~shared/routes/listProblems';

const MOST = 12;
const DRAFTS: { value: Draft; name: string; about: string }[] = [
  { value: 'feature', name: 'Feature', about: 'Everybody on your first route' },
  {
    value: 'quick',
    name: 'Quick fix',
    about: 'Your first route without spec and split',
  },
  { value: 'question', name: 'Question', about: 'One agent that answers you' },
  { value: 'empty', name: 'Empty', about: 'You place everybody yourself' },
];

type Props = {
  flow: FlowSchema;
  route: RouteSchema | undefined;
  onOpen: (id: string) => void;
  onAdd: (draft: Draft) => void;
};

export const RouteBar = ({ flow, route, onOpen, onAdd }: Props) => {
  const { routes, steps, mostRuns } = flow;
  const [problem] = route ? listProblems(route, steps) : [];
  const runs = route ? countMostRuns(route, mostRuns) : 0;

  return (
    <div className='route-bar'>
      <nav aria-label='Routes'>
        {routes.map(({ id, name }) => (
          <button
            key={id}
            type='button'
            aria-current={id === route?.id && 'true'}
            onClick={() => onOpen(id)}
          >
            {name}
          </button>
        ))}
        {routes.length < MOST && (
          <Picker<Draft | ''>
            label='Start a new route from'
            face='New route'
            value=''
            options={DRAFTS}
            onChange={(draft) => draft && onAdd(draft)}
          />
        )}
      </nav>
      {route && (
        <p>
          {problem ? (
            <>
              <b>Not in use yet:</b> {problem}
            </>
          ) : (
            `At most ${runs} agent run${runs === 1 ? '' : 's'} for one ticket`
          )}
        </p>
      )}
    </div>
  );
};
