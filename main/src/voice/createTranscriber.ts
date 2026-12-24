import { type ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { join } from 'node:path';

import { cleanTranscript } from './cleanTranscript';
import { encodeWav } from './encodeWav';

type Track = (
  child: ChildProcessWithoutNullStreams
) => ChildProcessWithoutNullStreams;

export const createTranscriber =
  (folder: string, track: Track) => (audio: Float32Array, hints: string[]) =>
    new Promise<string>((resolve, reject) => {
      const args = ['-m', join(folder, 'ggml-base.en.bin'), '-f', '-', '-otxt'];
      args.push('-nt', '-np', '-t', '8');
      if (hints.length) args.push('--prompt', `${hints.join(', ')}.`);

      const whisper = track(
        spawn(join(folder, 'bin', 'whisper-cli.exe'), args, {
          windowsHide: true,
        })
      );
      let out = '';
      let problem = '';
      whisper.stdout.setEncoding('utf8').on('data', (part) => {
        out += part;
      });
      whisper.stderr.setEncoding('utf8').on('data', (part) => {
        problem += part;
      });
      whisper.on('error', reject);
      whisper.on('close', (code) => {
        if (code === 0) resolve(cleanTranscript(out));
        else reject(new Error(`Voice input failed. ${problem.slice(-200)}`));
      });
      whisper.stdin.on('error', reject);
      whisper.stdin.end(encodeWav(audio));
    });
