// Real stars for the current night, and fireworks.
// Right ascension in hours, declination in degrees, brightness (smaller is brighter), colour index.
const STARS = [[5.919, 7.41, 0.5, 1.8], [5.242, -8.2, 0.13, -0.1], [5.418, 6.35, 1.64, -0.2], [5.533, -0.3, 2.2, -0.2], [5.604, -1.2, 1.7, -0.2], [5.679, -1.94, 1.8, -0.2], [5.796, -9.67, 2.06, -0.2], [5.585, 9.93, 3.4, -0.1], [5.59, -5.4, 2.9, 0], [6.752, -16.72, -1.46, 0], [6.378, -17.96, 1.98, -0.2], [7.14, -26.39, 1.84, 0.7], [6.977, -28.97, 1.5, -0.2], [7.402, -29.3, 2.45, -0.1], [7.655, 5.22, 0.34, 0.4], [7.453, 8.29, 2.9, -0.1], [7.755, 28.03, 1.14, 1], [7.577, 31.89, 1.58, 0], [6.629, 16.4, 1.93, 0], [6.383, 22.51, 2.9, 1.6], [6.732, 25.13, 3, 1.4], [7.335, 21.98, 3.5, 0.3], [4.599, 16.51, 0.85, 1.5], [5.438, 28.61, 1.65, -0.1], [5.627, 21.14, 3, -0.2], [4.33, 15.63, 3.65, 1], [4.476, 15.87, 3.4, 0.2], [4.382, 17.54, 3.76, 1], [4.477, 19.18, 3.5, 1], [3.791, 24.1, 2.87, -0.1], [3.82, 24.05, 3.6, -0.1], [3.748, 24.11, 3.7, -0.1], [3.763, 24.37, 3.9, -0.1], [3.773, 23.95, 4.1, -0.1], [3.755, 24.47, 4.3, -0.1], [5.278, 46, 0.08, 0.8], [5.992, 44.95, 1.9, 0], [5.995, 37.21, 2.6, -0.1], [4.95, 33.17, 2.7, 1.5], [5.545, -17.82, 2.6, 0.2], [5.471, -20.76, 2.84, 0.8], [5.216, -16.21, 3.2, -0.1], [5.131, -5.09, 2.8, 0.1], [3.967, -13.51, 2.95, 1.6], [8.268, 9.19, 3.5, 1.5], [10.139, 11.97, 1.35, -0.1], [9.46, -8.66, 1.98, 1.4], [2.12, 23.46, 2, 1.2], [3.038, 4.09, 2.5, 1.6], [3.405, 49.86, 1.8, 0.5], [3.136, 40.96, 2.1, -0.1], [13.42, -11.16, 0.97, -0.2], [14.261, 19.18, -0.05, 1.2], [18.616, 38.78, 0.03, 0], [19.846, 8.87, 0.77, 0.2], [20.69, 45.28, 1.25, 0.1], [22.961, -29.62, 1.16, 0.1], [0.727, -17.99, 2, 1], [23.063, 28.08, 2.4, 1.6], [0.14, 29.09, 2.06, -0.1], [1.162, 35.62, 2.05, 1.6], [16.49, -26.43, 1, 1.8], [12.9, 55.96, 1.77, 0], [11.062, 61.75, 1.79, 1]];
const RAD = Math.PI / 180;

/**
 * Works out where the bright stars stand now. The window looks towards Orion when it is up, otherwise south.
 *
 * @author Mertcan Ekren
 * @param {number} now Time in milliseconds.
 * @param {number} offset Minutes from the local clock to UTC, as given by getTimezoneOffset.
 * @returns {number[][]} Stars as [x, height, brightness, colour]; degrees from the middle and above the horizon.
 */
export function starsAt(now, offset) {
  // The clock tells roughly how far east we are. Turkey keeps the time of a place 13 degrees further east.
  const lon = offset === -180 ? 32 : -offset / 4, lat = 40 * RAD, days = now / 864e5 - 10957.5, side = 280.46062 + 360.98564737 * days + lon;
  const place = (ra, dec) => { const H = (side - ra * 15) * RAD, d = dec * RAD, alt = Math.asin(Math.sin(d) * Math.sin(lat) + Math.cos(d) * Math.cos(lat) * Math.cos(H)); return [Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.sin(lat) * Math.cos(H)), alt]; };
  const orion = place(5.6, 0), view = orion[1] > 12 * RAD ? orion[0] : Math.PI;
  return STARS.map(([ra, dec, mag, tint]) => { const [az, alt] = place(ra, dec), da = Math.atan2(Math.sin(az - view), Math.cos(az - view)); return [(da * Math.cos(alt)) / RAD, alt / RAD, 10 ** (-0.22 * mag), tint, Math.abs(da)]; }).filter((s) => s[1] > 2 && s[4] < 1.5);
}

/**
 * Turns a word or a heart into the points of a firework.
 *
 * @author Mertcan Ekren
 * @param {string} word Text, or an empty string for a heart.
 * @param {number} count Number of points.
 * @returns {Float32Array} Points as x, y, random.
 */
export function shapePoints(word, count) {
  const out = new Float32Array(count * 3), spots = [];
  if (word) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = 420; c.height = 150;
    g.font = '800 130px "Avenir Next", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeText(word, 210, 78, 410);
    const d = g.getImageData(0, 0, 420, 150).data;
    for (let y = 0; y < 150; y += 2) for (let x = 0; x < 420; x += 2) if (d[(y * 420 + x) * 4 + 3] > 120) spots.push([(x - 210) / 210, (75 - y) / 210]);
  } else for (let i = 0; i < 900; i++) { const a = i / 900 * 6.2832; spots.push([Math.sin(a) ** 3 * 0.8, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 20 + 0.08]); }
  for (let i = 0; i < count; i++) { const s = spots[Math.floor((i + 0.5) / count * spots.length)]; out.set([s[0] + (Math.random() - 0.5) * 0.012, s[1] + (Math.random() - 0.5) * 0.012, Math.random()], i * 3); }
  return out;
}

const COLORS = [[1.1, 0.5, 0.1], [1.2, 0.12, 0.08], [0.12, 0.42, 1.3], [0.12, 1, 0.3], [1.2, 0.16, 0.55], [1.05, 0.82, 0.45], [0.55, 0.22, 1.3]];

/** Plans the show: which rocket goes up when and what it becomes. */
export class Show {
  constructor() { this.bursts = []; this.next = 0; this.until = 0; this.grand = false; this.flash = [0, 0, 0]; }

  /**
   * Starts a show.
   *
   * @author Mertcan Ekren
   * @param {number} t Current time in seconds.
   * @param {number} secs How long new rockets keep coming.
   * @param {boolean} grand Whether this is the big one with the year.
   */
  start(t, secs, grand) {
    this.until = t + secs; this.grand = grand;
    if (grand) this.launch(t + 0.1, 0, 0.77, 'word', [1, 0.78, 0.36]);
    else this.launch(t + 0.1, 0, 0.76, 'heart', [1, 0.3, 0.36]);
    this.next = t + (grand ? 3.4 : 2.2);
  }

  /** Adds one rocket. x counts from the middle, both in window heights. */
  launch(t, x, y, kind, color = COLORS[Math.floor(Math.random() * COLORS.length)]) {
    const big = kind === 'word' || kind === 'heart';
    this.bursts.push({ t, rise: 1.1 + Math.random() * 0.3, x, y, kind, color, second: Math.random() < 0.5 ? color : COLORS[Math.floor(Math.random() * COLORS.length)], size: big ? 1 : 0.1 + Math.random() * 0.09, life: big ? 4.2 : kind === 'willow' ? 3.6 : 2.4, seed: Math.random() * 100 });
  }

  /**
   * Launches what is due, removes what has faded, and adds up the light in the sky.
   *
   * @author Mertcan Ekren
   * @param {number} t Time in seconds.
   * @param {number} half Half of the window width in window heights.
   */
  update(t, half) {
    if (t > this.next && t < this.until) {
      const x = (Math.random() * 2 - 1) * Math.min(half * 0.85, 0.75);
      this.launch(t, x, 0.62 + Math.random() * 0.26, Math.random() < 0.25 ? 'willow' : 'ball');
      this.next = t + (this.grand ? 0.22 + Math.random() * 0.5 : 0.6 + Math.random() * 0.8);
    }
    this.bursts = this.bursts.filter((b) => t - b.t - b.rise < b.life);
    this.flash = [0, 0, 0];
    for (const b of this.bursts) { const a = t - b.t - b.rise; if (a > 0) for (let c = 0; c < 3; c++) this.flash[c] += b.color[c] * Math.exp(-a * 3.2) * 0.5; }
  }
}
