// Turn-taking for a conversation where both sides may talk at once. No DOM, audio or network.
const strip = text => String(text ?? '').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const BACKCHANNEL = /^(?:嗯|哦|噢|啊|唔|对|好|的|是|行|明白|了|知道|可以|ok|okay|yeah|yes|right|mhm|uhhuh|isee)+$/;
const STOP = /^(?:等等|等一下|等下|停|停下|停一下|停止|先停|暂停|打住|别说了|不用说了|stop|wait|pause|holdon)$/;
const RESUME = /^(?:继续|继续说|继续讲|接着说|接着讲|你继续|goon|continue|carryon)$/;
const LEAD = /^(?:等等|等一下|等下|停一下|不是|不对|wait|holdon)[\s\p{P}]*/iu;

// Share of the heard character pairs that also occur in what is being read aloud.
export function overlap(heard, spoken) {
  const a = strip(heard), b = strip(spoken);
  if (a.length < 2 || !b) return 0;
  let hits = 0;
  for (let i = 0; i < a.length - 1; i++) if (b.includes(a.slice(i, i + 2))) hits++;
  return hits / (a.length - 1);
}

export function classify(text, {speaking = false, spoken = '', partial = false} = {}) {
  const value = strip(text);
  if (!value) return 'none';
  if (STOP.test(value)) return 'stop';
  if (RESUME.test(value)) return 'resume';
  if (speaking) {
    if (BACKCHANNEL.test(value)) return 'backchannel';
    // The microphone can still pick up the loudspeaker after echo cancellation.
    if (value.length >= 2 && overlap(value, spoken) >= .6) return 'echo';
    // Two or three early characters are often misheard. Stay quiet and wait for the next partial.
    if (value.length < (partial ? 4 : 2)) return 'none';
  }
  return 'instruction';
}

export const instructionText = text => String(text).trim().replace(LEAD, '').trim() || String(text).trim();

// Lower the voice at once, decide only when there are words. A cough never ends an answer.
export class Turns {
  #io;
  #ducked = false;
  #cut = false;
  constructor(io) { this.#io = io; }

  onset() {
    this.#cut = false;
    if (!this.#io.speaking()) return;
    this.#ducked = true;
    this.#io.duck();
  }
  #restore() {
    if (this.#ducked) this.#io.restore();
    this.#ducked = false;
  }
  #interrupt() {
    this.#ducked = false;
    this.#cut = true;
    this.#io.interrupt();
  }
  partial(text) {
    if (this.#cut || !this.#io.speaking()) return 'instruction';
    const kind = classify(text, {speaking: true, spoken: this.#io.spoken(), partial: true});
    if (kind === 'instruction' || kind === 'stop') this.#interrupt();
    return kind;
  }
  final(text) {
    const speaking = this.#io.speaking() && !this.#cut;
    const kind = classify(text, {speaking, spoken: speaking ? this.#io.spoken() : ''});
    if (speaking && (kind === 'instruction' || kind === 'stop')) this.#interrupt();
    else this.#restore();
    this.#cut = false;
    return kind;
  }
  // The sound ended without any recognisable words.
  silence() { this.#restore(); this.#cut = false; }
}

// Energy gate with an adaptive floor. It opens fast and closes after a natural pause.
export class Gate {
  constructor({open = .014, pause = 540, limit = 15000} = {}) {
    Object.assign(this, {open, pause, limit, noise: .003, active: false, loud: 0, quiet: 0, length: 0});
  }
  push(rms, ms, speaking = false) {
    const level = Math.max(this.open, this.noise * 2.6) * (speaking ? 1.7 : 1);
    if (!this.active) {
      if (rms < level) {
        this.noise = this.noise * .96 + rms * .04;
        this.loud = 0;
        return null;
      }
      this.loud += ms;
      if (this.loud < 50) return null;
      Object.assign(this, {active: true, loud: 0, quiet: 0, length: 0});
      return 'start';
    }
    this.length += ms;
    this.quiet = rms < level * .7 ? this.quiet + ms : 0;
    if (this.quiet < this.pause && this.length < this.limit) return null;
    this.active = false;
    return 'end';
  }
  reset() { Object.assign(this, {active: false, loud: 0, quiet: 0, length: 0}); }
}
