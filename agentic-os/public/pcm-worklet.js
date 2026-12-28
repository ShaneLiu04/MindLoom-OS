// Microphone frames -> 16 kHz mono PCM16, about every 40 ms.
registerProcessor('autos-pcm', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / 16000;
    this.at = 0;
    this.sum = 0;
    this.count = 0;
    this.out = new Int16Array(640);
    this.size = 0;
    this.energy = 0;
  }
  process([input]) {
    for (const sample of input[0] || []) {
      this.sum += sample;
      this.count++;
      if (++this.at < this.step) continue;
      this.at -= this.step;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = this.count = 0;
      this.energy += value * value;
      this.out[this.size++] = value * 32767;
      if (this.size === this.out.length) {
        const pcm = this.out.slice();
        this.port.postMessage({pcm, rms: Math.sqrt(this.energy / this.size)}, [pcm.buffer]);
        this.size = this.energy = 0;
      }
    }
    return true;
  }
});
