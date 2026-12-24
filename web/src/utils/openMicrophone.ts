const RATE = 16_000;
const LAST_WORDS = 300;

export const openMicrophone = async (
  onChunk: (samples: Float32Array) => void
): Promise<() => Promise<void>> => {
  const context = new AudioContext({ sampleRate: RATE });
  let tracks: MediaStreamTrack[] = [];
  const close = async () => {
    for (const track of tracks) track.stop();
    await context.close();
  };

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, noiseSuppression: true },
    });
    tracks = stream.getTracks();
    await context.audioWorklet.addModule('/recorder.worklet.js');
    const recorder = new AudioWorkletNode(context, 'recorder');
    const emptied = new Promise<void>((resolve) => {
      recorder.port.onmessage = ({ data }: MessageEvent) =>
        data ? onChunk(data) : resolve();
    });
    context.createMediaStreamSource(stream).connect(recorder);
    return async () => {
      recorder.port.postMessage('stop');
      // An unplugged microphone may never answer.
      await Promise.race([
        emptied,
        new Promise((resolve) => setTimeout(resolve, LAST_WORDS)),
      ]);
      await close();
    };
  } catch (error) {
    await close();
    throw error;
  }
};
