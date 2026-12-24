const CHUNK = 1600;

class Recorder extends AudioWorkletProcessor {
  chunk = new Float32Array(CHUNK);
  filled = 0;

  constructor() {
    super();
    // Any message means "stop": the unfinished chunk goes out, then null.
    this.port.onmessage = () => {
      this.port.postMessage(this.chunk.slice(0, this.filled));
      this.port.postMessage(null);
      this.filled = 0;
    };
  }

  process([input]) {
    for (const sample of input[0] ?? []) {
      this.chunk[this.filled] = sample;
      this.filled += 1;
      if (this.filled === CHUNK) {
        this.port.postMessage(this.chunk);
        this.chunk = new Float32Array(CHUNK);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor('recorder', Recorder);
