class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._bufferSize = 2048;
    this._buffer = new Float32Array(this._bufferSize);
    this._offset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const channel = input[0];
    if (!channel || channel.length === 0) return true;

    let idx = 0;
    while (idx < channel.length) {
      const remaining = this._bufferSize - this._offset;
      const count = Math.min(remaining, channel.length - idx);
      this._buffer.set(channel.subarray(idx, idx + count), this._offset);
      this._offset += count;
      idx += count;

      if (this._offset >= this._bufferSize) {
        const copy = new Float32Array(this._buffer);
        this.port.postMessage(copy.buffer, [copy.buffer]);
        this._offset = 0;
      }
    }

    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
