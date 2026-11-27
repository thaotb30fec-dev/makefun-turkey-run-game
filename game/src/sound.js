// Tiny synthesised sound effects: no audio files, no network, just the WebAudio
// oscillator. Everything is guarded: a headless run or a browser with audio off
// must never throw. Sound starts only after a user gesture (the first key or
// pointer press), as browsers require; until then calls are silent no-ops.
export function createSound() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** A short note: oscillator type, start/end frequency, seconds, delay. */
  function note(type, from, to, seconds, delay, volume) {
    if (muted || !ensure()) return;
    try {
      const t0 = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.05);
    } catch {
      // Sound is decoration: never let it break the game.
    }
  }

  /** A burst of filtered noise (a thud or a rustle). */
  function noise(seconds, delay, volume, frequency) {
    if (muted || !ensure()) return;
    try {
      const t0 = context.currentTime + delay;
      const length = Math.max(1, Math.floor(context.sampleRate * seconds));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = frequency;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(t0);
    } catch {
      // Sound is decoration: never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      note('sine', 320, 640, 0.14, 0, 0.9);
    },
    land() {
      noise(0.08, 0, 0.35, 400);
    },
    pickup() {
      note('triangle', 660, 660, 0.07, 0, 0.9);
      note('triangle', 990, 990, 0.1, 0.06, 0.9);
    },
    feather() {
      note('triangle', 523, 523, 0.08, 0, 0.9);
      note('triangle', 659, 659, 0.08, 0.07, 0.9);
      note('triangle', 784, 784, 0.12, 0.14, 0.9);
    },
    pie() {
      note('sine', 392, 392, 0.09, 0, 0.9);
      note('sine', 523, 523, 0.09, 0.08, 0.9);
      note('sine', 659, 659, 0.14, 0.16, 0.9);
    },
    hit() {
      noise(0.22, 0, 1, 300);
      note('sawtooth', 160, 60, 0.22, 0, 0.7);
    },
    throwKnife() {
      noise(0.12, 0, 0.4, 2400);
    },
    caught() {
      note('sawtooth', 392, 370, 0.16, 0, 0.7);
      note('sawtooth', 370, 349, 0.16, 0.15, 0.7);
      note('sawtooth', 349, 196, 0.4, 0.3, 0.7);
    },
    win() {
      const seq = [523, 659, 784, 1047];
      seq.forEach((freq, i) => note('triangle', freq, freq, 0.16, i * 0.11, 0.9));
      note('triangle', 1319, 1319, 0.3, 0.46, 0.9);
    },
    click() {
      note('sine', 700, 700, 0.05, 0, 0.6);
    },
  };
}
