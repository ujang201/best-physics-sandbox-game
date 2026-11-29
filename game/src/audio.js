// Tumbleyard — all sound is synthesized with WebAudio (no audio files):
// a thud, a pop, a boom, a chime and a click. Everything is guarded so a
// browser with no audio, or a headless one, simply stays quiet.
let ctx = null;
let muted = false;

function audioContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  const ac = audioContext();
  if (!ac || muted) return;
  try {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + when);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + when + dur);
    amp.gain.setValueAtTime(0.0001, ac.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + when + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.05);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noise(dur, gain, when = 0, lowpass = 1200) {
  const ac = audioContext();
  if (!ac || muted) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ac.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    src.start(ac.currentTime + when);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export function unlockAudio() {
  const ac = audioContext();
  if (ac && ac.state === 'suspended') {
    ac.resume().catch(() => {});
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

export function play(name, strength = 1) {
  const s = Math.max(0.2, Math.min(1, strength));
  switch (name) {
    case 'thud':
      tone(110, 0.09, 'sine', 0.14 * s, 0, 55);
      noise(0.06, 0.05 * s);
      break;
    case 'place':
      tone(520, 0.06, 'triangle', 0.1);
      break;
    case 'pop':
      tone(880, 0.08, 'sine', 0.12, 0, 1400);
      noise(0.05, 0.06);
      break;
    case 'boom':
      noise(0.5, 0.3);
      tone(70, 0.45, 'sine', 0.22, 0, 35);
      break;
    case 'star':
      [880, 1108, 1318, 1760].forEach((f, i) => tone(f, 0.14, 'triangle', 0.11, i * 0.08));
      break;
    case 'click':
      tone(700, 0.05, 'square', 0.06);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.12));
      break;
    case 'lose':
      tone(330, 0.25, 'sawtooth', 0.08, 0, 220);
      tone(220, 0.4, 'sawtooth', 0.08, 0.22, 147);
      break;
    default:
      break;
  }
}
