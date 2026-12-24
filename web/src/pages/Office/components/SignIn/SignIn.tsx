import { Mascot } from '~/components/Mascot/Mascot';
import { Problem } from '~/components/Problem/Problem';
import { MASCOTS, type MascotName } from '~/constants/mascots';
import { useSignIn } from '~/hooks/queries/accountQueries';

const CREW = Object.keys(MASCOTS) as MascotName[];

export const SignIn = () => {
  const signIn = useSignIn();
  const waiting = signIn.isPending;

  return (
    <main className='sign-in'>
      <h1>Office of The Agents</h1>
      <p>
        {waiting
          ? 'Your browser is open. Finish signing in there, and this window goes on by itself.'
          : 'It works with your own Claude plan. Sign in once, and it remembers you.'}
      </p>
      <button type='button' className='button' onClick={() => signIn.mutate()}>
        {waiting ? 'Open the browser again' : 'Sign in'}
      </button>
      {signIn.isError && (
        <Problem text='Signing in did not work.' error={signIn.error} />
      )}
      {signIn.data?.plan === null && (
        <Problem text='Signing in was not finished. Try it once more.' />
      )}
      <div className='crew'>
        {CREW.map((name) => (
          <Mascot
            key={name}
            name={name}
            scale={3}
            pose={waiting ? 'listen' : 'idle'}
          />
        ))}
      </div>
    </main>
  );
};
