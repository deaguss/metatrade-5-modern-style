import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownSoundProblem, pickVoice, cleanSound, OWN_SOUND_MAX } from '../web/js/sound.js';

test('your own order sound: a sound file of a few MB at most', () => {
  assert.equal(ownSoundProblem({ name: 'filled.mp3', size: 40000, type: 'audio/mpeg' }), '');
  assert.equal(ownSoundProblem({ name: 'filled.mp4', size: 900000, type: 'video/mp4' }), '', 'a short video: its sound');
  assert.equal(ownSoundProblem({ name: 'filled.m4a', size: 30000, type: '' }), '', 'no type from Windows: let the decoder say');
  assert.match(ownSoundProblem(null), /No file/);
  assert.match(ownSoundProblem({ name: 'a.wav', size: 0, type: 'audio/wav' }), /empty/);
  assert.match(ownSoundProblem({ name: 'a.wav', size: OWN_SOUND_MAX + 1, type: 'audio/wav' }), /too large/);
  assert.match(ownSoundProblem({ name: 'a.png', size: 100, type: 'image/png' }), /not a sound/);
});

test('your own order sound is made cleaner: no silence around it, no hum, even level, no click', () => {
  const rate = 44100;
  const at = (s) => Math.round(s * rate);
  const n = at(1.2);
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.002;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const hum = 0.02 * Math.sin(2 * Math.PI * 50 * t) + 0.01;   // mains hum and an offset
    const voice = t >= 0.3 && t < 0.8 ? 0.3 * Math.sin(2 * Math.PI * 440 * t) : 0;
    left[i] = hum + voice + noise();
    right[i] = hum + voice * 0.8 + noise();
  }
  const [l, r] = cleanSound([left, right], rate);
  assert.equal(l.length, r.length);
  const secs = l.length / rate;
  assert.ok(secs > 0.55 && secs < 0.66, 'the silence before and after is cut: ' + secs.toFixed(3) + ' s');
  let top = 0;
  for (const ch of [l, r]) for (const v of ch) top = Math.max(top, Math.abs(v));
  assert.ok(Math.abs(top - 0.891) < 0.01, 'the loudest point at -1 dB: ' + top);
  assert.ok(Math.abs(l[0]) < 1e-3 && Math.abs(l[l.length - 1]) < 1e-3, 'a soft start and end');
  // the tail after the tone: the hum is gone (100 Hz high-pass) and the rest turned down
  let tail = 0;
  for (let i = l.length - at(0.04); i < l.length - at(0.03); i++) tail = Math.max(tail, Math.abs(l[i]));
  assert.ok(tail < 0.02, 'the noise after the sound is low: ' + tail);
  const silent = [new Float32Array(1000)];
  assert.equal(cleanSound(silent, rate), silent, 'silence comes back as it went in');
});

test('the voice of "Order filled": English, on this PC, a woman\'s when there is one', () => {
  const v = (name, lang, localService = true) => ({ name, lang, localService });
  const david = v('Microsoft David - English (United States)', 'en-US');
  const zira = v('Microsoft Zira - English (United States)', 'en-US');
  const aria = v('Microsoft Aria Online (Natural) - English (United States)', 'en-US', false);
  const andika = v('Microsoft Andika - Indonesian (Indonesia)', 'id-ID');
  assert.equal(pickVoice([andika, david, zira, aria]), zira);
  assert.equal(pickVoice([andika, david, aria]), david, 'no online voice: the words stay on the PC');
  assert.equal(pickVoice([andika, aria]), null);
  assert.equal(pickVoice([]), null);
  assert.equal(pickVoice(undefined), null);
});
