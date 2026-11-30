// The sound of an order executed: a chime made in the page with Web Audio (two bright notes, a fifth
// apart) and the words "Order filled" from the voices that come with Windows (the browser's speech).
// Nothing is downloaded and there is no file to load.

let ctx = null;
let master = null;
let enabled = true;
let mode = 'both';   // 'chime', 'voice' or 'both'
export const SOUND_MODES = { chime: 'The chime', voice: 'The words "Order filled"', both: 'The chime, then "Order filled"' };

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

export function setSound(on, how) {
  enabled = !!on;
  if (SOUND_MODES[how]) mode = how;
}

// Words in English, in a Windows voice for English when there is one.
function say(text) {
  const s = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voices = s.getVoices();
    u.voice = voices.find((v) => /^en-US/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || null;
    u.lang = u.voice ? u.voice.lang : 'en-US';
    u.rate = 1.05;
    u.volume = 0.9;
    s.cancel();   // two fills at once: say it once
    s.speak(u);
  } catch (e) {
    // no words this time; trading goes on
  }
}

// An order executed: the chime, the words, or both, as the trader chose.
export function orderFilled() {
  if (!enabled) return;
  if (mode !== 'voice') play('fill');
  if (mode !== 'chime') setTimeout(() => say('Order filled'), mode === 'both' ? 350 : 0);
}

export function soundOn() {
  return enabled;
}
