import { Remove } from '../Remove/Remove';
import { SavedText } from '../SavedText/SavedText';
import { Ways } from '../Ways/Ways';

import type { FlowSchema, RouteSchema, WireSchema } from '~shared/board';
import { listProblems } from '~shared/routes/listProblems';
import { START } from '~shared/steps';

type Props = {
  flow: FlowSchema;
  route: RouteSchema;
  onFlow: (flow: FlowSchema) => void;
  onRoute: (route: RouteSchema) => void;
  onWire: (wire: WireSchema) => void;
};

export const RoutePart = ({ flow, route, onFlow, onRoute, onWire }: Props) => {
  const { steps, routes } = flow;
  const { id, name, about } = route;
  const problems = listProblems(route, steps);

  return (
    <>
      <SavedText
        label='Name of this route'
        isName
        max={30}
        value={name}
        onSave={(next) => onRoute({ ...route, name: next })}
      />
      <p>
        Drag a mascot onto a step to put it on this route. Drag from the dot on
        a card to say who goes on.
      </p>
      {problems.length > 0 && (
        <div className='shared'>
          <b>Not in use yet</b>
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      <SavedText
        label='When to use it'
        max={200}
        placeholder='Small changes where it is clear what to do'
        note='The first agent reads this when you leave the route on Automatic.'
        value={about}
        onSave={(next) => onRoute({ ...route, about: next })}
      />
      {route.blocks.length > 0 && (
        <Ways
          label='New tickets go to'
          add='Add a start'
          from={START}
          when='done'
          route={route}
          steps={steps}
          onRoute={onRoute}
          onWire={onWire}
        />
      )}
      {routes.length > 1 && (
        <Remove
          key={id}
          what='route'
          note='Your agents and steps stay.'
          onRemove={() =>
            onFlow({ ...flow, routes: routes.filter((one) => one !== route) })
          }
        />
      )}
    </>
  );
};
