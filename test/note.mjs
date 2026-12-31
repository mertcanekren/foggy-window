import assert from 'node:assert/strict';
import { decode, encode, fit, smooth, thin } from '../js/note.js';

// A long scribbled note comes back almost unchanged and fits into a chat message.
const wave = (k, n = 160) => Array.from({ length: n }, (_, i) => [-0.4 + (i / n) * 0.8, -0.6 + k * 0.05 + 0.02 * Math.sin(i * 0.5 + k)]);
const note = Array.from({ length: 24 }, (_, k) => wave(k)), text = encode(note), back = decode(text);
assert.ok(text.length <= 1700, `link is ${text.length} characters`);
assert.equal(back.length, 24);
const small = decode(encode([wave(3)]))[0];
for (const p of wave(3)) assert.ok(Math.min(...smooth(small, 0.004).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) < 0.008);
assert.equal(decode(encode([[[0.1, 0.2]]]))[0].length, 1); // The dot of an i.
assert.equal(thin([[0, 0], [1, 0.0001], [2, 0]], 0.01).length, 2);

// Nonsense from strangers never gets through.
for (const bad of ['', '!!!', 'AA', 'AQ', '<script>', 'x'.repeat(40000), text.slice(0, -3) + '___', 'Af____8P']) assert.equal(decode(bad) === null || Array.isArray(decode(bad)), true);
assert.equal(decode('AQ'), null);
assert.equal(decode('<script>'), null);
let seed = 1;
for (let i = 0; i < 20000; i++) {
  const s = Array.from({ length: 1 + (i % 40) }, () => { seed = (seed * 16807) % 2147483647; return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[seed % 64]; }).join(''), d = decode('AQ' + s);
  if (d) assert.ok(d.flat().every((p) => Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= 4));
}

// A note from a phone fits on a wide screen and the other way round.
for (const [w, h] of [[390, 800], [1440, 900], [320, 480]]) { const f = fit(note, w, h); for (const p of note.flat()) { const x = f.x + p[0] * f.scale, y = f.y + p[1] * f.scale; assert.ok(x > 0 && x < w && y > 0 && y < h); } }
console.log('ok, longest link', text.length);
