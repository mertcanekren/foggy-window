import { WATER, farShore, nearRoofs } from './city.js';
import * as S from './shaders.js';
import { Show, shapePoints } from './sky.js';

const LEVELS = 6;

/** Draws the window: the night outside, the mist on the pane, and the water that runs down. */
export class Glass {
  /**
   * @author Mertcan Ekren
   * @param {HTMLCanvasElement} canvas Canvas that fills the page.
   */
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.canvas = canvas; this.gl = gl;
    this.hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.programs = Object.fromEntries(Object.entries({ sky: [S.QUAD, S.SKY], star: [S.STAR_V, S.DOT_F], fire: [S.FIRE_V, S.DOT_F], town: [S.QUAD, S.TOWN], view: [S.QUAD, S.VIEW], down: [S.QUAD, S.DOWN], up: [S.QUAD, S.UP], line: [S.LINE_V, S.LINE_F], fade: [S.QUAD, S.FADE], dew: [S.QUAD, S.DEW], pane: [S.QUAD, S.PANE], drop: [S.DROP_V, S.DROP_F] }).map(([k, v]) => [k, this.program(...v)]));
    this.none = gl.createVertexArray();
    this.stars = this.points(new Float32Array(0));
    this.dropMesh = this.points(new Float32Array(0));
    this.show = new Show();
    this.sparks = this.points(Glass.ballPoints(190, 24));
    this.shapes = {};
    this.drops = []; this.drips = [];
    this.time = 0; this.open = 1; this.slow = 0; this.quality = 1;
    this.resize();
  }

  /** Directions of a round firework, seen from the side, each repeated for its tail. */
  static ballPoints(count, tail) {
    const out = new Float32Array(count * tail * 4);
    for (let i = 0; i < count; i++) { const z = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996, r = Math.sqrt(1 - z * z), id = Math.random(); for (let k = 0; k < tail; k++) out.set([r * Math.cos(a), z, id, k / tail], (i * tail + k) * 4); }
    return out;
  }

  /** Points of a word or heart, ready for drawing. */
  shape(word) {
    if (!this.shapes[word]) {
      const n = word ? 620 : 260, tail = 4, p = shapePoints(word, n), out = new Float32Array(n * tail * 4), s = word ? 0.27 : 0.17;
      for (let i = 0; i < n; i++) for (let k = 0; k < tail; k++) out.set([p[i * 3] * s, p[i * 3 + 1] * s, p[i * 3 + 2], k / tail], (i * tail + k) * 4);
      this.shapes[word] = this.points(out);
    }
    return this.shapes[word];
  }

  program(vs, fs) {
    const { gl } = this, p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p);
    const at = {};
    for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0); i++) { const u = gl.getActiveUniform(p, i); at[u.name] = [gl.getUniformLocation(p, u.name), u.type]; }
    return { p, at };
  }

  points(data) {
    const { gl } = this, vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    return { vao, buf, count: data.length / 4 };
  }

  target(w, h, hdr = this.hdr) {
    const { gl } = this, tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.soften();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }

  soften() { const { gl } = this; for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }

  picture(source) {
    const { gl } = this, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.soften();
    return { tex };
  }

  /**
   * Fits the picture to the window. The mist starts out untouched afterwards.
   *
   * @author Mertcan Ekren
   */
  resize() {
    const { gl } = this, w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    this.ratio = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(2.6e6 / (w * h))) * this.quality;
    this.w = Math.round(w * this.ratio); this.h = Math.round(h * this.ratio); this.asp = this.w / this.h;
    this.canvas.width = this.w; this.canvas.height = this.h;
    for (const t of this.targets || []) { gl.deleteTexture(t.tex); if (t.fb) gl.deleteFramebuffer(t.fb); }
    this.back = this.target(this.w, this.h); this.view = this.target(this.w, this.h);
    this.chain = Array.from({ length: LEVELS }, (_, i) => this.target(Math.max(2, this.w >> (i + 1)), Math.max(2, this.h >> (i + 1))));
    this.glow = this.target(this.chain[1].w, this.chain[1].h);
    this.wet = this.target(this.w, this.h, false); this.dew = this.target(this.w, this.h, false);
    this.town = this.picture(farShore(this.w, this.h)); this.near = this.picture(nearRoofs(this.w, this.h));
    this.targets = [this.back, this.view, ...this.chain, this.glow, this.wet, this.dew, this.town, this.near];
    this.pass('dew', this.dew, { view: [w, h].map((v) => v * Math.min(1, 900 / Math.min(w, h) + 0.35)) });
    this.drops = []; this.drips = [];
    // Leave out what the frame covers.
    this.edge = Math.round(Math.max(7, Math.min(w, h) * 0.018) * this.ratio);
  }

  setStars(list) { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, this.stars.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list.flatMap((s) => s.slice(0, 4))), gl.STATIC_DRAW); this.stars.count = list.length; }

  use(name, values) {
    const { gl } = this, { p, at } = this.programs[name];
    gl.useProgram(p);
    let unit = 0;
    for (const [k, v] of Object.entries(values)) {
      if (!at[k]) continue;
      const [loc, type] = at[k];
      if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(loc, unit++); }
      else if (type === gl.INT) gl.uniform1i(loc, v);
      else if (type === gl.FLOAT) gl.uniform1f(loc, v);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
      else gl.uniform4fv(loc, v);
    }
  }

  into(t) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.w, t ? t.h : this.h); }

  pass(name, to, values) { const { gl } = this; this.into(to); this.use(name, values); gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }

  dots(name, mesh, values) { const { gl } = this; if (!mesh.count) return; this.use(name, values); gl.bindVertexArray(mesh.vao); gl.drawArrays(gl.POINTS, 0, mesh.count); }

  /**
   * Wipes the mist along a line.
   *
   * @author Mertcan Ekren
   * @param {number[]} a Start in page pixels.
   * @param {number[]} b End in page pixels.
   * @param {number} r Half of the width in page pixels.
   * @param {'finger'|'hand'|'water'} [by] What wipes.
   */
  wipe(a, b, r, by = 'finger') {
    const { gl, ratio: k } = this;
    this.into(this.wet);
    this.use('line', { a: a.map((v) => v * k), b: b.map((v) => v * k), r: r * k, view: [this.w, this.h], soft: by === 'hand' ? 0.72 : by === 'finger' ? 0.58 : 0.4, ch: by === 'finger' ? [1, 0, 0, 0] : by === 'water' ? [0, 1, 0, 0] : [0, 0, 1, 0] });
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
  }

  /** Lets water gather below a point; some of it runs down after a while. */
  drip(x, y, r, wait = 1 + Math.random() * 3) { if (this.drips.length < 40) this.drips.push({ x, y, r, at: this.time + wait }); }

  /** Covers the whole pane with fresh mist at once. */
  mistOver() { const { gl } = this; this.into(this.wet); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.drops = []; this.drips = []; }

  /** Lets the mist come back little by little. */
  breathe(amount) {
    const { gl } = this;
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.ONE);
    this.pass('fade', this.wet, { v: Math.max(1, Math.round(amount * 255)) / 255 });
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
    this.drops = this.drops.filter(() => Math.random() > amount * 1.5); this.drips = [];
  }

  /** Moves the drops: they stick, slip, leave a trail and small beads, and get smaller on the way. */
  run(dt) {
    const height = this.h / this.ratio;
    for (const d of this.drips.filter((q) => q.at <= this.time)) this.drops.push({ x: d.x, y: d.y, r: d.r, v: 0, fast: 20, swing: Math.random() * 9 });
    this.drips = this.drips.filter((q) => q.at > this.time);
    for (const d of this.drops) {
      if (!d.fast) continue;
      if (Math.random() < dt * 1.6) d.fast = Math.random() < 0.3 ? 2 : 18 + Math.random() * 95 * (d.r / 4);
      d.v += (d.fast - d.v) * Math.min(1, dt * 5);
      const x = d.x, y = d.y;
      d.y += d.v * dt; d.x += Math.sin(d.y * 0.045 + d.swing) * d.v * dt * 0.13;
      this.wipe([x, y], [d.x, d.y], d.r * 0.92, 'water');
      d.r -= d.v * dt * 0.0052;
      if (Math.random() < d.v * dt * 0.028) this.drops.push({ x: d.x + (Math.random() - 0.5) * 1.5, y: d.y - d.r * 2.2, r: 0.7 + Math.random() * d.r * 0.32, v: 0, fast: 0 });
      if (d.r < 1.25) d.fast = 0;
    }
    this.drops = this.drops.filter((d) => d.y < height + 20).slice(-420);
  }

  /**
   * Draws one picture.
   *
   * @author Mertcan Ekren
   * @param {number} dt Seconds since the last one.
   */
  render(dt) {
    const { gl, show } = this, t = (this.time += dt);
    this.run(dt);
    show.update(t, this.asp / 2);
    const base = { t, asp: this.asp, water: WATER, H: this.h, flash: show.flash, zoom: 60 };
    this.pass('sky', this.back, base);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.dots('star', this.stars, base);
    for (const b of show.bursts) {
      const big = b.kind === 'word' || b.kind === 'heart', fits = b.kind === 'word' ? Math.min(1, (this.asp / 2) / 0.3) : 1;
      this.dots('fire', big ? this.shape(b.kind === 'word' ? this.word || '' : '') : this.sparks, { ...base, age: t - b.t - b.rise, rise: b.rise, size: b.size * fits, seed: b.seed, life: b.life, at: [b.x, b.y], c1: b.color, c2: b.second, kind: big ? 3 : b.kind === 'willow' ? 2 : 1 });
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.pass('town', this.back, { ...base, pic: this.town });
    gl.disable(gl.BLEND);
    this.pass('view', this.view, { ...base, back: this.back, near: this.near });
    let from = this.view;
    for (const c of this.chain) { this.pass('down', c, { src: from, px: [0.5 / c.w, 0.5 / c.h] }); from = c; }
    this.pass('up', this.glow, { src: this.chain[2], px: [0.5 / this.chain[2].w, 0.5 / this.chain[2].h] });
    for (let i = LEVELS - 2; i >= 0; i--) {
      this.pass('up', this.chain[i], { src: this.chain[i + 1], px: [0.5 / this.chain[i + 1].w, 0.5 / this.chain[i + 1].h] });
    }
    this.pass('pane', null, { view: this.view, mist: this.chain[0], glow: this.glow, wet: this.wet, dew: this.dew, px: [1 / this.w, 1 / this.h], size: [this.w, this.h], edge: this.edge, t, open: this.open, flash: show.flash });
    const k = this.ratio, data = new Float32Array(this.drops.length * 4);
    this.drops.forEach((d, i) => data.set([d.x * k, d.y * k, d.r * k, d.fast ? 1.15 + Math.min(0.75, d.v / 130) : 1.05], i * 4));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dropMesh.buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); this.dropMesh.count = this.drops.length;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.dots('drop', this.dropMesh, { size: [this.w, this.h], glow: this.glow });
    gl.disable(gl.BLEND);
  }
}
