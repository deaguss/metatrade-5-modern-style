// The sound of an order executed: a chime made in the page with Web Audio (two bright notes, a fifth
// apart) and the words "Order filled" from the voices that come with Windows (the browser's speech),
// or a sound file of the trader's own. Nothing is downloaded; the trader's file stays on the PC.

let ctx = null;
let master = null;
let enabled = true;
let mode = 'both';   // 'chime', 'voice', 'both' or 'own'
export const SOUND_MODES = { chime: 'The chime', voice: 'The words "Order filled"', both: 'The chime, then "Order filled"' };

// The trader's own sound file: kept a few seconds at most, a few MB at most.
export const OWN_SOUND_MAX = 3 * 1024 * 1024;
const OWN_SOUND_SECONDS = 6;
let ownName = '';
let ownBuffer = null;
let ownToken = 0;
let ownPlaying = null;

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
  if (SOUND_MODES[how] || how === 'own') mode = how;
}

// '' when the file can be the order sound, else why not (the file as the file picker gives it).
export function ownSoundProblem(file) {
  if (!file) return 'No file was picked.';
  if (!(file.size > 0)) return 'That file is empty.';
  if (file.size > OWN_SOUND_MAX) return 'That file is too large: pick a sound of 3 MB or less (a few seconds).';
  if (file.type && !/^(audio|video)\//i.test(file.type)) return 'That is not a sound: pick an MP3, WAV, OGG or M4A file.';
  return '';
}

function bytesOf(base64) {
  const s = atob(base64);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b.buffer;
}

// A two-pole filter (the usual audio "biquad"): 'hp' lets through what is above f, 'lp' what is below.
function biquad(x, rate, type, f) {
  const w = (2 * Math.PI * f) / rate;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * Math.SQRT1_2);
  const a0 = 1 + al;
  const k = type === 'hp' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [(1 - c) / 2, 1 - c, (1 - c) / 2];
  const [b0, b1, b2, a1, a2] = [k[0] / a0, k[1] / a0, k[2] / a0, (-2 * c) / a0, (1 - al) / a0];
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

// The trader's sound made cleaner, the same way for any file: no offset, no hum or rumble (below
// 100 Hz), no hiss on top (above 15 kHz), the silence before and after cut off, the noise between
// the sounds turned down, the loudest point at -1 dB, and a soft start and end (no click).
// channels: one Float32Array per channel. Silence comes back as it went in.
export function cleanSound(channels, rate) {
  let out = channels.map((ch) => {
    let mean = 0;
    for (let i = 0; i < ch.length; i++) mean += ch[i];
    mean /= ch.length || 1;
    let y = Float32Array.from(ch, (v) => v - mean);
    y = biquad(biquad(y, rate, 'hp', 100), rate, 'hp', 100);   // steep: the hum goes, a voice stays
    if (rate > 32000) y = biquad(y, rate, 'lp', 15000);
    return y;
  });
  const n = out[0] ? out[0].length : 0;
  const level = new Float32Array(n);   // the loudest channel, sample by sample
  let peak = 0;
  for (const ch of out) for (let i = 0; i < n; i++) {
    const v = Math.abs(ch[i]);
    if (v > level[i]) level[i] = v;
    if (v > peak) peak = v;
  }
  if (!(peak > 1e-4)) return channels;

  // how loud, 10 ms at a time around each sample: a single crackle counts for little
  const half = Math.max(1, Math.round(rate * 0.005));
  const sums = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + level[i] * level[i];
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(n, i + half + 1);
    env[i] = Math.sqrt(Math.max(0, sums[b] - sums[a]) / (b - a));
  }

  // the silence before and after: below -40 dB of the loudest point
  const quiet = peak * 0.01;
  let first = 0;
  while (first < n && env[first] < quiet) first++;
  let last = n - 1;
  while (last > first && env[last] < quiet) last--;
  const from = Math.max(0, first - Math.round(rate * 0.015));
  const to = Math.min(n, last + Math.round(rate * 0.08));

  // the noise between the sounds: what stays under -46 dB goes down, to a sixth at most
  const len = to - from;
  const floor = peak * 0.005;
  const gain = new Float32Array(len);
  const open = 1 - Math.exp(-1 / (rate * 0.002));
  const close = 1 - Math.exp(-1 / (rate * 0.06));
  let g = 1;
  for (let i = 0; i < len; i++) {
    const rms = env[from + i];
    const want = rms >= floor ? 1 : Math.max(1 / 6, (rms / floor) * (rms / floor));
    g += (want - g) * (want > g ? open : close);
    gain[i] = g;
  }

  const fadeIn = Math.max(1, Math.round(rate * 0.004));
  const fadeOut = Math.max(1, Math.round(rate * 0.025));
  out = out.map((ch) => {
    const y = ch.slice(from, to);
    for (let i = 0; i < len; i++) y[i] *= gain[i];
    return y;
  });
  let top = 0;
  for (const y of out) for (let i = 0; i < len; i++) top = Math.max(top, Math.abs(y[i]));
  const scale = top > 0 ? 0.891 / top : 1;
  for (const y of out) {
    for (let i = 0; i < len; i++) {
      let v = y[i] * scale;
      if (i < fadeIn) v *= i / fadeIn;
      if (i >= len - fadeOut) v *= (len - 1 - i) / fadeOut;
      y[i] = v;
    }
  }
  return out;
}

// The trader's own sound, as saved ({ name, data: base64 }), or null for none, made cleaner (above).
// Resolves to true when the sound can be played.
export function setOwnSound(saved) {
  const token = ++ownToken;
  ownName = saved && saved.name ? String(saved.name) : '';
  ownBuffer = null;
  if (!saved || !saved.data) return Promise.resolve(false);
  const a = typeof window !== 'undefined' ? audio() : null;
  if (!a) return Promise.resolve(false);
  let bytes;
  try {
    bytes = bytesOf(saved.data);
  } catch (e) {
    return Promise.resolve(false);
  }
  return a.decodeAudioData(bytes).then((buf) => {
    const raw = [];
    for (let c = 0; c < buf.numberOfChannels; c++) raw.push(buf.getChannelData(c));
    const clean = cleanSound(raw, buf.sampleRate);
    const done = a.createBuffer(clean.length, clean[0].length, buf.sampleRate);
    clean.forEach((ch, c) => done.copyToChannel(ch, c));
    if (token === ownToken) ownBuffer = done;
    return true;
  }, () => false);
}

// The name of the trader's own sound file, '' when there is none (or it cannot be played).
export function ownSoundName() {
  return ownBuffer ? ownName : '';
}

function playOwn() {
  const a = audio();
  if (!a || !ownBuffer) return false;
  try {
    if (ownPlaying) ownPlaying.stop();   // two fills at once: one sound
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = ownBuffer;
    src.connect(g);
    g.connect(a.destination);
    const t = a.currentTime + 0.01;
    src.start(t);
    if (ownBuffer.duration > OWN_SOUND_SECONDS) {
      g.gain.setValueAtTime(1, t + OWN_SOUND_SECONDS - 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + OWN_SOUND_SECONDS);
      src.stop(t + OWN_SOUND_SECONDS + 0.05);
    }
    ownPlaying = src;
    src.onended = () => {
      if (ownPlaying === src) ownPlaying = null;
    };
    return true;
  } catch (e) {
    return false;
  }
}

// An English voice kept on this PC (an online voice would send the words out), a woman's when there
// is one, as in most order alerts. null: the browser's own choice.
export function pickVoice(voices) {
  const local = (voices || []).filter((v) => /^en/i.test(v.lang) && v.localService !== false);
  const woman = /zira|aria|jenny|hazel|susan|eva|catherine|female|woman/i;
  return local.find((v) => /^en-US/i.test(v.lang) && woman.test(v.name)) || local.find((v) => woman.test(v.name)) ||
    local.find((v) => /^en-US/i.test(v.lang)) || local[0] || null;
}

// Words in English, in a Windows voice.
function say(text) {
  const s = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = pickVoice(s.getVoices());
    u.lang = u.voice ? u.voice.lang : 'en-US';
    u.rate = 1.05;
    u.volume = 0.9;
    s.cancel();   // two fills at once: say it once
    s.speak(u);
  } catch (e) {
    // no words this time; trading goes on
  }
}

// An order executed: the chime, the words, both, or the trader's own sound, as the trader chose
// (the chime and the words while the own sound is not ready).
export function orderFilled() {
  if (!enabled) return;
  if (mode === 'own' && playOwn()) return;
  const how = SOUND_MODES[mode] ? mode : 'both';
  if (how !== 'voice') play('fill');
  if (how !== 'chime') setTimeout(() => say('Order filled'), how === 'both' ? 350 : 0);
}

export function soundOn() {
  return enabled;
}
