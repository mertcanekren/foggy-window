// The handwritten note: strokes in and out of the link. One unit is the shorter side of the writer's window, at most 640 pixels.
const GRID = 420, LIMITS = { strokes: 600, points: 20000, chars: 30000, reach: 4 };
const zig = (n) => (n < 0 ? -n * 2 - 1 : n * 2), zag = (n) => (n & 1 ? -(n + 1) / 2 : n / 2);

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
 * Turns strokes into link text.
 *
 * @author Mertcan Ekren
 * @param {number[][][]} strokes Strokes in units, centred on the window.
 * @param {number} [longest] Wanted length; long notes are drawn with fewer points until they fit.
 * @returns {string} Text that is safe in a link.
 */
export function encode(strokes, longest = 1700) {
  let text = '';
  for (let slack = 0.0022, i = 0; i < 16; i++, slack *= 1.35) {
    const bytes = [1], num = (n) => { while (n > 127) { bytes.push((n & 127) | 128); n = Math.floor(n / 128); } bytes.push(n); };
    let x = 0, y = 0;
    for (const s of strokes) {
      const pts = thin(s, slack).map((p) => [Math.round(p[0] * GRID), Math.round(p[1] * GRID)]);
      num(pts.length);
      for (const p of pts) { num(zig(p[0] - x)); num(zig(p[1] - y)); [x, y] = p; }
    }
    text = btoa(bytes.reduce((a, b) => a + String.fromCharCode(b), '')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (text.length <= longest) break;
  }
  return text;
}

/**
 * Reads strokes from link text. The text comes from strangers, so everything is checked.
 *
 * @author Mertcan Ekren
 * @param {string} text Text after the # of a link.
 * @returns {number[][][]|null} Strokes, or null when the text is not a note.
 */
export function decode(text) {
  if (!text || text.length > LIMITS.chars || !/^[\w-]+$/.test(text)) return null;
  let raw;
  try { raw = atob(text.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  let at = 1, x = 0, y = 0, total = 0;
  const strokes = [];
  const num = () => { let n = 0, k = 1; for (;;) { if (at >= raw.length || k > 2 ** 28) throw new RangeError('short'); const b = raw.charCodeAt(at++); n += (b & 127) * k; if (b < 128) return n; k *= 128; } };
  if (raw.charCodeAt(0) !== 1) return null;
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
