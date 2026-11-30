// The sound of an order executed, made in the page with Web Audio: nothing is downloaded and there
// is no file to load. Two bright notes, a fifth apart.

let ctx = null;
let master = null;
let enabled = true;

function audio() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// A browser lets a page make sound once the person has pressed something on it: the first press
// on the page gets the sound ready, so a fill that comes later (a pending order) still rings.
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => audio(), { once: true, capture: true });
}

function tone(a, { f, f2 = 0, at, dur, type = 'sine', gain = 0.2 }) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(master);
  o.start(at);
  o.stop(at + dur + 0.03);
}

const SOUNDS = {
  // an order filled: two bright notes, a fifth apart
  fill(a, t) {
    tone(a, { f: 880, at: t, dur: 0.14, type: 'triangle', gain: 0.22 });
    tone(a, { f: 1318.5, at: t + 0.09, dur: 0.42, gain: 0.2 });
  },
};

export function play(name) {
  if (!enabled || !SOUNDS[name]) return;
  const a = audio();
  if (!a) return;
  try {
    SOUNDS[name](a, a.currentTime + 0.01);
  } catch (e) {
    // no sound this time; trading goes on
  }
}

export function setSound(on) {
  enabled = !!on;
}

export function soundOn() {
  return enabled;
}
