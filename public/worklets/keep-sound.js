/**
 * Records the sound that comes in, as one channel, in pieces of up to 8192 samples. Each piece says at which frame of
 * the audio clock it began, so gaps can be found and the sound placed exactly on the video's timeline. Used by
 * lib/videosound.ts to take a video's own sound by playing it. A message from the page sends what is still held,
 * then answers "flushed".
 */
class KeepSound extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Float32Array(8192);
    this.filled = 0;
    this.first = 0;
    this.port.onmessage = () => {
      this.send();
      this.port.postMessage("flushed");
    };
  }

  send() {
    if (this.filled > 0) this.port.postMessage({ frame: this.first, samples: this.piece.slice(0, this.filled) });
    this.filled = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const length = input[0].length;
    if (this.filled > 0 && (this.filled + length > this.piece.length || currentFrame !== this.first + this.filled)) this.send();
    if (this.filled === 0) this.first = currentFrame;
    for (let i = 0; i < length; i++) {
      let sum = 0;
      for (let c = 0; c < input.length; c++) sum += input[c][i];
      this.piece[this.filled + i] = sum / input.length;
    }
    this.filled += length;
    return true;
  }
}

registerProcessor("keep-sound", KeepSound);
