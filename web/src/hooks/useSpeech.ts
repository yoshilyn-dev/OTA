import { useCallback, useEffect, useRef, useState } from 'react';

import { askOffice } from '~/services/officeService';
import { createDictation } from '~/utils/createDictation';
import { explainError } from '~/utils/explainError';
import { measureLoudness } from '~/utils/measureLoudness';
import { openMicrophone } from '~/utils/openMicrophone';

const BLOCKED =
  'The microphone is blocked. Allow it in Windows Settings, under Privacy & security, Microphone.';
const MISSING = 'No microphone found. Plug one in and try again.';

const explain = (error: unknown) => {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return BLOCKED;
    if (error.name === 'NotFoundError') return MISSING;
  }
  return explainError(error);
};

type Props = {
  hints: string[];
  text: string;
  onText: (text: string) => void;
};

export const useSpeech = (props: Props) => {
  const [state, setState] = useState<'off' | 'on' | 'finishing'>('off');
  const [error, setError] = useState('');
  const loudness = useRef(0);
  const wanted = useRef(false);
  const letGo = useRef<() => void>();
  const running = useRef<Promise<void>>();
  const latest = useRef(props);
  latest.current = props;

  const record = useCallback(async () => {
    let before = '';
    const fail = (problem: unknown) => setError(explain(problem));
    const dictation = createDictation(
      async (audio) => {
        const { hints } = latest.current;
        return (await askOffice('transcribe', { audio, hints })).text;
      },
      (heard) =>
        latest.current.onText([before, heard].filter(Boolean).join(' '))
    );
    const close = await openMicrophone((samples) => {
      loudness.current = measureLoudness(samples);
      dictation.hear(samples, fail);
    });
    before = latest.current.text.trim();
    if (wanted.current) {
      setState('on');
      await new Promise<void>((resolve) => {
        letGo.current = resolve;
      });
    }
    setState('finishing');
    await close();
    loudness.current = 0;
    await dictation.finish().catch(fail);
  }, []);

  // One loop does all the recording, so two can never run at once.
  const start = useCallback(() => {
    wanted.current = true;
    setError('');
    running.current ??= (async () => {
      try {
        while (wanted.current) await record();
      } catch (problem) {
        wanted.current = false;
        setError(explain(problem));
      } finally {
        running.current = undefined;
        setState('off');
      }
    })();
  }, [record]);

  const stop = useCallback(async () => {
    wanted.current = false;
    letGo.current?.();
    await running.current;
  }, []);

  useEffect(() => () => void stop(), [stop]);

  return { state, error, loudness, start, stop };
};
