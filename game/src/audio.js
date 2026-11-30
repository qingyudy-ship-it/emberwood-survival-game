// Tiny synthesised sound effects: no audio files, just the Web Audio oscillator, so the
// game stays a handful of static files with no network request. Silent until the player
// first interacts, as browsers require.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      context = AudioContext ? new AudioContext() : null;
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, duration, type, gain) {
    const ctx = ensure();
    if (ctx === null || ctx.state === 'suspended') return;
    try {
      const oscillator = ctx.createOscillator();
      const amplifier = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      amplifier.gain.setValueAtTime(gain, ctx.currentTime);
      amplifier.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(amplifier);
      amplifier.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    gather() {
      blip(660, 0.09, 'sine', 0.08);
    },
    hit() {
      blip(180, 0.12, 'square', 0.06);
    },
    build() {
      blip(440, 0.12, 'triangle', 0.09);
      setTimeout(() => blip(660, 0.14, 'triangle', 0.09), 90);
    },
    eat() {
      blip(520, 0.08, 'sine', 0.08);
    },
    night() {
      blip(220, 0.4, 'sawtooth', 0.05);
    },
  };
}
