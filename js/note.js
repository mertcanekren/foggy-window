// The handwritten note: strokes in and out of the link. One unit is the shorter side of the writer's window, at most 640 pixels.
const GRID = 420, GRID2 = 200, LIMITS = { strokes: 600, points: 20000, chars: 30000, reach: 4 };
const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const zig = (n) => (n < 0 ? -n * 2 - 1 : n * 2), zag = (n) => (n & 1 ? -(n + 1) / 2 : n / 2);

/**
 * Encodes a byte array (with a non-zero leading version byte) as pure-alphanumeric Base62.
 *
 * @author Mertcan Ekren
 * @param {number[]} bytes Bytes beginning with a non-zero byte.
 * @returns {string} Base62 string.
 */
function toBase62(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  let out = '';
  while (n > 0n) { out = B62[Number(n % 62n)] + out; n /= 62n; }
  return out;
}

/**
 * Decodes a pure-alphanumeric Base62 string back into a binary string.
 *
 * @author Mertcan Ekren
 * @param {string} text Base62 string.
 * @returns {string|null} Raw binary string, or null when invalid.
 */
function fromBase62(text) {
  if (!text || !/^[0-9A-Za-z]+$/.test(text)) return null;
  let n = 0n;
  for (let i = 0; i < text.length; i++) {
    const d = B62.indexOf(text[i]);
    if (d < 0) return null;
    n = n * 62n + BigInt(d);
  }
  const bytes = [];
  while (n > 0n) { bytes.push(Number(n & 255n)); n >>= 8n; }
  bytes.reverse();
  return bytes.length ? bytes.map((b) => String.fromCharCode(b)).join('') : null;
}

/**
 * Drops points that lie on a nearly straight line (Ramer-Douglas-Peucker).
 *
 * @author Mertcan Ekren
 * @param {number[][]} pts Points as [x, y].
 * @param {number} slack Largest allowed distance from the line.
 * @returns {number[][]} Fewer points.
 */
export function thin(pts, slack) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = dx * dx + dy * dy;
    let far = 0, at = 0;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] - ax, py = pts[i][1] - ay, u = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0, d = Math.hypot(px - u * dx, py - u * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > slack) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Turns strokes into compact v2 bit-packed link text.
 *
 * @author Mertcan Ekren
 * @param {number[][][]} strokes Strokes in units, centred on the window.
 * @param {number} [longest] Wanted length; long notes are drawn with fewer points until they fit.
 * @returns {string} Text that is safe in a link.
 */
export function encode(strokes, longest = 1100) {
  let text = '';
  for (let slack = 0.0042, i = 0; i < 16; i++, slack *= 1.35) {
    let bits = 0, nbits = 0;
    const bytes = [2];
    const put = (val, w) => {
      bits |= (val & ((1 << w) - 1)) << nbits;
      nbits += w;
      while (nbits >= 8) { bytes.push(bits & 255); bits >>>= 8; nbits -= 8; }
    };
    const putVarint = (n) => { while (n > 127) { put((n & 127) | 128, 8); n = Math.floor(n / 128); } put(n, 8); };
    const putSigned = (v) => {
      const u = zig(v);
      if (u < 16) { put(0, 1); put(u, 4); }
      else if (u < 80) { put(1, 2); put(u - 16, 6); }
      else { put(3, 2); putVarint(u - 80); }
    };
    let x = 0, y = 0;
    for (const s of strokes) {
      const pts = thin(s, slack).map((p) => [Math.round(p[0] * GRID2), Math.round(p[1] * GRID2)]);
      put(1, 1);
      if (pts.length < 16) { put(0, 1); put(pts.length, 4); }
      else { put(1, 1); putVarint(pts.length); }
      let vx = 0, vy = 0;
      for (let k = 0; k < pts.length; k++) {
        const [px, py] = pts[k], dx = px - x, dy = py - y;
        putSigned(k >= 2 ? dx - vx : dx);
        putSigned(k >= 2 ? dy - vy : dy);
        vx = dx; vy = dy; x = px; y = py;
      }
    }
    put(0, 1);
    if (nbits) bytes.push(bits & 255);
    text = `n${toBase62(bytes)}`;
    if (text.length <= longest) break;
  }
  return text;
}

/**
 * Decodes v2 bit-packed strokes from raw binary string.
 *
 * @author Mertcan Ekren
 * @param {string} raw Decoded base64 payload beginning with version byte 2.
 * @returns {number[][][]|null} Strokes, or null when malformed.
 */
function decodeV2(raw) {
  let bitPos = 8, x = 0, y = 0, total = 0;
  const totalBits = raw.length * 8, strokes = [];
  const get = (w) => {
    if (bitPos + w > totalBits) throw new RangeError('short');
    let out = 0;
    for (let i = 0; i < w; i++, bitPos++) {
      out |= ((raw.charCodeAt(bitPos >> 3) >> (bitPos & 7)) & 1) << i;
    }
    return out;
  };
  const getVarint = () => {
    let n = 0, k = 1;
    for (;;) {
      if (k > 2 ** 28) throw new RangeError('big');
      const b = get(8);
      n += (b & 127) * k;
      if (b < 128) return n;
      k *= 128;
    }
  };
  const getSigned = () => {
    if (get(1) === 0) return zag(get(4));
    if (get(1) === 0) return zag(get(6) + 16);
    return zag(getVarint() + 80);
  };
  try {
    for (;;) {
      if (get(1) === 0) {
        const rem = totalBits - bitPos;
        if (rem >= 8 || (rem > 0 && get(rem) !== 0)) return null;
        break;
      }
      const n = get(1) === 0 ? get(4) : getVarint(), pts = [];
      total += n;
      if (!n || total > LIMITS.points || strokes.length >= LIMITS.strokes) return null;
      let vx = 0, vy = 0;
      for (let i = 0; i < n; i++) {
        const ex = getSigned(), ey = getSigned();
        const dx = i >= 2 ? vx + ex : ex, dy = i >= 2 ? vy + ey : ey;
        x += dx; y += dy; vx = dx; vy = dy;
        if (Math.abs(x) > LIMITS.reach * GRID2 || Math.abs(y) > LIMITS.reach * GRID2) return null;
        pts.push([x / GRID2, y / GRID2]);
      }
      strokes.push(pts);
    }
  } catch { return null; }
  return strokes.length ? strokes : null;
}

/**
 * Reads strokes from link text (supports v1 and v2). The text comes from strangers, so everything is checked.
 *
 * @author Mertcan Ekren
 * @param {string} text Text after the # of a link.
 * @returns {number[][][]|null} Strokes, or null when the text is not a note.
 */
export function decode(text) {
  if (!text || text.length > LIMITS.chars) return null;
  if (text[0] === 'n') {
    if (text.length < 2) return null;
    const raw = fromBase62(text.slice(1));
    return raw && raw.charCodeAt(0) === 2 ? decodeV2(raw) : null;
  }
  if (!/^[\w-]+$/.test(text)) return null;
  let raw;
  try { raw = atob(text.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  if (!raw.length) return null;
  if (raw.charCodeAt(0) === 2) return decodeV2(raw);
  if (raw.charCodeAt(0) !== 1) return null;
  let at = 1, x = 0, y = 0, total = 0;
  const strokes = [];
  const num = () => { let n = 0, k = 1; for (;;) { if (at >= raw.length || k > 2 ** 28) throw new RangeError('short'); const b = raw.charCodeAt(at++); n += (b & 127) * k; if (b < 128) return n; k *= 128; } };
  try {
    while (at < raw.length) {
      const n = num(), pts = [];
      total += n;
      if (!n || total > LIMITS.points || strokes.length >= LIMITS.strokes) return null;
      for (let i = 0; i < n; i++) {
        x += zag(num()); y += zag(num());
        if (Math.abs(x) > LIMITS.reach * GRID || Math.abs(y) > LIMITS.reach * GRID) return null;
        pts.push([x / GRID, y / GRID]);
      }
      strokes.push(pts);
    }
  } catch { return null; }
  return strokes.length ? strokes : null;
}

/**
 * Rounds the corners that thinning left behind and spaces the points evenly.
 *
 * @author Mertcan Ekren
 * @param {number[][]} pts Points.
 * @param {number} gap Distance between the new points.
 * @returns {number[][]} Smooth line.
 */
export function smooth(pts, gap) {
  if (pts.length < 2) return pts;
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    const d = [0, 1, 2].map((k) => Math.max(1e-4, Math.sqrt(Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1])))), n = Math.max(1, Math.ceil(d[1] ** 2 / gap));
    // Centripetal Catmull-Rom: no loops at sharp turns.
    const m = (k, c) => { const [a, b, e] = [p[k - 1][c], p[k][c], p[k + 1][c]], u = d[k - 1], v = d[k]; return d[1] * ((b - a) / u - (e - a) / (u + v) + (e - b) / v); };
    const t = [0, 1].map((c) => [m(1, c), m(2, c)]);
    for (let j = 1; j <= n; j++) {
      const u = j / n, u2 = u * u, u3 = u2 * u;
      out.push([0, 1].map((c) => (2 * u3 - 3 * u2 + 1) * p[1][c] + (u3 - 2 * u2 + u) * t[c][0] + (3 * u2 - 2 * u3) * p[2][c] + (u3 - u2) * t[c][1]));
    }
  }
  return out;
}

/** Pixels per unit on a screen of this size. */
export const unit = (w, h) => Math.min(w, h, 640);

/**
 * Finds where a note from another screen goes on this one.
 *
 * @author Mertcan Ekren
 * @param {number[][][]} strokes Strokes in units.
 * @param {number} w Window width in pixels.
 * @param {number} h Window height in pixels.
 * @returns {{scale: number, x: number, y: number}} Pixels per unit and position of the unit origin.
 */
export function fit(strokes, w, h) {
  const all = strokes.flat(), min = [0, 1].map((c) => all.reduce((a, p) => Math.min(a, p[c]), Infinity)), max = [0, 1].map((c) => all.reduce((a, p) => Math.max(a, p[c]), -Infinity));
  const scale = Math.min(unit(w, h), (w * 0.84) / Math.max(0.05, max[0] - min[0]), (h * 0.62) / Math.max(0.05, max[1] - min[1]));
  return { scale, x: w / 2 - ((min[0] + max[0]) / 2) * scale, y: h * 0.45 - ((min[1] + max[1]) / 2) * scale };
}
