// Paints the view outside: a town across the water and the snowy roofs in front of the window. Bright pixels become lamps in the shader.
export const WATER = 0.4;

/** Repeatable random numbers. */
export const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const WARM = ['#ffcf7a', '#ffdf9f', '#ffb45c', '#ffc068', '#ffe9c4'];

/**
 * Paints hills, bridge and houses on the far shore.
 *
 * @author Mertcan Ekren
 * @param {number} w Width in pixels.
 * @param {number} h Height in pixels.
 * @returns {HTMLCanvasElement} Picture with a transparent sky.
 */
export function farShore(w, h) {
  const [c, g] = sheet(w, h), r = seeded(20261231), base = h * (1 - WATER), u = h / 1000;
  const pick = (a) => a[Math.floor(r() * a.length)];
  const hill = (top, wave, k, color, lamps, size) => {
    const y = (x) => base - (top + wave * Math.sin(x / (170 * u) + k) + wave * 0.5 * Math.sin(x / (71 * u) + k * 3)) * u;
    const fill = g.createLinearGradient(0, base - (top + wave) * u, 0, base);
    fill.addColorStop(0, color[0]); fill.addColorStop(1, color[1]);
    g.fillStyle = fill;
    g.beginPath(); g.moveTo(0, base);
    for (let x = 0; x <= w; x += 3) g.lineTo(x, y(x) - r() * 1.6 * u);
    g.lineTo(w, base); g.fill();
    for (let i = 0; i < (lamps * w) / h; i++) {
      const x = r() * w, p = r() ** 0.7, yy = y(x) + (base - y(x)) * p + 3 * u, s = (size * (0.6 + r() * 0.8)) * u;
      g.globalAlpha = 0.35 + 0.65 * r();
      g.fillStyle = r() < 0.1 ? '#bcd4ff' : pick(WARM);
      g.fillRect(x, yy, s, s);
    }
    g.globalAlpha = 1;
  };
  hill(118, 22, 0.6, ['#141f3c', '#1d2947'], 420, 1.5);
  hill(74, 16, 2.4, ['#101a33', '#18233f'], 520, 1.9);
  // The bridge.
  const deck = base - 42 * u, towers = [w * 0.5 - 235 * u, w * 0.5 + 175 * u], top = base - 150 * u;
  g.strokeStyle = '#27365c'; g.lineWidth = 3.4 * u;
  g.beginPath(); g.moveTo(0, deck); g.lineTo(w, deck); g.stroke();
  const sag = (x0, x1, f) => { const n = Math.round(Math.abs(x1 - x0) / (7 * u)); for (let i = 0; i <= n; i++) f(x0 + ((x1 - x0) * i) / n, i / n); };
  const cable = (x0, x1, mid) => sag(x0, x1, (x, t) => {
    const y = mid ? top + (deck - 9 * u - top) * (1 - (2 * t - 1) ** 2) : top + (deck - top) * (1 - (1 - t) ** 2);
    g.strokeStyle = '#22305277'; g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, deck); g.stroke();
    g.fillStyle = '#cfe0ff'; g.beginPath(); g.arc(x, y, 1.25 * u, 0, 7); g.fill();
  });
  cable(towers[0], towers[1], true); cable(towers[0], towers[0] - 250 * u, false); cable(towers[1], towers[1] + 250 * u, false);
  for (const t of towers) { for (const s of [-1, 1]) { g.fillStyle = '#3a4c7d'; g.fillRect(t + s * 6 * u - 1.8 * u, top - 4 * u, 3.6 * u, base - top); } for (const y of [0, 0.33, 0.66]) g.fillRect(t - 7 * u, top + (deck - top) * y, 14 * u, 2.6 * u); g.fillStyle = '#ff5a4a'; g.beginPath(); g.arc(t, top - 7 * u, 2.2 * u, 0, 7); g.fill(); }
  for (let x = 0; x < w; x += 13 * u) { g.fillStyle = '#ffd489'; g.fillRect(x, deck - 4 * u, 1.9 * u, 1.9 * u); }
  // Houses along the shore, back row first.
  for (const row of [0, 1]) for (let x = -20 * u; x < w;) {
    const bw = (22 + r() * 30) * u, edge = Math.min(1, Math.abs(x / w - 0.5) * 2.2), bh = (row ? 20 + r() * 30 : 34 + r() * 44 + edge * 34) * u, y = base - bh, roof = r() < 0.5 ? (6 + r() * 7) * u : 0;
    g.fillStyle = row ? pick(['#121a30', '#171d33', '#1b1f35']) : pick(['#17213d', '#1a2543', '#141d38']);
    g.fillRect(x, y, bw, bh);
    g.fillStyle = row ? '#7488b4' : '#5a6c98';
    if (roof) { g.beginPath(); g.moveTo(x - 2 * u, y + u); g.lineTo(x + bw / 2, y - roof); g.lineTo(x + bw + 2 * u, y + u); g.fill(); } else g.fillRect(x - u, y - 2.4 * u, bw + 2 * u, 3 * u);
    const cw = 6.2 * u, ch = 8.4 * u, cols = Math.floor((bw - 4 * u) / cw), lit = 0.25 + r() * 0.45;
    for (let j = 0; j * ch < bh - 9 * u; j++) for (let i = 0; i < cols; i++) if (r() < lit) { g.globalAlpha = 0.45 + r() * 0.55; g.fillStyle = r() < 0.08 ? '#a9c8ff' : pick(WARM); g.fillRect(x + (bw - cols * cw) / 2 + i * cw + 1.4 * u, y + 5 * u + j * ch, 3.1 * u, 4.4 * u); }
    g.globalAlpha = 1;
    x += bw + (r() < 0.3 ? r() * 8 * u : 0);
  }
  // A round stone tower with a lit gallery.
  const tx = w * 0.5 + 62 * u, th = 128 * u, body = g.createLinearGradient(tx - 15 * u, 0, tx + 15 * u, 0);
  body.addColorStop(0, '#5b4634'); body.addColorStop(0.45, '#8a6a48'); body.addColorStop(1, '#33283a');
  g.fillStyle = body; g.fillRect(tx - 14 * u, base - th, 28 * u, th); g.fillRect(tx - 17 * u, base - th - 5 * u, 34 * u, 7 * u); g.fillRect(tx - 12 * u, base - th - 21 * u, 24 * u, 17 * u);
  g.fillStyle = '#ffd98f'; for (let i = -2; i <= 2; i++) g.fillRect(tx + i * 4.6 * u - 1.4 * u, base - th - 17 * u, 2.8 * u, 9 * u);
  for (const [i, j] of [[-6, 24], [4, 24], [-1, 52], [-6, 80], [4, 80]]) g.fillRect(tx + i * u, base - th + j * u, 2.6 * u, 6 * u);
  g.fillStyle = '#8093bd'; g.beginPath(); g.moveTo(tx - 15 * u, base - th - 20 * u); g.lineTo(tx, base - th - 56 * u); g.lineTo(tx + 15 * u, base - th - 20 * u); g.fill();
  g.fillStyle = '#4d5d88'; g.beginPath(); g.moveTo(tx, base - th - 56 * u); g.lineTo(tx + 15 * u, base - th - 20 * u); g.lineTo(tx + 3 * u, base - th - 20 * u); g.fill();
  // Quay with street lamps.
  g.fillStyle = '#64759d'; g.fillRect(0, base - 5 * u, w, 5 * u);
  g.fillStyle = '#0c1325'; g.fillRect(0, base - 2.4 * u, w, 2.6 * u);
  for (let x = 8 * u; x < w; x += 31 * u) { g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(x, base - 13 * u, 2.3 * u, 0, 7); g.fill(); g.fillStyle = '#0c1325'; g.fillRect(x - 0.5 * u, base - 11 * u, u, 8 * u); }
  return c;
}

/**
 * Paints the snowy roofs and trees right in front of the window.
 *
 * @author Mertcan Ekren
 * @param {number} w Width in pixels.
 * @param {number} h Height in pixels.
 * @returns {HTMLCanvasElement} Picture, transparent above the roofs.
 */
export function nearRoofs(w, h) {
  const [c, g] = sheet(w, h), r = seeded(77), u = h / 1000;
  const glow = (x, y, s, a) => { const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, `rgba(255,176,88,${a})`); f.addColorStop(0.22, `rgba(255,170,80,${a * 0.42})`); f.addColorStop(0.55, `rgba(255,160,70,${a * 0.09})`); f.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = f; g.fillRect(x - s, y - s, 2 * s, 2 * s); };
  const pine = (x, y, s, lights) => {
    g.fillStyle = '#1a1418'; g.fillRect(x - 3 * s, y - 14 * s, 6 * s, 16 * s);
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, ty = y - 10 * s - t * 118 * s, half = (46 - t * 38) * s, tall = 34 * s;
      const jag = (dy, k, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x, ty - tall + dy); const n = 9; for (let j = 0; j <= n; j++) { const q = j / n * 2 - 1; g.lineTo(x + q * half * k, ty + dy + (j % 2 ? -7 : 2) * s + (1 - q * q) * 7 * s + r() * 2 * s); } g.fill(); };
      jag(0, 1, i % 2 ? '#0f2430' : '#122a37'); jag(-7 * s, 0.86, '#6f86ad'); jag(-11 * s, 0.74, '#a3b5d6'); jag(-4 * s, 0.5, '#16303c');
    }
    if (lights) for (let i = 0; i < 46; i++) { const t = r() ** 1.3, half = (43 - t * 38) * s, q = r() * 2 - 1; g.fillStyle = ['#ffd27a', '#ffd27a', '#ff6a55', '#7fd0ff', '#8dffb0'][Math.floor(r() * 5)]; g.beginPath(); g.arc(x + q * half * 0.9, y - 8 * s - t * 122 * s, 1.9 * s, 0, 7); g.fill(); }
    if (lights) { glow(x, y - 146 * s, 36 * s, 0.42); g.fillStyle = '#fff1c4'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.571, q = (i % 2 ? 3.4 : 8) * s; g.lineTo(x + Math.cos(a) * q, y - 146 * s + Math.sin(a) * q); } g.fill(); }
  };
  const house = (x, y, bw, wall, peak, wide) => {
    const f = g.createLinearGradient(0, y, 0, h);
    f.addColorStop(0, '#2b2430'); f.addColorStop(1, '#15131f');
    g.fillStyle = f; g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.lineTo(x + bw / 2, y - peak); g.lineTo(x + bw, y); g.lineTo(x + bw, h); g.fill();
    // Chimney first, then the thick snow.
    const cx = x + bw * 0.72; g.fillStyle = '#33262b'; g.fillRect(cx, y - peak * 0.95, 13 * u, peak * 0.8); g.fillStyle = '#b9c8e4'; g.beginPath(); g.roundRect(cx - 2.5 * u, y - peak * 0.95 - 6 * u, 18 * u, 8 * u, 4 * u); g.fill();
    const lip = 15 * u, over = 13 * u, snow = g.createLinearGradient(x, y - peak, x + bw, y + lip);
    snow.addColorStop(0, '#c2d0ea'); snow.addColorStop(0.5, '#9fb2d6'); snow.addColorStop(1, '#6d81ac');
    g.fillStyle = snow; g.beginPath(); g.moveTo(x - over, y + 9 * u); g.quadraticCurveTo(x + bw / 2 - 12 * u, y - peak - 11 * u, x + bw / 2, y - peak - 15 * u); g.quadraticCurveTo(x + bw / 2 + 12 * u, y - peak - 11 * u, x + bw + over, y + 9 * u);
    g.quadraticCurveTo(x + bw + over + 2 * u, y + 17 * u, x + bw + over - 7 * u, y + lip + 2 * u); g.lineTo(x + bw / 2, y - peak + 13 * u); g.lineTo(x - over + 7 * u, y + lip + 2 * u); g.quadraticCurveTo(x - over - 3 * u, y + 17 * u, x - over, y + 9 * u); g.fill();
    const n = Math.max(1, Math.round((bw - 20 * u) / (wide * u))), ww = 21 * u, wh = 30 * u;
    for (let j = 0; y + 34 * u + j * 58 * u < h; j++) for (let i = 0; i < n; i++) {
      const wx = x + (bw * (i + 0.5)) / n - ww / 2, wy = y + 26 * u + j * 58 * u, on = r() < 0.72;
      if (on) glow(wx + ww / 2, wy + wh / 2, 46 * u, 0.3);
      if (on) { const l = g.createLinearGradient(0, wy, 0, wy + wh); l.addColorStop(0, '#ffc56a'); l.addColorStop(1, '#ffdf9c'); g.fillStyle = l; } else g.fillStyle = '#1b2540';
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#231a20'; g.fillRect(wx + ww / 2 - u, wy, 2 * u, wh); g.fillRect(wx, wy + wh * 0.42, ww, 2 * u);
      g.fillStyle = '#b4c4e2'; g.beginPath(); g.roundRect(wx - 3 * u, wy + wh - u, ww + 6 * u, 5 * u, 2.5 * u); g.fill();
    }
  };
  const m = w / 2;
  const ground = g.createLinearGradient(0, h - 140 * u, 0, h); ground.addColorStop(0, '#a4b4d4'); ground.addColorStop(0.35, '#7c8eb8'); ground.addColorStop(1, '#4d5d86');
  g.fillStyle = ground; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h - (118 + 16 * Math.sin(x / (120 * u)) + 24 * Math.abs(x / w - 0.5)) * u); g.lineTo(w, h); g.fill();
  for (let x = m - 420 * u; x > -200 * u; x -= 290 * u) { house(x, h - (165 + r() * 40) * u, 190 * u, 0, 66 * u, 52); pine(x + 236 * u, h - 96 * u, u * (0.9 + r() * 0.3), false); }
  for (let x = m + 330 * u; x < w + 60 * u; x += 290 * u) { house(x, h - (160 + r() * 45) * u, 200 * u, 0, 62 * u, 52); pine(x - 40 * u, h - 100 * u, u * (0.8 + r() * 0.4), false); }
  // Lamplight and footprints on the snow.
  for (const [x, y, s, a] of [[-36, 78, 90, 0.34], [70, 60, 100, 0.26], [-150, 50, 90, 0.24]]) { g.save(); g.translate(m + x * u, h - y * u); g.scale(1, 0.4); glow(0, 0, s * u, a); g.restore(); }
  g.fillStyle = '#54648d'; for (let i = 0; i < 26; i++) { const t = i / 26; g.beginPath(); g.ellipse(m + (16 + 30 * Math.sin(t * 4.2) + (i % 2 ? 3.4 : -3.4) * (1.5 - t)) * u, h - (4 + t * 108) * u, (3.1 - 1.7 * t) * u, (1.9 - 1.1 * t) * u, 0, 0, 7); g.fill(); }
  pine(m - 122 * u, h - 104 * u, 0.85 * u, false);
  house(m - 300 * u, h - 178 * u, 150 * u, 0, 58 * u, 48);
  house(m + 62 * u, h - 150 * u, 210 * u, 0, 74 * u, 52);
  pine(m - 36 * u, h - 92 * u, 1.12 * u, true);
  return c;
}
