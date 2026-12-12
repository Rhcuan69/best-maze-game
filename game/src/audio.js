// audio.js — every sound the court makes, synthesised with WebAudio
// oscillators: no files, no network. A soft water-drip ambience under
// footsteps, a chime for Sun Keys, a low toll when the Tide Gate opens.
// Browsers demand a gesture first, so the context wakes on the first key
// or click and stays silent (never broken) until then.

const NOTES = {
  step: { freq: 180, type: 'sine', dur: 0.05, gain: 0.015 },
  path: { freq: 520, type: 'sine', dur: 0.08, gain: 0.03 },
  shard: { freq: 1175, type: 'sine', dur: 0.16, gain: 0.05, slide: 1568 },
  key: { freq: 784, type: 'triangle', dur: 0.34, gain: 0.09, slide: 1175 },
  'gate-open': { freq: 196, type: 'triangle', dur: 0.9, gain: 0.12, slide: 392 },
  flare: { freq: 1400, type: 'sawtooth', dur: 0.4, gain: 0.04, slide: 300 },
  hit: { freq: 220, type: 'sawtooth', dur: 0.35, gain: 0.08, slide: 82 },
  denied: { freq: 146, type: 'square', dur: 0.14, gain: 0.035 },
  chalk: { freq: 900, type: 'sine', dur: 0.07, gain: 0.025, slide: 640 },
  clear: { freq: 523, type: 'triangle', dur: 0.8, gain: 0.1, slide: 1047 },
};

export function createAudio() {
  let ctx = null;
  let master = null;
  let dripTimer = null;

  function wake() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    scheduleDrips();
  }

  // The flooded court drips somewhere in the dark, every few seconds.
  function scheduleDrips() {
    const drip = () => {
      if (!ctx) return;
      tone(900 + Math.random() * 700, 'sine', 0.22, 0.012, 420);
      dripTimer = setTimeout(drip, 2600 + Math.random() * 5200);
    };
    dripTimer = setTimeout(drip, 1800);
  }

  function tone(freq, type, dur, gain, slideTo) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    wake,
    /** Play the sound named by a world event, unless muted. */
    play(event, muted) {
      if (muted || !ctx) return;
      const note = NOTES[event];
      if (!note) return;
      tone(note.freq, note.type, note.dur, note.gain, note.slide);
      if (event === 'key' || event === 'clear') {
        // A little harmony a fifth up, a breath later.
        setTimeout(() => tone(note.freq * 1.5, 'sine', note.dur, note.gain * 0.6, note.slide && note.slide * 1.5), 90);
      }
    },
    dispose() {
      if (dripTimer) clearTimeout(dripTimer);
      if (ctx) ctx.close();
      ctx = null;
    },
  };
}
