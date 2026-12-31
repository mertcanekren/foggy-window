import assert from 'node:assert/strict';
import { decode, encode, fit, smooth, thin } from '../js/note.js';

// A long scribbled note comes back almost unchanged and fits into a chat message.
const wave = (k, n = 160) => Array.from({ length: n }, (_, i) => [-0.4 + (i / n) * 0.8, -0.6 + k * 0.05 + 0.02 * Math.sin(i * 0.5 + k)]);
const note = Array.from({ length: 24 }, (_, k) => wave(k)), text = encode(note), back = decode(text);
assert.ok(text.length <= 1100, `link is ${text.length} characters`);
assert.match(text, /^n[0-9A-Za-z]+$/);
assert.equal(back.length, 24);
const waveText = encode([wave(3)]);
assert.ok(waveText.length < 80, `single wave link is ${waveText.length} characters`);
assert.match(waveText, /^n[0-9A-Za-z]+$/);
const small = decode(waveText)[0];
for (const p of wave(3)) assert.ok(Math.min(...smooth(small, 0.004).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))) < 0.008);
assert.equal(decode(encode([[[0.1, 0.2]]]))[0].length, 1); // The dot of an i.
assert.equal(thin([[0, 0], [1, 0.0001], [2, 0]], 0.01).length, 2);

// Backward compatibility with existing v1 links.
const v1 = decode('AQNUqAFUVH4pAfkCpwE');
assert.equal(v1.length, 2);
assert.equal(v1[0].length, 3);
assert.equal(v1[1].length, 1);
assert.ok(Math.hypot(v1[0][0][0] - 0.1, v1[0][0][1] - 0.2) < 0.005);
assert.ok(Math.hypot(v1[0][2][0] - 0.35, v1[0][2][1] - 0.25) < 0.005);
assert.ok(Math.hypot(v1[1][0][0] - (-0.1), v1[1][0][1] - 0.05) < 0.005);

// Real-world v1 note round-trips to a compact WhatsApp-safe Base62 link.
const realV1 = 'AQHjBdcCBxNEH4QBETINFhkcJRwbEBecApECBxQAGAAWBhYIBhAIDgYUAB4DDAUMCRIlBDEBOg92CTIHDgcKEwYXBDcBIwcE_ALnARVSD2wDKAEW8wIU6AKmAQ0PJRUrESMJGwMXAQ0GAxAAHAYYDhwsPmZqCBAFCg8KLQ5XCj0AIPYCSTwBUAsACwcNCw0LBREBDwItGAsMCQwDEAIMFg4yDkoKQAAGBQgZAikJEg4xEBEIAw4ACgQICAoUBB4BOgoDFUAlDgQgADILCg8AEQUJEQ8TABkEEQwbGA8SBxIADgQQDgoQBIABFAYBChEEPt8BH94BARwIAgdEKSYCHgcGBwQNAA0FCQkhAQ8MESQBCgQiCgYeAhgABAMFGVkCBQYDCgEOBgokOgE4BjcKIw4jEh0KCRIFGAQMBg';
const realReencoded = encode(decode(realV1));
assert.ok(realReencoded.length <= 240, `real note link is ${realReencoded.length} characters`);
assert.match(realReencoded, /^n[0-9A-Za-z]+$/);
assert.equal(decode(realReencoded).length, 13);

// Nonsense from strangers never gets through.
for (const bad of ['', '!!!', 'AA', 'AQ', 'Ag', 'n', '<script>', 'x'.repeat(40000), text.slice(0, -3) + '___', 'Af____8P']) assert.equal(decode(bad) === null || Array.isArray(decode(bad)), true);
assert.equal(decode('AQ'), null);
assert.equal(decode('Ag'), null);
assert.equal(decode('n'), null);
assert.equal(decode('<script>'), null);
let seed = 1;
for (let i = 0; i < 20000; i++) {
  const s = Array.from({ length: 1 + (i % 40) }, () => { seed = (seed * 16807) % 2147483647; return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[seed % 64]; }).join('');
  for (const prefix of ['AQ', 'Ag', 'n']) {
    const d = decode(prefix + s);
    if (d) assert.ok(d.flat().every((p) => Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= 4));
  }
}

// A note from a phone fits on a wide screen and the other way round.
for (const [w, h] of [[390, 800], [1440, 900], [320, 480]]) { const f = fit(note, w, h); for (const p of note.flat()) { const x = f.x + p[0] * f.scale, y = f.y + p[1] * f.scale; assert.ok(x > 0 && x < w && y > 0 && y < h); } }
console.log('ok, longest link', text.length, 'single wave', waveText.length, 'real note', realReencoded.length);
