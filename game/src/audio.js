// Procedural sound with the Web Audio API: no audio files, every effect
// is a short oscillator or noise burst shaped by hand. The context is
// created lazily on the first user gesture, as browsers require.

export function createSound() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, volume, delay = 0) {
    if (!ensure()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, delay = 0) {
    if (!ensure()) return;
    const start = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    swing() { noise(0.09, 0.16, 2400); },
    chop() { noise(0.07, 0.5, 700); tone(140, 70, 0.07, 'square', 0.12); },
    crack() { noise(0.12, 0.5, 1100); tone(220, 60, 0.12, 'square', 0.14); },
    pickup() { tone(520, 880, 0.09, 'sine', 0.22); },
    berry() { tone(700, 990, 0.08, 'sine', 0.18); tone(990, 1320, 0.07, 'sine', 0.12, 0.06); },
    eat() { noise(0.08, 0.25, 500); tone(180, 120, 0.1, 'sine', 0.15, 0.05); },
    hurt() { tone(220, 90, 0.18, 'sawtooth', 0.25); noise(0.1, 0.2, 900); },
    wolfHit() { tone(340, 180, 0.12, 'sawtooth', 0.2); },
    wolfDie() { tone(300, 60, 0.4, 'sawtooth', 0.22); },
    growl() { tone(82, 64, 0.5, 'sawtooth', 0.16); tone(88, 70, 0.4, 'square', 0.07, 0.08); },
    build() { noise(0.1, 0.45, 600); tone(120, 80, 0.12, 'triangle', 0.3, 0.02); },
    craft() { tone(440, 660, 0.1, 'triangle', 0.2); tone(660, 880, 0.1, 'triangle', 0.16, 0.09); },
    cook() { noise(0.25, 0.12, 3000); },
    denied() { tone(160, 120, 0.12, 'square', 0.14); },
    nightfall() { tone(392, 392, 0.3, 'sine', 0.12); tone(311, 311, 0.45, 'sine', 0.12, 0.28); },
    dawn() { tone(523, 523, 0.2, 'sine', 0.1); tone(659, 659, 0.2, 'sine', 0.1, 0.16); tone(784, 784, 0.34, 'sine', 0.1, 0.32); },
    death() { tone(330, 55, 1.1, 'triangle', 0.3); },
  };
}
