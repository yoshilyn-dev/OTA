import { afterEach, describe, expect, it, vi } from 'vitest';

import { openMicrophone } from './openMicrophone';

const setUp = (addModule: () => Promise<void>) => {
  const track = { stop: vi.fn() };
  const closeContext = vi.fn(async () => undefined);
  const port = {
    onmessage: (_: { data: unknown }) => undefined,
    postMessage: () => {
      port.onmessage({ data: new Float32Array(3) });
      port.onmessage({ data: null });
    },
  };
  vi.stubGlobal('navigator', {
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) },
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      audioWorklet = { addModule };
      createMediaStreamSource = () => ({ connect: () => undefined });
      close = closeContext;
    }
  );
  vi.stubGlobal(
    'AudioWorkletNode',
    class {
      port = port;
    }
  );
  return { track, closeContext };
};

describe('openMicrophone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hands over the last samples before it turns off', async () => {
    const { track, closeContext } = setUp(async () => undefined);
    const heard: number[] = [];
    const close = await openMicrophone(({ length }) => heard.push(length));
    expect(track.stop).not.toHaveBeenCalled();
    await close();
    expect(heard).toEqual([3]);
    expect(track.stop).toHaveBeenCalledOnce();
    expect(closeContext).toHaveBeenCalledOnce();
  });

  it('turns the microphone off when something fails after it opened', async () => {
    const { track } = setUp(async () => {
      throw new Error('No recorder');
    });
    await expect(openMicrophone(() => undefined)).rejects.toThrow(
      'No recorder'
    );
    expect(track.stop).toHaveBeenCalledOnce();
  });
});
