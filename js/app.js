import { Glass } from './glass.js';
import { decode, encode, fit, smooth, unit } from './note.js';
import { starsAt } from './sky.js';

const TEXT = {
  tr: { title: 'Buğulu Cam', write: 'Parmağınla cama bir şey yaz.', undo: 'Geri al', clear: 'Sil', send: 'Gönder', ready: 'Notun hazır', about: 'Linki açan, notun kendi camına senin el yazınla yazıldığını görür. Not linkin içindedir, sunucuya kaydedilmez.', copy: 'Linki kopyala', copied: 'Kopyalandı', share: 'Başka uygulama', preview: 'Önizle', close: 'Kapat', wipe: 'Şimdi camı elinle sil.', again: 'Tekrar izle', reply: 'Sen de yaz', back: 'Nota dön', midnight: 'Gece yarısı bu linki bir daha aç.', year: 'Mutlu yıllar', message: 'Camına bir şey yazdım, aç bak:', broken: 'Bu link eksik gelmiş. Gönderenden yeniden iste.', old: 'Bu tarayıcı camı çizemiyor. Linki güncel bir Chrome ya da Safari ile aç.', label: 'Buğulu cam. Parmağınla ya da fareyle yazabilirsin.' },
  en: { title: 'Foggy Window', write: 'Write something with your finger.', undo: 'Undo', clear: 'Clear', send: 'Send', ready: 'Your note is ready', about: 'Whoever opens the link sees it being written on their window in your handwriting. The note is inside the link and is not saved on a server.', copy: 'Copy link', copied: 'Copied', share: 'Other app', preview: 'Preview', close: 'Close', wipe: 'Now wipe the glass.', again: 'Watch again', reply: 'Write one back', back: 'Back to my note', midnight: 'Open this link again at midnight.', year: 'Happy New Year', message: 'I wrote something on your window:', broken: 'This link is incomplete. Ask for it again.', old: 'This browser cannot draw the window. Open the link in a current Chrome or Safari.', label: 'Foggy window. Write with your finger or mouse.' },
};
const query = new URLSearchParams(location.search), lang = ['tr', 'en'].includes(query.get('lang')) ? query.get('lang') : (navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en', T = TEXT[lang];
const $ = (id) => document.getElementById(id), LINE = 0.0175;
// ?at=2027-01-01T00:00 pretends that it is another time, to look at the window as it will be then.
const shift = Number.isNaN(Date.parse(query.get('at'))) ? 0 : Date.parse(query.get('at')) - Date.now();
const clock = () => new Date(Date.now() + shift);

let glass, mode = 'write', strokes = [], pen = null, hand = null, wiped = [], seen = new Set(), script = null, note = null, mine = null, revealed = false, fading = 0, lastDay = 0;

/** Shows a line of text on the glass, or takes it away. */
function hint(text) { if (text) $('hint').textContent = text; $('hint').classList.toggle('is-on', Boolean(text)); }

/** Updates the buttons below the writing. */
function tools() { $('tools').hidden = mode !== 'write' || !strokes.length || !$('sheet').hidden; }

const newYear = () => { const d = clock(); return d.getMonth() === 0 && d.getDate() === 1; };
const newYearsEve = () => { const d = clock(); return d.getMonth() === 11 && d.getDate() === 31; };

/** Starts the fireworks that fit the date. */
function celebrate(secs) { const big = newYear(); glass.word = big ? String(clock().getFullYear()) : ''; glass.show.start(glass.time, secs, big); }

/** Turns a point in units into page pixels. */
const spot = (p, f) => [f.x + p[0] * f.scale, f.y + p[1] * f.scale];
const own = () => { const w = glass.canvas.clientWidth, h = glass.canvas.clientHeight; return { scale: unit(w, h), x: w / 2, y: h / 2 }; };

/**
 * Draws a stroke at once.
 *
 * @author Mertcan Ekren
 * @param {number[][]} s Stroke in units.
 * @param {{scale: number, x: number, y: number}} f Place on the page.
 */
function drawStroke(s, f) {
  const pts = smooth(s, 0.012).map((p) => spot(p, f)), r = Math.max(2.8, LINE * f.scale);
  if (pts.length === 1) glass.wipe(pts[0], pts[0], r * 1.15);
  for (let i = 1; i < pts.length; i++) glass.wipe(pts[i - 1], pts[i], r);
}

/** Lets water collect where a stroke is lowest, unless it would run through writing further down. */
function weep(s, f) {
  let low = s[0], long = 0;
  for (let i = 1; i < s.length; i++) { if (s[i][1] > low[1]) low = s[i]; long += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); }
  const inTheWay = (mode === 'read' ? note : strokes).some((o) => o.some((p) => Math.abs(p[0] - low[0]) < 0.07 && p[1] > low[1] + 0.03));
  if (!inTheWay && Math.random() < 0.25 + long * 0.9) { const [x, y] = spot(low, f), r = Math.max(2.8, LINE * f.scale); glass.drip(x, y + r * 0.7, Math.min(5.2, 2.2 + r * 0.24 + Math.random() * 1.2)); }
}

/** Draws everything again, for example after the window changed its size. */
function redraw() {
  glass.mistOver();
  if (mode === 'write') for (const s of strokes) drawStroke(s, own());
  else if (note) { const f = fit(note, glass.canvas.clientWidth, glass.canvas.clientHeight); for (const s of script ? note.slice(0, script.at) : note) drawStroke(s, f); if (script) script.i = 0; }
  for (const [a, b, r] of wiped) glass.wipe(a, b, r, 'hand');
}

/** Switches to writing. */
function write() {
  mode = 'write'; script = null; note = null; wiped = []; revealed = false;
  document.body.classList.remove('is-reading');
  $('after').hidden = true;
  redraw(); tools();
  hint(strokes.length ? '' : T.write);
}

/**
 * Plays a note as if somebody were writing it now.
 *
 * @author Mertcan Ekren
 * @param {number[][][]} list Strokes in units.
 */
function read(list) {
  mode = 'read'; note = list; wiped = []; seen = new Set(); revealed = false;
  document.body.classList.add('is-reading');
  $('after').hidden = true; $('sheet').hidden = true;
  tools(); hint(''); glass.mistOver();
  const lines = list.map((s) => smooth(s, 0.012)), total = lines.reduce((a, l) => a + l.length, 0);
  // Long notes are written faster, so that nobody waits for more than about ten seconds.
  script = { lines, at: 0, i: 0, wait: 1.3, pace: Math.max(105, total / 8), gap: Math.min(0.16, 2.4 / lines.length) };
}

/** Continues the writing by one step. */
function play(dt) {
  const f = fit(note, glass.canvas.clientWidth, glass.canvas.clientHeight), r = Math.max(2.8, LINE * f.scale);
  let left = dt;
  while (left > 0 && script) {
    if (script.wait > 0) { const w = Math.min(left, script.wait); script.wait -= w; left -= w; continue; }
    const line = script.lines[script.at];
    if (script.i === 0) { const p = spot(line[0], f); glass.wipe(p, p, r * (line.length === 1 ? 1.15 : 1)); script.i = 1; }
    let n = Math.max(1, Math.round(left * script.pace));
    while (n-- > 0 && script.i < line.length) { glass.wipe(spot(line[script.i - 1], f), spot(line[script.i], f), r); script.i++; }
    if (script.i < line.length) return;
    weep(line, f);
    left -= 0.016; script.at++; script.i = 0; script.wait = script.gap;
    if (script.at >= script.lines.length) { script = null; setTimeout(() => { if (mode === 'read' && !revealed && !script) hint(T.wipe); }, 1300); }
  }
}

/** Remembers which part of the glass is clean and starts the reward once enough is. */
function uncover(a, b, r) {
  const w = glass.canvas.clientWidth, h = glass.canvas.clientHeight, nx = 16, ny = 20, dx = b[0] - a[0], dy = b[1] - a[1];
  const away = (x, y) => { const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / Math.max(1e-6, dx * dx + dy * dy))); return Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (away((i + 0.5) / nx * w, (j + 0.5) / ny * h) < r * 1.1) seen.add(j * nx + i);
  if (seen.size > 14) hint('');
  if (!revealed && !script && seen.size > nx * ny * 0.36) {
    revealed = true;
    celebrate(newYear() ? 26 : 9);
    setTimeout(() => {
      if (mode !== 'read' || !revealed) return;
      $('after-text').textContent = newYear() ? T.year : newYearsEve() ? T.midnight : '';
      $('reply').textContent = mine ? T.back : T.reply;
      $('after').hidden = false;
    }, 3800);
  }
}

/** Handles finger and mouse on the glass. */
function touch() {
  const c = glass.canvas, at = (e) => [e.clientX, e.clientY], palm = () => Math.min(c.clientWidth, c.clientHeight, 900) * 0.088;
  c.addEventListener('pointerdown', (e) => {
    if (e.button || pen || hand) return;
    try { c.setPointerCapture(e.pointerId); } catch { /* The pointer is already gone. */ }
    if (mode === 'write') {
      if (!$('sheet').hidden) { closeSheet(); return; }
      if (fading) { fading = 0; redraw(); }
      const f = own(), p = at(e);
      pen = { id: e.pointerId, f, last: p, pts: [[(p[0] - f.x) / f.scale, (p[1] - f.y) / f.scale]] };
      glass.wipe(p, p, Math.max(2.8, LINE * f.scale) * 1.1);
      hint(''); $('tools').hidden = true;
    } else if (!script) { // Nobody wipes the note away before it is finished.
      hand = { id: e.pointerId, last: at(e), far: 0 }; }
  });
  c.addEventListener('pointermove', (e) => {
    const all = e.getCoalescedEvents?.() || [], moves = all.length ? all : [e];
    if (pen && pen.id === e.pointerId) for (const m of moves) {
      const p = at(m), { f } = pen;
      if (Math.hypot(p[0] - pen.last[0], p[1] - pen.last[1]) < 1.5) continue;
      glass.wipe(pen.last, p, Math.max(2.8, LINE * f.scale));
      pen.last = p; pen.pts.push([(p[0] - f.x) / f.scale, (p[1] - f.y) / f.scale]);
    }
    if (hand && hand.id === e.pointerId) for (const m of moves) {
      const p = at(m), r = palm(), d = Math.hypot(p[0] - hand.last[0], p[1] - hand.last[1]);
      if (d < 2) continue;
      glass.wipe(hand.last, p, r, 'hand'); wiped.push([hand.last, p, r]);
      hand.far += d;
      if (hand.far > 210) { hand.far = 0; glass.drip(p[0] + (Math.random() - 0.5) * r, p[1] + r * 0.9, 2.6 + Math.random() * 2.6, 0.4 + Math.random() * 2); }
      uncover(hand.last, p, r); hand.last = p;
    }
  });
  const up = (e) => {
    if (pen && pen.id === e.pointerId) { strokes.push(pen.pts); weep(pen.pts, pen.f); pen = null; tools(); }
    if (hand && hand.id === e.pointerId) hand = null;
  };
  c.addEventListener('pointerup', up);
  c.addEventListener('pointercancel', up);
}

/** Address of the page with the note in it. */
const link = () => `${location.origin}${location.pathname}?n=${encode(strokes)}`;

/** Opens the panel with the ways to send the note. */
function openSheet() {
  $('sheet').hidden = false; tools();
  $('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${T.message}\n${link()}`)}`;
  $('copy').textContent = T.copy;
  $('sheet').focus({ preventScroll: true });
}
function closeSheet() { $('sheet').hidden = true; tools(); }

/** Copies the link, also where the clipboard is not available. */
async function copy() {
  const url = link();
  try { await navigator.clipboard.writeText(url); } catch {
    const box = document.createElement('textarea');
    box.value = url; box.style.cssText = 'position:fixed;opacity:0;user-select:text'; document.body.append(box); box.select(); document.execCommand('copy'); box.remove();
  }
  $('copy').textContent = T.copied;
  setTimeout(() => { $('copy').textContent = T.copy; }, 2000);
}

/** Connects the buttons. */
function bind() {
  for (const id of ['undo', 'clear', 'send', 'copy', 'share', 'preview', 'close', 'again', 'reply']) $(id).textContent = T[id];
  $('sheet-title').textContent = T.ready; $('sheet-text').textContent = T.about;
  glass.canvas.setAttribute('aria-label', T.label);
  document.documentElement.lang = lang; document.title = T.title;
  $('share').hidden = !navigator.share;
  $('undo').onclick = () => { strokes.pop(); redraw(); tools(); if (!strokes.length) hint(T.write); };
  $('clear').onclick = () => { strokes = []; fading = 1; tools(); hint(T.write); };
  $('send').onclick = openSheet;
  $('close').onclick = closeSheet;
  $('copy').onclick = copy;
  $('share').onclick = () => navigator.share({ text: T.message, url: link() }).catch(() => {});
  $('preview').onclick = () => { mine = strokes; read(decode(encode(strokes))); };
  $('again').onclick = () => { glass.show.until = 0; read(note); };
  $('reply').onclick = () => {
    strokes = mine || []; mine = null; glass.show.until = 0;
    const p = new URLSearchParams(location.search);
    if (p.has('n') || location.hash) { p.delete('n'); history.replaceState(null, '', location.pathname + (p.toString() ? `?${p}` : '')); }
    write();
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
  addEventListener('hashchange', open);
  // Phones change the height when their bars come and go. Wait until it settles and nobody is touching the glass.
  let later = 0;
  const settle = () => { clearTimeout(later); later = setTimeout(() => { if (pen || hand) { settle(); return; } if (innerWidth === glass.canvas.clientWidth && innerHeight === glass.canvas.clientHeight) return; place(); redraw(); }, 160); };
  addEventListener('resize', settle);
}

/** Gives the canvas the size of the page. */
function place() { const c = glass.canvas; c.style.width = `${innerWidth}px`; c.style.height = `${innerHeight}px`; glass.resize(); }

/** Opens the note in the address, or an empty window. */
function open() {
  const text = new URLSearchParams(location.search).get('n') || location.hash.slice(1), list = decode(text);
  mine = null;
  if (list) { read(list); return; }
  strokes = []; write();
  if (text) hint(T.broken);
}

/** Runs once per picture. */
function frame(dt) {
  if (script) play(dt);
  if (fading > 0) { glass.breathe(dt * 2.2); fading -= dt * 2; if (fading <= 0) { fading = 0; glass.mistOver(); for (const s of strokes) drawStroke(s, own()); } }
  // The big show starts by itself when the year changes while the page is open.
  const day = clock().getDate();
  if (lastDay && day !== lastDay && newYear()) celebrate(40);
  lastDay = day;
  // During the show the rest of the mist thins out, so that nobody has to wipe every corner.
  glass.open += ((mode === 'read' && revealed ? 0.12 : 1) - glass.open) * Math.min(1, dt * (revealed ? 0.35 : 6));
  glass.render(dt);
}

try {
  glass = new Glass($('glass'));
  place(); bind(); touch(); open();
  const stars = () => glass.setStars(starsAt(clock().getTime(), clock().getTimezoneOffset()));
  stars(); setInterval(stars, 60000);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1;
  let last = 0, slow = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    frame(dt * calm);
    // A slow device gets fewer pixels.
    slow = dt > 0.03 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 50 && glass.quality > 0.5 && document.hasFocus() && !pen && !hand) { slow = 0; glass.quality *= 0.78; glass.resize(); redraw(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  glass.canvas.addEventListener('webglcontextlost', () => location.reload());
} catch (err) {
  console.error(err);
  document.body.replaceChildren(Object.assign(document.createElement('p'), { className: 'plain', textContent: T.old }));
}
