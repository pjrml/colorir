// Páginas de Natal: bolas (1), coroa (2), árvore (3), aldeia (4).
// Uso: node ferramentas/paginas/natal.mjs [bolas coroa arvore aldeia]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TAU, f, lerp, rng, spline, poly, sample, shape, line, circle, ellipse, ink, inside, page, save } from '../kit.mjs';

const RAD = Math.PI / 180;
/** Coloca um grupo com escala, mantendo a espessura do traço final em sw. */
const put = (body, x, y, rot, s, sw, flip = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${(s * flip).toFixed(3)} ${s.toFixed(3)})" stroke-width="${(sw / s).toFixed(2)}">${body}</g>`;
const blob = (pts, o) => shape(spline(pts, true), o);
const curve = (pts, sw) => line(spline(pts), sw);

// ---------- Abeto ----------
const needleD = (x, y, a, len, w) => {
  const c = Math.cos(a), s = Math.sin(a), p = (u, v) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
  return `M${p(0, 0)}C${p(len * .18, -w * .62)} ${p(len * .72, -w * .66)} ${p(len, 0)}C${p(len * .72, w * .66)} ${p(len * .18, w * .62)} ${p(0, 0)}Z`;
};
/** Ramo inteiro numa só forma, de bordo serrilhado virado para a ponta. w = meia largura, teeth = dentes por lado. */
function frond(pts, w, teeth, { stem = 4, seed = 1, sw = 3 } = {}) {
  const r = rng(seed), s = sample(pts, 24), L = s.length - 1;
  const prof = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, .2 + t * .74)), .8);
  const at = (t, h, adv = 0) => { const [x, y, a] = s[Math.max(0, Math.min(L, Math.round(t * L)))]; return [x - Math.sin(a) * h + Math.cos(a) * adv, y + Math.cos(a) * h + Math.sin(a) * adv]; };
  const P = (p) => `${f(p[0])} ${f(p[1])}`, side = (k) => Array.from({ length: teeth }, (_, i) => {
    const t0 = i / teeth, t1 = (i + 1) / teeth, W = w * prof((i + .5) / teeth) * r.range(.93, 1.07);
    return { a: at(t0, k * w * prof(t0) * .56), c: at(t0 + .5 / teeth, k * W * 1.02, 0), b: at(t0 + .5 / teeth, k * W * 1.12, w * .62), d: at(t0 + .8 / teeth, k * W * .72, w * .18), e: at(t1, k * w * prof(t1) * .56) };
  });
  const A = side(1), B = side(-1), tip = at(1, 0, w * .75);
  let d = `M${P(at(0, 0))}L${P(A[0].a)}`;
  for (const z of A) d += `Q${P(z.c)} ${P(z.b)}Q${P(z.d)} ${P(z.e)}`;
  d += `Q${P(at(1, w * .22, w * .3))} ${P(tip)}Q${P(at(1, -w * .22, w * .3))} ${P(B[teeth - 1].e)}`;
  for (const z of B.reverse()) d += `Q${P(z.d)} ${P(z.b)}Q${P(z.c)} ${P(z.a)}`;
  return shape(d + 'Z') + ink(pts, stem, { start: 1, end: .35, peak: .15 });
}
/** Raminho de abeto numa só forma: agulhas em dedo, abertas só para fora. Duas áreas por raminho. n = agulhas por lado. */
function fir(pts, { n = 8, len = 70, wid = 18, stem = 5, open = 58, tip = 28, seed = 1, prof, sw = 4 } = {}) {
  const r = rng(seed), s = sample(pts, 24), L = s.length - 1, h = wid * .3;
  const at = (t, k) => { const [x, y, a] = s[Math.round(Math.max(0, Math.min(1, t)) * L)]; return [x - Math.sin(a) * h * k, y + Math.cos(a) * h * k, a]; };
  const pf = prof ?? ((t) => .62 + .5 * Math.sin(Math.PI * lerp(.12, .92, t)));
  const P = (x, y) => `${f(x)} ${f(y)}`;
  const side = (k) => {
    const N = Array.from({ length: n }, (_, i) => {
      const t0 = i / n * .97, t1 = (i + 1) / n * .97, tm = (t0 + t1) / 2, A = at(t0, k), B = at(t1, k), a = s[Math.round(tm * L)][2];
      return { A, B, l: len * pf(tm) * r.range(.93, 1.07), g: a + k * lerp(open, tip, tm) * RAD + r.range(-.03, .03), m: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] };
    });
    // largura limitada pela distância às agulhas vizinhas, para não se cruzarem
    const gap = (z, y) => { if (!y) return 1e9; const u = Math.min(z.l, y.l) * .72, X = z.m[0] + Math.cos(z.g) * u, Y = z.m[1] + Math.sin(z.g) * u; return Math.abs((X - y.m[0]) * -Math.sin(y.g) + (Y - y.m[1]) * Math.cos(y.g)); };
    // o vale entre agulhas fica um pouco afastado do caule, para a fenda abrir limpa
    for (let i = 0; i < n - 1; i++) { const z = N[i], y = N[i + 1], u = Math.min(z.l, y.l) * .16; z.B = y.A = [(z.m[0] + y.m[0] + (Math.cos(z.g) + Math.cos(y.g)) * u) / 2, (z.m[1] + y.m[1] + (Math.sin(z.g) + Math.sin(y.g)) * u) / 2]; }
    return N.map((z, i) => {
      const w = Math.max(wid * .45, Math.min(wid, gap(z, N[i - 1]) * .7, gap(z, N[i + 1]) * .7)), c = Math.cos(z.g), q = Math.sin(z.g);
      const p = (u, v) => [z.m[0] + c * u - q * v * k, z.m[1] + q * u + c * v * k], l = z.l;
      return { A: z.A, B: z.B, T: p(l, 0), a1: p(l * .45, w * .5), a2: p(l * .9, w * .46), b1: p(l * .9, -w * .46), b2: p(l * .45, -w * .5) };
    });
  };
  const a = side(1), b = side(-1), b0 = [...b], e = at(1, 0), c = Math.cos(e[2]), q = Math.sin(e[2]), l = len * pf(1) * .95, E = (u, v) => P(e[0] + c * u - q * v, e[1] + q * u + c * v);
  let d = `M${P(...a[0].A)}`;
  for (const z of a) d += `C${P(...z.a1)} ${P(...z.a2)} ${P(...z.T)}C${P(...z.b1)} ${P(...z.b2)} ${P(...z.B)}`;
  d += `C${E(l * .3, wid * .6)} ${E(l * .9, wid * .5)} ${E(l, 0)}C${E(l * .9, -wid * .5)} ${E(l * .3, -wid * .6)} ${P(...b[n - 1].B)}`;
  for (const z of b.reverse()) d += `C${P(...z.b2)} ${P(...z.b1)} ${P(...z.T)}C${P(...z.a2)} ${P(...z.a1)} ${P(...z.A)}`;
  // tinta no fundo das fendas: enche a parte mais estreita, que o balde não consegue pintar
  const bz = (p0, p1, p2, p3, t) => [0, 1].map((m) => (1 - t) ** 3 * p0[m] + 3 * (1 - t) ** 2 * t * p1[m] + 3 * (1 - t) * t * t * p2[m] + t ** 3 * p3[m]);
  const pt = (u, v) => [e[0] + c * u - q * v, e[1] + q * u + c * v];
  let k = '';
  for (const [N, g] of [[a, 1], [b0, -1]]) for (let i = 0; i < n; i++) {
    const z = N[i], y = N[i + 1] ?? { a1: pt(l * .3, wid * .6 * g), a2: pt(l * .9, wid * .5 * g), T: pt(l, 0) }, A = [], B = [];
    let m = 0;
    for (let j = 0; j <= 11; j++) {
      const p = bz(z.B, z.b2, z.b1, z.T, j / 16), w = bz(z.B, y.a1, y.a2, y.T, j / 16);
      A.push(p); B.push(w);
      if (Math.hypot(p[0] - w[0], p[1] - w[1]) < sw + 2.6) m = j;
    }
    A.length = Math.min(A.length, m + 2); B.length = A.length; B.reverse();
    k += poly([...A, ...B]);
  }
  return shape(d + 'Z') + `<path d="${k}" fill="#000" stroke="none"/>` + ink(pts, stem, { start: .9, end: .4, peak: .15 });
}

// ---------- Laços ----------
/** Fita ao longo de uma curva, com ponta em V. */
function ribbon(pts, w0, w1 = w0, { notch = .7, fold = true } = {}) {
  const s = sample(pts, 12), n = s.length - 1, a = [], b = [];
  s.forEach(([x, y, t], i) => { const h = lerp(w0, w1, i / n) / 2; a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]); });
  const e = s[n], v = [e[0] - Math.cos(e[2]) * w1 * notch, e[1] - Math.sin(e[2]) * w1 * notch];
  return shape(poly([...a, v, ...b]));
}
/** Laço com nó em 0,0 e cerca de 440 de largura. */
function bow({ tails = true, tl = 1, stripe = false } = {}) {
  let o = '';
  if (tails) {
    o += ribbon([[-6, 6], [-48, 70 * tl], [-52, 150 * tl], [-108, 235 * tl]], 34, 66);
    o += ribbon([[6, 6], [44, 74 * tl], [66, 160 * tl], [116, 262 * tl]], 34, 66);
  }
  for (const k of [-1, 1]) {
    const m = (l) => l.map(([x, y]) => [x * k, y * (k < 0 ? 1 : .96)]);
    const out = m([[14, -16], [70, -72], [140, -108], [200, -92], [222, -36], [214, 30], [176, 72], [110, 56], [52, 30], [14, 16]]);
    o += shape(spline(out, true));
    // interior da argola
    o += shape(spline(m([[40, -20], [100, -62], [156, -80], [196, -62], [200, -30], [166, -16], [104, -14]]), true));
    if (stripe) o += curve(m([[60, 22], [120, 30], [184, 38], [216, 6]]));
    o += curve(m([[24, 4], [58, 8], [96, 24]])) + curve(m([[22, -10], [34, -20], [50, -28]]));
  }
  o += blob([[-26, -26], [0, -30], [26, -26], [32, 0], [27, 27], [0, 31], [-27, 27], [-32, 0]]);
  return o + curve([[-12, -20], [-8, 0], [-13, 20]]) + curve([[11, -19], [14, 0], [10, 19]]);
}

// ---------- Bolas: superfície de revolução projetada ----------
/** Perfil [[raio, y]...] -> ponto (v 0..1 de cima para baixo, phi -90..90 graus). */
function rev(profile, tilt = .22) {
  const s = sample(profile, 24), L = s.length - 1;
  const P = (v, ph) => { const [R, y] = s[Math.max(0, Math.min(L, Math.round(v * L)))]; return [R * Math.sin(ph * RAD), y + R * tilt * Math.cos(ph * RAD)]; };
  const side = profile.map(([R, y]) => [R, y]);
  P.d = spline([...side, ...side.slice(1, -1).reverse().map(([R, y]) => [-R, y])], true);
  P.lat = (v) => spline(Array.from({ length: 13 }, (_, i) => P(v, -90 + i * 15)));
  P.lon = (ph, a = 0, b = 1) => spline(Array.from({ length: 13 }, (_, i) => P(lerp(a, b, i / 12), ph)));
  P.dot = (v, ph, dv, dp, o) => shape(spline(Array.from({ length: 10 }, (_, i) => P(v + dv * Math.sin(i / 10 * TAU), ph + dp * Math.cos(i / 10 * TAU))), true), o);
  P.zig = (v0, v1, n, trim) => poly(Array.from({ length: 2 * n + 1 }, (_, i) => P(i % 2 ? v1 : v0, -90 + i * 90 / n)).slice(trim ? 1 : 0, trim ? -1 : undefined), false);
  P.belt = (v0, v1) => { const a = [], b = []; for (let i = -9; i <= 9; i++) { const e = Math.abs(i) === 9 ? Math.sign(i) * 40 : 0; const p = P(v0, i * 10), q = P(v1, i * 10); a.push([p[0] + e, p[1]]); b.unshift([q[0] + e, q[1]]); } return poly([...a, ...b]); };
  P.wave = (v0, v1, n) => spline(Array.from({ length: 4 * n + 1 }, (_, i) => P(lerp(v0, v1, .5 - .5 * Math.cos(i / 2 * Math.PI)), -90 + i * 45 / n)));
  P.scal = (v0, dv, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = -90 + i * 180 / n, b = a + 180 / n; d += spline([0, .25, .5, .75, 1].map((t) => P(v0 + dv * Math.sin(Math.PI * t), lerp(a, b, t)))); } return d; };
  return P;
}
const ball = (r) => Array.from({ length: 13 }, (_, i) => [r * Math.sin(i / 12 * Math.PI), -r * Math.cos(i / 12 * Math.PI)]);
/** Tampa e argola; y = topo da bola. */
const cap = (y, w) => circle(0, y - w * .82, w * .3) + shape(`M${f(-w * .5)} ${f(y - w * .55)}Q0 ${f(y - w * .8)} ${f(w * .5)} ${f(y - w * .55)}L${f(w * .56)} ${f(y + w * .1)}Q0 ${f(y + w * .34)} ${f(-w * .56)} ${f(y + w * .1)}Z`);

const star = (x, y, R, k = .45, n = 5, rot = -90) => poly(Array.from({ length: 2 * n }, (_, i) => { const a = (rot + i * 180 / n) * RAD, q = i % 2 ? R * k : R; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }));

// ---------- Motivos de coroa ----------
/** Bráctea de poinsétia, base em 0,0, a apontar para +x. */
function bract(len, w, bend = 0, veins = 2) {
  const up = [[len * .16, -w * .22], [len * .34, -w * .46], [len * .52, -w * .5], [len * .7, -w * .36], [len * .86, -w * .13]];
  const b = (x) => bend * (x / len) ** 2, P = ([x, y]) => [x, y + b(x)];
  const d = spline([[0, 0], ...up, [len, 0]].map(P)) + spline([[len, 0], ...up.map(([x, y]) => [x, -y * .94]).reverse(), [0, 0]].map(P)).replace(/^M[^C]*/, '') + 'Z';
  let v = line(`M${f(len * .2)} ${f(b(len * .2))}Q${f(len * .55)} ${f(b(len * .5))} ${f(len * .86)} ${f(b(len * .86))}`);
  for (let i = 0; i < veins; i++) { const x = len * (.36 + i * .2); for (const k of [-1, 1]) v += line(`M${f(x)} ${f(b(x))}L${f(x + len * .12)} ${f(b(x) + k * w * .24)}`); }
  return shape(d) + v;
}
function poinsettia(R, { seed = 1, n = [6, 5], veins = 2, core = 4, w = .56 } = {}) {
  const r = rng(seed); let o = '';
  const g = (a, s) => `<g transform="rotate(${f(a)})">${s}</g>`;
  n.forEach((m, k) => {
    const L = R * [1, .68, .42][k], order = [...Array(m).keys()].sort((a, b) => a % 2 - b % 2);
    for (const i of order) o += g(i * 360 / m + k * 180 / m + r.range(-6, 6), bract(L * r.range(.93, 1.05), L * w * (k ? 1.12 : 1), r.range(-.07, .07) * L, k ? Math.min(1, veins) : veins));
  });
  const c = R * .075;
  for (let i = 0; i < core; i++) { const a = i / core * TAU + .3; o += circle(Math.cos(a) * c * 1.5, Math.sin(a) * c * 1.5, c); }
  return o + circle(0, 0, c);
}
/** Folha de azevinho com bicos. */
function holly(len, w, bend = 0) {
  const T = [.0, .2, .43, .67, 1], b = (x) => bend * (x / len) ** 2, pk = [[.16, .42], [.38, .6], [.62, .5], [.82, .3]];
  const P = (x, y) => `${f(x * len)} ${f(y * w + b(x * len))}`;
  let d = `M${P(0, 0)}`;
  const side = (k) => pk.map(([x, y], i) => [x, y * k, i]);
  let prev = [0, 0]; const go = (x, y) => { const mx = (prev[0] + x) / 2, my = (prev[1] + y) / 2; d += `Q${P(mx, my * .55)} ${P(x, y)}`; prev = [x, y]; };
  for (const [x, y] of side(-1)) go(x, y); go(1, 0);
  for (const [x, y] of side(1).reverse()) go(x, y); go(0, 0);
  let v = line(`M${P(.04, 0)}Q${P(.5, 0)} ${P(.86, 0)}`);
  for (const [x, y] of [[.36, .32], [.58, .26]]) v += line(`M${P(x - .12, 0)}L${P(x, -y)}M${P(x - .12, 0)}L${P(x, y)}`);
  return shape(d + 'Z') + v;
}
const berry = (x, y, r) => circle(x, y, r) + line(`M${f(x - r * .5)} ${f(y - r * .05)}Q${f(x - r * .42)} ${f(y - r * .48)} ${f(x)} ${f(y - r * .52)}`);
/** Pinha vista de lado, em malha de escamas; base (pedúnculo) em 0,0 e ponta em +y. */
function cone(len, wid, rows = 6, across = 3) {
  const w0 = wid / across, h = len / (rows + .35); let o = '';
  const prof = (t) => wid / 2 * Math.pow(Math.sin(Math.PI * (.24 + .66 * t)), .8);
  const sc = (x, y, w, l, k) => shape(`M${f(x - w * .5)} ${f(y)}C${f(x - w * .6 + k * .4)} ${f(y + l * .5)} ${f(x - w * .34 + k)} ${f(y + l * .82)} ${f(x + k)} ${f(y + l)}C${f(x + w * .34 + k)} ${f(y + l * .82)} ${f(x + w * .6 + k * .4)} ${f(y + l * .5)} ${f(x + w * .5)} ${f(y)}Q${f(x)} ${f(y - l * .4)} ${f(x - w * .5)} ${f(y)}Z`)
    + `<path d="M${f(x + k * .85 - w * .13)} ${f(y + l * .76)}L${f(x + k * .85)} ${f(y + l * .68)}L${f(x + k * .85 + w * .13)} ${f(y + l * .76)}L${f(x + k * .85)} ${f(y + l * .84)}Z" fill="#000" stroke="none"/>`;
  for (let i = rows - 1; i >= 0; i--) {
    const t = i / (rows - 1), W = prof(t), odd = i % 2, xs = [];
    if (i === rows - 1) xs.push(0); else for (let j = -3; j <= 3; j++) { const x = (j + (odd === (rows - 1) % 2 ? 0 : .5)) * w0 * lerp(1, .84, t); if (Math.abs(x) < W - w0 * .22) xs.push(x); }
    xs.sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const x of xs) { const u = x / (wid / 2); o += sc(x, h * i - Math.abs(u) * h * .25, w0 * 1.08 * lerp(1, .9, t), h * 1.75, u * h * .35); }
  }
  return o + shape(`M${f(-wid * .11)} ${f(h * -.1)}L${f(-wid * .07)} ${f(-h * .85)}Q0 ${f(-h * 1.05)} ${f(wid * .07)} ${f(-h * .85)}L${f(wid * .11)} ${f(-h * .1)}Q0 ${f(h * .15)} ${f(-wid * .11)} ${f(-h * .1)}Z`);
}
function orange(R, n = 8) {
  let o = circle(0, 0, R) + circle(0, 0, R * .87);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, da = TAU / n / 2, g = R * .055, r1 = R * .76, c = Math.cos(a), s = Math.sin(a);
    const P = (u, v) => `${f(c * u - s * v)} ${f(s * u + c * v)}`, t = Math.tan(da), v1 = r1 * .84 * t - g / Math.cos(da);
    o += shape(`M${P(R * .17, 0)}L${P(r1 * .82, -v1)}Q${P(r1 * 1.0, -v1 * .96)} ${P(r1 * 1.02, 0)}Q${P(r1 * 1.0, v1 * .96)} ${P(r1 * .82, v1)}Z`);
  }
  return o;
}
/** Molho de paus de canela atado, centro em 0,0, ao comprido em x. */
function cinnamon(L, w) {
  const st = (x, y, l) => shape(`M${f(x - l / 2)} ${f(y - w / 2)}L${f(x + l / 2)} ${f(y - w / 2)}L${f(x + l / 2)} ${f(y + w / 2)}L${f(x - l / 2)} ${f(y + w / 2)}Q${f(x - l / 2 - w * .3)} ${f(y)} ${f(x - l / 2)} ${f(y - w / 2)}Z`) + line(`M${f(x - l * .38)} ${f(y - w * .08)}L${f(x - l * .16)} ${f(y - w * .08)}M${f(x + l * .16)} ${f(y + w * .1)}L${f(x + l * .36)} ${f(y + w * .1)}`)
    + ellipse(x + l / 2, y, w * .32, w / 2) + line(`M${f(x + l / 2 - w * .1)} ${f(y + w * .1)}C${f(x + l / 2 + w * .14)} ${f(y + w * .2)} ${f(x + l / 2 + w * .16)} ${f(y - w * .2)} ${f(x + l / 2 - w * .06)} ${f(y - w * .22)}`);
  return st(-L * .02, -w * .98, L * .94) + st(L * .04, w * .98, L * .9) + st(0, 0, L) + shape(`M${f(-w * .42)} ${f(-w * 1.56)}Q0 ${f(-w * 1.75)} ${f(w * .42)} ${f(-w * 1.56)}Q${f(w * .62)} 0 ${f(w * .42)} ${f(w * 1.56)}Q0 ${f(w * 1.75)} ${f(-w * .42)} ${f(w * 1.56)}Q${f(-w * .22)} 0 ${f(-w * .42)} ${f(-w * 1.56)}Z`) + line(`M${f(w * .02)} ${f(-w * 1.6)}Q${f(w * .24)} 0 ${f(w * .02)} ${f(w * 1.6)}`);
}

// ---------- Página 1 ----------
function bolas() {
  let o = '';
  let q = 1;
  const B = (pts, len, n) => fir(pts, { len, n, wid: 30, stem: 9, sw: 5.5, seed: q++ });
  for (const [x, y, R, a] of [[70, 800, 44, -80], [190, 905, 58, -98], [812, 912, 56, -84], [938, 800, 42, -100]]) o += shape(star(x, y, R, .5, 5, a));
  // ramos de trás
  o += B([[500, 150], [503, 80], [500, 20]], 100, 3);
  o += line('M196 170L196 330M806 170L806 262M500 150L500 520');
  o += B([[410, 125], [310, 112], [190, 118], [84, 146]], 108, 7) + B([[590, 125], [690, 112], [810, 118], [916, 146]], 108, 7);
  o += B([[470, 190], [385, 250], [330, 312], [290, 385]], 86, 5) + B([[530, 190], [612, 250], [668, 312], [706, 385]], 86, 5);
  // bola esquerda
  let P = rev(ball(166));
  o += put(cap(-164, 58) + inside(P.d, line(P.lat(.2)) + line(P.lat(.33)) + line(P.zig(.33, .6, 4, true)) + line(P.lat(.6)) + line(P.lat(.72)) + [-22.5, 22.5].map((a) => P.dot(.415, a, .033, 7)).join('')), 196, 545, 0, 1, 5.5);
  // bola direita (pendente)
  P = rev([[0, -190], [44, -178], [98, -132], [140, -58], [150, 14], [116, 82], [54, 132], [27, 172], [0, 222]], .2);
  o += put(cap(-184, 58) + inside(P.d, [-52, -18, 18, 52].map((a) => line(P.lon(a, .07, .42)) + (Math.abs(a) < 30 ? line(P.lon(a, .6, .8)) : '')).join('') + shape(P.belt(.42, .6)) + [-50, 0, 50].map((a) => P.dot(.51, a, .05, 15)).join('') + line(P.lat(.8)) + line(P.lat(.07))), 806, 484, 0, 1.08, 5.5);
  // bola central
  let c = '';
  const pet = (a, R, w) => shape(needleD(0, 0, a * RAD, R, w)) + line(`M${f(Math.cos(a * RAD) * R * .55)} ${f(Math.sin(a * RAD) * R * .55)}L${f(Math.cos(a * RAD) * R * .8)} ${f(Math.sin(a * RAD) * R * .8)}`);
  for (const k of [22.5, 67.5]) for (let i = 0; i < 4; i++) c += pet(k + i * 90, 188, 92);
  for (const k of [45, 0]) for (let i = 0; i < 4; i++) c += pet(k + i * 90, 140, 78);
  c += circle(0, 0, 30);
  o += put(cap(-212, 68) + circle(0, 0, 214) + c, 500, 755, 0, 1, 5.5);
  o += put(bow(), 500, 165, 0, .94, 6);
  return page(o, 5.5);
}

// ---------- Página 2 ----------
function coroa() {
  const C = [500, 478], R = 300, sw = 4.2;
  const at = (deg, rr = R) => [C[0] + Math.cos(deg * RAD) * rr, C[1] + Math.sin(deg * RAD) * rr];
  let o = '';
  // porta de tábuas
  o += line('M96 0V1000M298 0V1000M500 0V1000M702 0V1000M904 0V1000');
  for (const [x, y, l] of [[38, 60, 260], [62, 110, 150], [44, 640, 300], [70, 700, 160], [160, 20, 100], [232, 880, 120], [396, 410, 210], [424, 460, 110], [588, 440, 200], [614, 480, 120], [780, 10, 70], [772, 905, 95], [950, 90, 220], [930, 140, 120], [956, 620, 320], [930, 780, 140], [350, 900, 90], [640, 10, 50]]) o += curve([[x, y], [x + 3, y + l * .35], [x - 3, y + l * .7], [x, y + l]], 2.8);
  // abeto em três camadas, no sentido dos ponteiros
  const q = rng(12);
  const lay = (n, off, r0, r1, dir, len, seed) => { for (let i = 0; i < n; i++) { const a = 95 + off + i * 360 / n; o += fir([at(a, r0), at(a + dir * .5, lerp(r0, r1, .42)), at(a + dir, r1)], { n: 5, len: len * q.range(.94, 1.06), wid: 27, stem: 6.5, sw, seed: seed + i }); } };
  lay(10, 0, R - 5, R + 90, 40, 84, 100);
  lay(7, 8, R + 5, R - 80, 50, 70, 200);
  lay(3, 40, R - 4, R + 20, 46, 78, 300);
  const add = (s, deg, rr, rot, k = 1) => { const [x, y] = at(deg, rr); o += put(s, x, y, rot, k, sw); };
  add(cinnamon(215, 38), 249, R + 4, -52);
  add(orange(78, 7), 181, R + 6, 8);
  add(orange(62, 7), 318, R + 44, 30); add(orange(78, 7), 300, R, 14);
  for (const [d, rr, rot, l] of [[147, R + 14, 158, 150], [136, R - 4, 96, 150], [36, R + 10, 20, 150], [46, R - 6, 84, 150], [152, R - 26, -128, 120], [28, R - 26, -60, 120]]) add(holly(l, l * .62, 8), d, rr, rot);
  add(cone(160, 126), 275, R + 62, 8);
  add(cone(154, 122), 9, R + 40, 24);
  add(poinsettia(150, { seed: 4, n: [6, 5], veins: 1 }), 213, R + 4, 10); add(poinsettia(140, { seed: 8, n: [6, 5], veins: 1 }), 341, R - 2, 0);
  for (const [d, rr, r] of [[147, R + 16, 21], [140, R + 2, 19], [148, R - 24, 18], [36, R + 14, 21], [43, R + 2, 19], [35, R - 26, 18]]) { const [x, y] = at(d, rr); o += berry(x, y, r); }
  o += put(bow({ tl: .84 }), 500, 776, 0, .9, 4.4);
  return page(o, sw);
}

// ---------- Enfeites pequenos (gancho em 0,0) ----------
const xy = (l, k = 1) => l.map(([x, y]) => [x * k, y]);
/** Bola pequena com um de vários padrões. */
function orn(type, r) {
  const P = rev(ball(r), .24), c = cap(-r * .98, r * .5); let b = '';
  if (type === 0) b = line(P.lat(.36) + P.lat(.62)) + [-50, 0, 50].map((a) => P.dot(.49, a, .055, 12)).join('');
  if (type === 1) b = line(P.zig(.34, .6, 4, true) + P.lat(.34) + P.lat(.6));
  if (type === 2) b = [-50, -17, 17, 50].map((a) => line(P.lon(a, .05, .95))).join('');
  if (type === 3) b = shape(star(0, r * .06, r * .72, .5));
  if (type === 4) b = line(P.scal(.42, .12, 4) + P.lat(.3)) + line(P.lat(.72));
  if (type === 5) b = [0, 1, 2, 3, 4, 5].map((i) => shape(needleD(0, 0, i * 60 * RAD + .5, r * .74, r * .46))).join('') + circle(0, 0, r * .2);
  return `<g transform="translate(0 ${f(r * 1.42)})">${c}${inside(P.d, b)}</g>`;
}
const drop = (r) => { const P = rev([[0, -r], [r * .34, -r * .9], [r * .78, -r * .3], [r * .8, r * .2], [r * .4, r * .9], [r * .16, r * 1.4], [0, r * 1.9]], .2); return `<g transform="translate(0 ${f(r * 1.4)})">${cap(-r * .94, r * .46)}${inside(P.d, line(P.lat(.36) + P.lat(.56)) + [-26, 26].map((a) => line(P.lon(a, .56, .9))).join('') + line(P.lon(-28, .06, .36) + P.lon(28, .06, .36)))}</g>`; };
const bell = (r) => circle(0, r * .1, r * .16) + circle(0, r * 1.72, r * .24) + shape(`M0 ${f(r * .2)}C${f(r * .75)} ${f(r * .22)} ${f(r * .5)} ${f(r * 1.2)} ${f(r * .95)} ${f(r * 1.5)}Q0 ${f(r * 1.85)} ${f(-r * .95)} ${f(r * 1.5)}C${f(-r * .5)} ${f(r * 1.2)} ${f(-r * .75)} ${f(r * .22)} 0 ${f(r * .2)}Z`) + line(`M${f(-r * .68)} ${f(r * 1.12)}Q0 ${f(r * 1.36)} ${f(r * .68)} ${f(r * 1.12)}`);
const heart = (r, dot = true) => { const q = (k) => `M0 ${f(r * (.52 - .0) + (1 - k) * r * .35)}C${f(r * .4 * k)} ${f(r * -.05 + (1 - k) * r)} ${f(r * 1.15 * k)} ${f(r * .2 + (1 - k) * r)} ${f(r * k)} ${f(r * .9)}C${f(r * .85 * k)} ${f(r * 1.4)} ${f(r * .3 * k)} ${f(r * 1.6)} 0 ${f(r * 1.95 - (1 - k) * r * .5)}C${f(-r * .3 * k)} ${f(r * 1.6)} ${f(-r * .85 * k)} ${f(r * 1.4)} ${f(-r * k)} ${f(r * .9)}C${f(-r * 1.15 * k)} ${f(r * .2 + (1 - k) * r)} ${f(-r * .4 * k)} ${f(r * -.05 + (1 - k) * r)} 0 ${f(r * .52 + (1 - k) * r * .35)}Z`; return line(`M0 0L0 ${f(r * .5)}`) + shape(q(1)) + (dot ? circle(0, r * 1.08, r * .34) : ''); };
/** Homem de gengibre. */
const ginger = (h) => { const u = h / 100; const half = [[0, 6], [13, 10], [17, 24], [10, 38], [30, 36], [40, 44], [34, 55], [16, 55], [17, 70], [27, 88], [20, 100], [8, 98], [0, 78]]; const m = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x * u, y * u]);
  return line(`M0 0L0 ${f(8 * u)}`) + blob(m) + circle(-5.5 * u, 21 * u, 1.8 * u, { fill: '#000' }) + circle(5.5 * u, 21 * u, 1.8 * u, { fill: '#000' }) + line(`M${f(-6 * u)} ${f(28 * u)}Q0 ${f(33 * u)} ${f(6 * u)} ${f(28 * u)}`) + circle(0, 50 * u, 4 * u) + circle(0, 65 * u, 4 * u); };
/** Bengala doce, pendurada pela curva. */
const cane = (h) => { const w = h * .17, pts = [[h * .3, h * .24], [h * .27, h * .06], [h * .12, 0], [-h * .02, h * .08], [-h * .04, h * .3], [-h * .02, h * .62], [0, h * .95]]; const s = sample(pts, 8), n = s.length - 1, A = [], B = []; let t = '';
  s.forEach(([x, y, a], i) => { A.push([x - Math.sin(a) * w / 2, y + Math.cos(a) * w / 2]); B.unshift([x + Math.sin(a) * w / 2, y - Math.cos(a) * w / 2]); if (i % 6 === 4 && i < n - 1) { const e = s[Math.min(n, i + 2)]; t += line(`M${f(x - Math.sin(a) * w / 2)} ${f(y + Math.cos(a) * w / 2)}L${f(e[0] + Math.sin(e[2]) * w / 2)} ${f(e[1] - Math.cos(e[2]) * w / 2)}`); } });
  return shape(poly([...A, ...B])) + t; };
/** Vela de mola: base em 0,0. */
const candle = (h, w = h * .3) => shape(`M${f(-w * 1.05)} ${f(-w * .3)}C${f(-w * .9)} ${f(w * .55)} ${f(w * .9)} ${f(w * .55)} ${f(w * 1.05)} ${f(-w * .3)}Z`) + shape(`M${f(-w / 2)} ${f(-w * .3)}L${f(-w / 2)} ${f(-h)}Q0 ${f(-h - w * .3)} ${f(w / 2)} ${f(-h)}L${f(w / 2)} ${f(-w * .3)}Z`) + line(`M0 ${f(-h - w * .1)}L0 ${f(-h - w * .5)}`) + shape(`M0 ${f(-h - w * 2.5)}C${f(w * .15)} ${f(-h - w * 1.8)} ${f(w * .72)} ${f(-h - w * 1.5)} ${f(w * .5)} ${f(-h - w * .8)}Q0 ${f(-h - w * .15)} ${f(-w * .5)} ${f(-h - w * .8)}C${f(-w * .7)} ${f(-h - w * 1.5)} ${f(-w * .1)} ${f(-h - w * 1.8)} 0 ${f(-h - w * 2.5)}Z`);
/** Pisco pousado, virado para a direita; patas em 0,0. */
const robin = (h) => { const u = h / 60; const m = (l) => l.map(([x, y]) => [x * u, y * u]);
  return blob(m([[-14, -14], [-34, 2], [-40, -4], [-24, -24]])) + blob(m([[-22, -16], [-18, -36], [-4, -50], [8, -58], [20, -52], [22, -38], [20, -20], [8, -4], [-10, -4]])) + shape(poly(m([[21, -50], [31, -45], [21, -42]]))) + curve(m([[21, -42], [8, -40], [2, -28], [6, -12], [12, -7]])) + blob(m([[-6, -36], [4, -26], [-2, -14], [-24, -10], [-16, -26]])) + circle(13 * u, -48 * u, 1.9 * u, { fill: '#000' }) + line(`M${f(2 * u)} ${f(-3 * u)}L${f(2 * u)} ${f(2 * u)}M${f(8 * u)} ${f(-3 * u)}L${f(8 * u)} ${f(2 * u)}`); };
/** Embrulho em perspetiva: canto inferior esquerdo da frente em 0,0. */
function gift(w, h, d, pat = 0, o = {}) {
  const k = d * .5, F = `M0 0L${w} 0L${w} ${-h}L0 ${-h}Z`; let p = '';
  if (pat === 1) for (let i = 1; i < w / 24; i++) p += line(`M${i * 24} 0L${i * 24} ${-h}`);
  if (pat === 2) for (let y = 0; y < h / 26; y++) for (let x = 0; x < w / 28; x++) p += circle(14 + x * 28 + (y % 2) * 14, -13 - y * 26, 6.5);
  if (pat === 3) for (let i = -8; i < 14; i++) p += line(`M${i * 26} 0L${i * 26 + h} ${-h}`);
  if (pat === 4) for (let y = 0; y < h / 34; y++) for (let x = 0; x < w / 36; x++) p += shape(star(18 + x * 36, -17 - y * 34, 12, .48));
  if (pat === 5) for (let i = 1; i < h / 20; i++) p += line(`M0 ${-i * 20}` + Array.from({ length: Math.ceil(w / 20) }, (_, j) => `L${j * 20 + 10} ${-i * 20 - (j % 2 ? 0 : 9)}`).join(''));
  const rw = o.rw ?? w * .15, x0 = w * (o.at ?? .5) - rw / 2;
  let s = inside(F, p) + shape(`M0 ${-h}L${w} ${-h}L${f(w - k * .3)} ${f(-h - k)}L${f(k * .7)} ${f(-h - k)}Z`);
  s += shape(`M${f(x0)} 0L${f(x0)} ${-h}L${f(x0 + rw)} ${-h}L${f(x0 + rw)} 0Z`) + shape(`M${f(x0)} ${-h}L${f(x0 + rw)} ${-h}L${f(x0 + rw * .9)} ${f(-h - k)}L${f(x0 + rw * .15)} ${f(-h - k)}Z`);
  return s + `<g transform="translate(${f(x0 + rw / 2)} ${f(-h - k * .55)}) scale(${o.b ?? .3})" stroke-width="${f((o.sw ?? 3) / (o.b ?? .3))}">${bow({ tails: false })}<g></g></g>`;
}
/** Gato enroscado a dormir, cerca de 270 x 140, assente em y = 78. */
function cat() {
  let o = '';
  const body = [[-92, 52], [-98, 10], [-66, -36], [-8, -62], [56, -66], [108, -40], [134, 6], [130, 50], [96, 74], [10, 78], [-60, 76]];
  const st = (l) => shape(spline(l, true));
  o += inside(spline(body, true),
    st([[-34, -70], [-22, -66], [-18, -40], [-22, -18], [-30, -40]]) + st([[4, -76], [18, -76], [20, -44], [12, -16], [4, -42]]) + st([[44, -78], [58, -76], [58, -50], [48, -24], [42, -50]]) + st([[84, -70], [96, -62], [88, -42], [74, -26], [76, -48]]) + st([[122, -40], [130, -28], [112, -14], [96, -6], [108, -24]]));
  // coxa
  o += curve([[40, 62], [28, 28], [44, -2], [80, -10], [108, 8]]);
  // cauda à volta
  const T = sample([[123, 14], [127, 58], [84, 82], [24, 82], [-20, 74], [-46, 62]], 10), n = T.length - 1, A = [], B = [];
  T.forEach(([x, y, a], i) => { const h = 12.5 * Math.min(1, .75 + i / n) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (i / n - .9) / .1), 2))) ; A.push([x - Math.sin(a) * h, y + Math.cos(a) * h]); B.unshift([x + Math.sin(a) * h, y - Math.cos(a) * h]); });
  o += shape(poly([...A, ...B], false));
  for (const i of [9, 17, 25, 33, 41]) { const [x, y, a] = T[i]; const h = 12; o += line(`M${f(x - Math.sin(a) * h)} ${f(y + Math.cos(a) * h)}Q${f(x + Math.cos(a) * 6)} ${f(y + Math.sin(a) * 6)} ${f(x + Math.sin(a) * h)} ${f(y - Math.cos(a) * h)}`); }
  // pata e cabeça
  o += blob([[-128, 62], [-112, 52], [-84, 54], [-70, 66], [-84, 78], [-116, 78]]) + line('M-116 77L-114 69M-105 78L-104 69');
  let h = shape('M-40 -16C-44 -34 -42 -48 -38 -54C-26 -48 -16 -40 -10 -32Z') + shape('M40 -16C44 -34 42 -48 38 -54C26 -48 16 -40 10 -32Z') + line('M-33 -26L-34 -41L-22 -33M33 -26L34 -41L22 -33');
  h += blob([[0, -34], [24, -32], [42, -16], [48, 6], [38, 24], [18, 33], [0, 35], [-18, 33], [-38, 24], [-48, 6], [-42, -16], [-24, -32]]);
  h += shape('M-5 -34L5 -34L2 -14L-2 -14Z') + shape('M-20 -33L-10 -34L-9 -18Z') + shape('M20 -33L10 -34L9 -18Z');
  h += line('M-32 1Q-22 12 -11 3M32 1Q22 12 11 3') + '<path d="M-5 11Q0 9 5 11L0 17Z" fill="#000"/>' + line('M0 17Q-1 24 -10 23M0 17Q1 24 10 23') + line('M-30 16L-58 12M-30 21L-56 25M30 16L58 12M30 21L56 25', 1.8);
  return o + put(h, -88, 24, -9, 1, 3);
}
const flake = (x, y, r) => { let o = ''; for (let i = 0; i < 6; i++) o += shape(needleD(x, y, i * 60 * RAD - Math.PI / 2, r, r * .42)); return o + circle(x, y, r * .2); };
/** Pinheirinho nevado simples; base em 0,0. */
const pine = (h, w, n = 3) => { let o = shape(`M${f(-w * .08)} ${f(-h * .14)}L${f(w * .08)} ${f(-h * .14)}L${f(w * .08)} 0L${f(-w * .08)} 0Z`); for (let i = 0; i < n; i++) { const y = -h * (.1 + i * .82 / n * .92), t = -h * Math.min(1, .1 + (i + 1.55) * .9 / n * .82 + (i === n - 1 ? .2 : 0)), W = w / 2 * (1 - i / n * .62); o += shape(`M0 ${f(t)}Q${f(W * .28)} ${f(lerp(t, y, .62))} ${f(W)} ${f(y)}Q${f(W * .74)} ${f(y + h * .045)} ${f(W * .5)} ${f(y + h * .0)}Q${f(W * .25)} ${f(y + h * .06)} 0 ${f(y + h * .01)}Q${f(-W * .25)} ${f(y + h * .06)} ${f(-W * .5)} ${f(y)}Q${f(-W * .74)} ${f(y + h * .045)} ${f(-W)} ${f(y)}Q${f(-W * .28)} ${f(lerp(t, y, .62))} 0 ${f(t)}Z`); } return o; };

// ---------- Página 3 ----------
function arvore() {
  const sw = 3; let o = '';
  const rect = (x, y, w, h, s) => shape(`M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`, s);
  // parede, lambrim, chão
  for (let x = 62; x < 980; x += 80) o += line(`M${x} 0V640`);
  o += rect(-10, 640, 1020, 16) + rect(-10, 656, 1020, 118);
  for (let x = 40; x < 980; x += 118) o += rect(x, 674, 94, 82);
  o += rect(-10, 774, 1020, 22) + rect(-10, 796, 1020, 220);
  for (const [a, b] of [[60, -150], [170, 40], [290, 230], [410, 390], [590, 610], [710, 770], [830, 960], [940, 1150]]) o += line(`M${a} 796L${b} 1000`);
  // janela com vista
  const W = [62, 118, 210, 372], vista = `M${W[0]} ${W[1]}h${W[2]}v${W[3]}h${-W[2]}Z`;
  o += rect(W[0] - 18, W[1] - 18, W[2] + 36, W[3] + 30);
  o += inside(vista, circle(206, 190, 34) + [[112, 262, 14], [142, 160, 13], [140, 206, 11], [240, 262, 13]].map(([x, y, r]) => shape(star(x, y, r, .45))).join('')
    + blob([[20, 380], [90, 336], [170, 350], [240, 320], [320, 340], [320, 520], [20, 520]]) + put(pine(92, 58), 100, 408, 0, 1, 2.6) + put(pine(120, 70), 238, 424, 0, 1, 2.6) + blob([[20, 420], [100, 396], [180, 418], [300, 400], [320, 520], [20, 520]]) + put(pine(70, 46), 168, 440, 0, 1, 2.6) + blob([[20, 462], [120, 452], [200, 440], [320, 462], [320, 540], [20, 540]]));
  o += rect(W[0] + W[2] / 2 - 6, W[1], 12, W[3]) + rect(W[0], W[1] + 118, W[2], 12) + rect(W[0], W[1] + 242, W[2], 12);
  o += rect(26, 500, 282, 18);
  // cortinas
  for (const k of [1, -1]) {
    const X = (x) => k > 0 ? x : 334 - x, m = (l) => l.map(([x, y]) => [X(x), y]);
    o += shape(spline(m([[22, 84], [120, 84], [112, 150], [84, 240], [44, 318], [30, 340]])) + spline(m([[30, 340], [62, 400], [70, 470], [78, 572]])).replace(/^M/, 'L') + spline(m([[78, 572], [64, 566], [50, 574], [36, 566], [14, 574]])).replace(/^M/, 'L') + 'Z');
    o += curve(m([[50, 90], [50, 180], [36, 330]])) + curve(m([[84, 90], [76, 190], [42, 322]])) + curve(m([[38, 352], [46, 440], [48, 554]]));
    o += blob(m([[18, 326], [40, 316], [54, 326], [52, 342], [30, 350], [18, 344]]));
  }
  o += rect(12, 70, 316, 14) + circle(332, 77, 13);
  // lareira
  o += rect(742, 520, 260, 276);
  for (let r = 0; r < 7; r++) { const y = 532 + r * 38; o += line(`M742 ${y}H1000`); for (let c = 0; c < 6; c++) o += line(`M${742 + c * 52 + (r % 2 ? 26 : 0)} ${y}V${y + 38}`); }
  o += shape('M822 800V680Q822 606 912 606Q1002 606 1002 680V800Z') + shape('M842 800V686Q842 628 912 628Q982 628 982 686V800Z');
  o += put(blob([[-40, 0], [-46, -30], [-30, -50], [-28, -74], [-10, -58], [-2, -104], [16, -70], [28, -84], [32, -50], [46, -32], [40, 0]]) + blob([[-20, 0], [-24, -22], [-8, -40], [2, -62], [12, -38], [24, -20], [20, 0]]), 912, 780, 0, 1, sw);
  o += rect(862, 772, 100, 18) + ellipse(962, 781, 6, 9);
  o += rect(722, 492, 290, 28) + rect(734, 520, 270, 12);
  // meias na lareira
  for (const [x, r] of [[806, 5], [878, -3]]) o += put(shape('M-17 0L17 0L17 46C17 58 6 64 -10 72C-28 80 -42 70 -36 56C-32 48 -17 48 -17 38Z') + line('M-36 56Q-26 58 -24 74M17 42Q8 46 4 62') + rect(-20, -6, 40, 20), x, 538, r, 1, sw);
  // sobre a lareira: castiçais, pisco e relógio
  o += put(robin(66), 770, 492, 0, 1, 2.8);
  o += put(candle(62, 18), 848, 488, 0, 1, sw) + put(candle(46, 18), 890, 488, 0, 1, sw) + put(candle(74, 18), 930, 488, 0, 1, sw);
  o += circle(846, 220, 74) + circle(846, 220, 58);
  for (let i = 0; i < 12; i++) { const a = i * 30 * RAD; o += i % 3 ? line(`M${f(846 + 45 * Math.cos(a))} ${f(220 + 45 * Math.sin(a))}L${f(846 + 51 * Math.cos(a))} ${f(220 + 51 * Math.sin(a))}`) : circle(846 + 46 * Math.cos(a), 220 + 46 * Math.sin(a), 5.5); }
  o += line('M846 220L832 186M846 220L858 178', 5) + circle(846, 220, 6);
  for (const k of [-1, 1]) o += put(holly(56, 38), 846 + k * 5, 148, k > 0 ? -18 : 198, 1, 2.8);
  o += berry(846, 144, 10) + berry(832, 134, 8.5) + berry(859, 133, 8.5);
  // tapete
  o += ellipse(500, 886, 446, 78) + ellipse(500, 884, 408, 60);
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; o += line(`M${f(500 + 408 * Math.cos(a))} ${f(884 + 60 * Math.sin(a))}L${f(500 + 446 * Math.cos(a + .02))} ${f(886 + 78 * Math.sin(a + .02))}`); }
  // vaso
  o += rect(482, 700, 40, 90) + shape('M424 776L580 776L562 868Q502 884 442 868Z') + shape('M414 762L590 762L586 786Q502 798 418 786Z');
  for (const x of [446, 474, 502, 530, 558]) o += line(`M${x} 792L${f(502 + (x - 502) * .84)} 872`);

  // ---- árvore ----
  const cx = 502, q = rng(77), J = 8;
  const dim = (j) => { const t = j / (J - 1); return { t, y: lerp(214, 712, Math.pow(t, .96)), W: lerp(46, 266, Math.pow(t, .84)) }; };
  const drawTier = (j) => {
    const { t, y, W } = dim(j), m = [3, 4, 5, 5, 6, 7, 7, 8][j];
    const us = [...Array(m).keys()].map((i) => (i / (m - 1)) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
    let out = '';
    for (const u0 of us) {
      const u = u0 + q.range(-.05, .05) * (Math.abs(u0) < .95), au = Math.abs(u), len = lerp(80, 128, t);
      const e = [cx + u * W, y + (1 - au * au) * 24 + q.range(-7, 7)], st = [cx + u * W * .34, e[1] - len * lerp(1, .56, au)];
      const p1 = [lerp(st[0], e[0], .5), lerp(st[1], e[1], .5) - au * 6], p2 = [lerp(st[0], e[0], .84), lerp(st[1], e[1], .92) + au * 4];
      out += frond([st, p1, p2, e], lerp(23, 36, t), 5, { seed: q.int(1, 9999), stem: 3.8 });
    }
    return out;
  };
  const hang = {
    7: [[-.94, () => orn(0, 30)], [-.55, () => bell(29)], [-.17, () => orn(5, 32)], [.2, () => ginger(88)], [.56, () => orn(1, 31)], [.95, () => heart(25)]],
    6: [[-.76, () => orn(2, 28)], [-.36, () => cane(74)], [.36, () => orn(4, 29)], [.78, () => drop(25)]],
    5: [[-.95, () => drop(23)], [-.1, () => orn(3, 28)], [.98, () => orn(0, 25)]],
    4: [[-.6, () => orn(4, 26)], [.2, () => bell(24)], [.68, () => orn(5, 27)]],
    3: [[-.9, () => heart(20)], [-.2, () => ginger(68)], [.86, () => orn(1, 24)]],
    2: [[.34, () => orn(2, 22)], [-.64, () => orn(3, 21)]],
    1: [[-.1, () => bell(18)], [.8, () => orn(4, 18)]], 0: [],
  };
  for (let j = J - 1; j >= 0; j--) {
    o += drawTier(j);
    const { y, W } = dim(j);
    if (j === 6 || j === 4 || j === 2) { // grinalda de contas
      const g = sample([[cx - W * .9, y - 26], [cx - W * .5, y - 2], [cx, y + 8], [cx + W * .5, y - 6], [cx + W * .9, y - 30]], 80), r = 9.2; let acc = 0;
      for (let i = 1; i < g.length; i++) { acc += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); if (acc > r * 2.04) { acc = 0; o += circle(g[i][0], g[i][1], r); } }
    }
    for (const [u, fn] of hang[j]) o += put(fn(), cx + u * W, y + (1 - u * u) * 24 - 6, 0, 1, 2.8);
  }
  for (const [x, y, h] of [[266, 676, 44], [747, 662, 44], [330, 522, 40], [688, 508, 40], [392, 352, 36], [622, 340, 36]]) o += put(candle(h, 13), x, y, 0, 1, 2.8);
  // estrela
  const S = [cx, 112]; let st = '';
  for (let i = 0; i < 10; i++) { const p = (k) => { const a = (-90 + k * 36) * RAD, r = k % 2 ? 26 : 62; return [S[0] + r * Math.cos(a), S[1] + r * Math.sin(a)]; }; st += shape(poly([S, p(i), p(i + 1)])); }
  o += st;
  // embrulhos e gato
  o += put(gift(120, 104, 40, 1, { b: .26 }), 212, 872, 0, 1, sw) + put(gift(92, 62, 34, 2, { b: .22 }), 344, 882, 0, 1, sw) + put(gift(146, 70, 44, 5, { b: .3 }), 128, 930, 0, 1, sw) + put(gift(84, 74, 30, 4, { b: .24 }), 292, 938, 0, 1, sw);
  o += put(gift(96, 118, 34, 3, { b: .25 }), 634, 866, 0, 1, sw) + put(gift(110, 60, 36, 2, { b: .26 }), 730, 868, 0, 1, sw);
  o += put(blob([[-150, 74], [-110, 62], [0, 56], [110, 62], [150, 76], [146, 98], [90, 108], [0, 110], [-90, 108], [-146, 98]]) + cat(), 640, 852, 0, 1, sw);
  const M = 'M24 24H976V976H24Z';
  return page(inside(M, o) + line(M, 5) + line('M10 10H990V990H10Z', 3), sw);
}

// ---------- Aldeia ----------
const box = (x, y, w, h) => shape(`M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`);
/** Neve pousada sobre uma linha: topo macio e orla inferior a escorrer. pts da esquerda para a direita. */
function snow(pts, th, { drip = 7, step = 22, seed = 1, ends = 5, k = .35 } = {}) {
  const r = rng(seed), len = pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const at = (d) => { let i = 0; while (i < seg.length - 1 && d > seg[i]) d -= seg[i++]; const t = d / seg[i]; return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]; };
  const a = pts[0], z = pts[pts.length - 1];
  const top = [[a[0] - ends * .4, a[1] - th * .55]]; const n = Math.max(4, Math.round(len / 30));
  for (let i = 1; i < n; i++) { const p = at(len * i / n); top.push([p[0], p[1] - th * r.range(.92, 1.1)]); }
  top.push([z[0] + ends * .4, z[1] - th * .55]);
  let d = spline(top, false, .9) + `Q${f(z[0] + ends)} ${f(z[1] + drip * .3)} ${f(z[0] - 1)} ${f(z[1] + drip * .6)}`;
  const m = Math.max(2, Math.round(len / step)); let prev = [z[0] - 1, z[1] + drip * .6];
  for (let i = m - 1; i >= 0; i--) { const p = i ? at(len * (i + r.range(-.18, .18)) / m) : [a[0] + 1, a[1] + drip * .3], q = [p[0], p[1] + drip * .15], c = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2 + drip * r.range(.9, 2)]; d += `Q${f(c[0])} ${f(c[1])} ${f(q[0])} ${f(q[1])}`; prev = q; }
  return shape(d + `Q${f(a[0] - ends)} ${f(a[1])} ${f(top[0][0])} ${f(top[0][1])}Z`);
}
function win(x, y, w, h, { arch = false, shut = false, sill = true, bars = 2 } = {}) {
  let o = '';
  if (shut) for (const k of [-1, 1]) { const sx = k < 0 ? x - w * .5 - 2 : x + w + 2; o += box(sx, y, w * .5, h) + line(`M${f(sx + 2.5)} ${f(y + h / 2)}h${f(w * .5 - 5)}`); }
  const F = (m) => arch ? `M${f(x - m)} ${f(y + h + m)}V${f(y + w / 2)}A${f(w / 2 + m)} ${f(w / 2 + m)} 0 0 1 ${f(x + w + m)} ${f(y + w / 2)}V${f(y + h + m)}Z` : `M${f(x - m)} ${f(y - m)}h${f(w + 2 * m)}v${f(h + 2 * m)}h${f(-w - 2 * m)}Z`;
  o += shape(F(0)) + line(`M${f(x + w / 2)} ${f(y)}v${f(h)}`);
  for (let i = 1; i < bars; i++) o += line(`M${f(x)} ${f(y + h * (arch ? .15 : 0) + h * (arch ? .85 : 1) * i / bars)}h${f(w)}`);
  if (sill) o += snow([[x - 5, y + h + 5], [x + w + 5, y + h + 5]], 8, { drip: 2, step: 12, ends: 3, seed: Math.round(x + y) });
  return o;
}
const wreath = (x, y, r) => { const n = 9; const p = []; for (let i = 0; i < 2 * n; i++) { const a = i / (2 * n) * TAU, q = i % 2 ? r : r * .82; p.push([x + q * Math.cos(a), y + q * Math.sin(a)]); } return blob(p) + circle(x, y, r * .42) + shape(`M${f(x)} ${f(y + r * .8)}l${f(-r * .55)} ${f(-r * .3)}v${f(r * .62)}ZM${f(x)} ${f(y + r * .8)}l${f(r * .55)} ${f(-r * .3)}v${f(r * .62)}Z`); };
const door = (x, y, w, h, wr = true) => shape(`M${f(x)} ${f(y)}V${f(y - h + w * .3)}Q${f(x + w / 2)} ${f(y - h - w * .12)} ${f(x + w)} ${f(y - h + w * .3)}V${f(y)}Z`) + (wr ? circle(x + w / 2, y - h * .62, w * .33) + circle(x + w / 2, y - h * .62, w * .12, { fill: '#000' }) : line(`M${f(x + w / 2)} ${f(y)}V${f(y - h + 3)}`)) + circle(x + w * .82, y - h * .36, 1.8, { fill: '#000' });
const chimney = (x, y, w, h) => box(x, y - h, w, h) + line(`M${f(x)} ${f(y - h * .4)}h${f(w)}`) + snow([[x - 3, y - h], [x + w + 3, y - h]], 11, { drip: 3, step: 12, ends: 3, seed: x | 0 });
const smoke = (x, y, k = 1, dir = 1) => blob([[0, 0], [-7, -16], [4, -34], [-2, -52], [14, -72], [38, -74], [48, -60], [38, -48], [26, -54], [30, -62], [20, -60], [14, -46], [20, -30], [10, -14]].map(([a, b]) => [x + a * k * dir, y + b * k]));
/** Casa de empena à frente. x = eixo, y = chão, w = largura, h = altura das paredes, g = altura da empena. */
function gable(x, y, w, h, g, o = {}) {
  const L = x - w / 2, Rr = x + w / 2, T = y - h, A = [x, T - g]; let s = '';
  if (o.chim) s += chimney(x + o.chim, T - g * .3, 20, g * .3 + 30);
  s += shape(poly([[L, y], [L, T], A, [Rr, T], [Rr, y]]));
  if (o.timber) {
    s += line(`M${f(L + 7)} ${f(y)}V${f(T)}M${f(Rr - 7)} ${f(y)}V${f(T)}`) + box(L, T - 4, w, 8);
    s += o.timber === 2 ? line(`M${f(L + 7)} ${f(y - h * .02)}L${f(L + w * .24)} ${f(T + 4)}M${f(Rr - 7)} ${f(y - h * .02)}L${f(Rr - w * .24)} ${f(T + 4)}`) : '';
    s += box(L, y - h * .5 - 3.5, w, 7);
    s += line(`M${f(x - w * .2)} ${f(T - 4)}L${f(x - w * .2)} ${f(T - g * .5)}M${f(x + w * .2)} ${f(T - 4)}L${f(x + w * .2)} ${f(T - g * .5)}`);
  }
  if (o.planks) for (let yy = y - 13; yy > T; yy -= 13) s += line(`M${f(L)} ${f(yy)}H${f(Rr)}`);
  if (o.bricks) { const r = rng(x | 0); for (let i = 0; i < 9; i++) { const bx = r.range(L + 6, Rr - 24), by = r.range(T + 8, y - 12); s += box(bx, by, 16, 8); } }
  s += o.body ?? '';
  const ov = 13, sl = g / (w / 2);
  s += snow([[L - ov, T + ov * sl], A, [Rr + ov, T + ov * sl]], o.th ?? 20, { drip: 9, step: 19, seed: Math.round(x), ends: 7 });
  return s;
}
/** Casa de beiral à frente, com telhas à vista e água-furtada. */
function eaves(x, y, w, h, g, o = {}) {
  const L = x - w / 2, Rr = x + w / 2, T = y - h, i = o.inset ?? 20; let s = '';
  if (o.chim) s += chimney(x + o.chim, T - g + 8, 22, 34);
  s += box(L, T, w, h) + (o.body ?? '');
  const D = `M${f(L - 11)} ${f(T + 5)}L${f(L + i)} ${f(T - g)}H${f(Rr - i)}L${f(Rr + 11)} ${f(T + 5)}Z`; let t = '';
  for (let r = 0; r < 3; r++) { const yy = T + 5 - 12 * (r + 1); let d = ''; for (let xx = L - 20 + (r % 2 ? 8 : 0); xx < Rr + 20; xx += 16) d += `M${f(xx)} ${f(yy)}v3q8 13 16 0v-3`; t += line(d); }
  s += inside(D, t);
  // manto de neve
  const r = rng(Math.round(x * 3)), n = Math.round(w / 24), edge = []; for (let q = 0; q <= n; q++) edge.push([lerp(Rr + 2, L - 2, q / n), T - g * .36 + (q % 2 ? 11 : -7) + r.range(-3, 3)]);
  s += shape(spline([[L - 2, edge[n][1]], [L + i * .55, T - g * .8], [L + i, T - g - 11], [x, T - g - 15], [Rr - i, T - g - 11], [Rr - i * .55, T - g * .8], [Rr + 2, edge[0][1]]], false, .7) + spline(edge).replace(/^M/, 'L') + 'Z');
  for (const dx of o.dorm ?? []) { const X = x + dx, Y = T - 8; s += shape(poly([[X - 15, Y], [X - 15, Y - 22], [X, Y - 38], [X + 15, Y - 22], [X + 15, Y]])) + win(X - 9, Y - 22, 18, 20, { sill: false, bars: 1 }) + snow([[X - 21, Y - 17], [X, Y - 38], [X + 21, Y - 17]], 11, { drip: 4, step: 14, ends: 4, seed: X | 0 }); }
  return s;
}
/** Casa alta de empena em degraus. */
function stepped(x, y, w, h, n, o = {}) {
  const L = x - w / 2, Rr = x + w / 2, T = y - h, sx = w / 2 / (n + .5), sy = o.sy ?? 20; let s = '';
  const p = [[L, y]]; for (let i = 0; i <= n; i++) p.push([L + i * sx, T - i * sy], [L + i * sx, T - (i + 1) * sy]);
  const q = [...p.slice(1)].reverse().map(([a, b]) => [2 * x - a, b]);
  s += shape(poly([...p, ...q, [Rr, y]])) + (o.body ?? '');
  for (let i = 0; i <= n; i++) { const yy = T - (i + 1) * sy, a = L + i * sx; if (i === n) s += snow([[a - 3, yy], [2 * x - a + 3, yy]], 12, { drip: 3, step: 12, ends: 3, seed: i }); else for (const k of [0, 1]) { const x0 = k ? 2 * x - a - sx : a; s += snow([[x0 - 3, yy], [x0 + sx + 1, yy]], 10, { drip: 2, step: 12, ends: 3, seed: i + k * 5 }); } }
  return s;
}
/** Membro de largura constante com pontas redondas. */
function limb(pts, w, w1 = w) {
  const s = sample(pts, 8), n = s.length - 1, A = [], B = [];
  s.forEach(([x, y, a], i) => { const h = lerp(w, w1, i / n) / 2; A.push([x - Math.sin(a) * h, y + Math.cos(a) * h]); B.unshift([x + Math.sin(a) * h, y - Math.cos(a) * h]); });
  const e = s[n], h = w1 / 2; return shape(poly(A, false) + `A${f(h)} ${f(h)} 0 0 0 ${f(B[0][0])} ${f(B[0][1])}` + poly(B, false).replace('M', 'L') + `A${f(w / 2)} ${f(w / 2)} 0 0 0 ${f(A[0][0])} ${f(A[0][1])}Z`);
}
/** Figura de inverno com cerca de 100 de altura, pés em 0,0. */
function person({ legs = [[[-5, -38], [-6, -20], [-7, -4]], [[5, -38], [7, -20], [8, -4]]], arms = [[[-9, -66], [-20, -56], [-28, -44]], [[9, -66], [20, -56], [28, -46]]], skirt = false, hat = 0, scarf = 0, skates = true, back = false, lean = 0 } = {}) {
  let o = ''; const [l1, l2] = legs, [a1, a2] = arms;
  const foot = (l) => { const [x, y] = l[l.length - 1], p = l[l.length - 2], k = l.dir ?? 1, a = Math.atan2(y - p[1], x - p[0]) / RAD - 90; return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a * .8)}) scale(${k} 1)">${shape('M-5 -6L5 -6L6 -1Q13 0 13 4L-5 4Z')}${skates ? line('M-7 8L14 8Q17 8 17 5M-2 4V8M8 4V8') : ''}</g>`; };
  o += limb(a1, 9, 8) + circle(a1[2][0], a1[2][1], 5.9);
  for (const l of [l1, l2]) o += limb(l, 11, 9) + foot(l);
  let b = skirt ? shape('M-10 -70Q0 -76 10 -70L12 -52Q24 -36 27 -24Q14 -17 0 -19Q-14 -17 -27 -24Q-24 -36 -12 -52Z') + line('M-12 -52Q0 -47 12 -52') : shape('M-11 -70Q0 -76 11 -70L15 -34Q0 -28 -15 -34Z') + line('M0 -70V-32');
  b += circle(0, -84, 13);
  if (back) b += line('M-4 -73Q-2 -82 -5 -89M5 -73Q3 -82 5 -89'); else b += circle(-4.5, -83, 1.5, { fill: '#000' }) + circle(5.5, -83, 1.5, { fill: '#000' }) + line('M-3 -77Q1 -74 5 -77');
  b += [shape('M-14 -87C-14 -106 14 -106 14 -87Z') + shape('M-15.5 -92Q0 -97 15.5 -92L15.5 -85Q0 -90 -15.5 -85Z') + circle(0, -106, 6.8), shape('M-13 -90C-10 -108 8 -112 24 -104Q14 -102 14 -90Z') + shape('M-15.5 -93Q0 -98 15.5 -93L15.5 -86Q0 -91 -15.5 -86Z') + circle(26, -103, 7), shape('M-10 -93V-113Q0 -116 10 -113V-93Z') + shape('M-18 -92Q0 -99 18 -92Q0 -86 -18 -92Z')][hat];
  b += scarf ? limb([[4 * scarf, -69], [18 * scarf, -72], [30 * scarf, -64], [40 * scarf, -70]], 8, 9) : '';
  b += shape('M-12 -74Q0 -66 12 -74L13 -66Q0 -58 -13 -66Z');
  o += b + limb(a2, 9, 8) + circle(a2[2][0], a2[2][1], 5.9);
  return o;
}
/** Banca de mercado; base em 0,0 (centro). */
function stall(w, { seed = 1, goods = 0, who = 0 } = {}) {
  const W = w / 2, H = 118; let o = '';
  o += box(-W + 6, -H + 20, w - 12, H - 20);
  o += `<g transform="translate(${f((seed % 2 ? -1 : 1) * W * .2)} 0) scale(.82)" stroke-width="2.6">${person({ hat: who, skates: false, arms: [[[-9, -66], [-20, -56], [-24, -48]], [[9, -66], [20, -56], [26, -50]]] })}</g>`;
  // artigos pendurados
  const n = Math.floor((w - 30) / 27);
  for (let i = 0; i < n; i++) { const x = -W + 24 + i * (w - 48) / (n - 1); if (Math.abs(x - (seed % 2 ? -1 : 1) * W * .2) < 25) continue; o += put(goods === 0 ? heart(10, false) : goods === 1 ? line('M0 5V0') + circle(0, 14, 10) + line('M-9 11Q0 17 9 11') : line('M0 5V0') + shape(star(0, 14, 13, .52)), x, -H + 32, 0, 1, 2.2); }
  // balcão
  o += box(-W, -46, w, 9) + box(-W + 5, -37, w - 10, 37); const m = Math.round(w / 24); for (let i = 1; i < m; i++) o += line(`M${f(-W + 5 + i * (w - 10) / m)} -37V0`);
  for (let i = 0; i < n + 1; i++) { const x = -W + 15 + i * (w - 30) / n; o += [() => shape(`M${f(x - 9)} -46Q${f(x - 9)} -60 ${f(x)} -60Q${f(x + 9)} -60 ${f(x + 9)} -46Z`) + line(`M${f(x - 4)} -55L${f(x + 3)} -51`), () => box(x - 8, -62, 16, 16) + box(x - 7, -70, 14, 8), () => circle(x, -53, 7.5), () => shape(`M${f(x - 10)} -46L${f(x - 8)} -56H${f(x + 8)}L${f(x + 10)} -46Z`)][(i + seed) % 4](); }
  o += box(-W, -H + 16, 7, H - 16) + box(W - 7, -H + 16, 7, H - 16);
  // toldo às riscas
  const c = Math.round(w / 22), a = -W - 10, b = W + 10, ta = -W + 6, tb = W - 6;
  for (let i = 0; i < c; i++) { const u = i / c, v = (i + 1) / c, x0 = lerp(a, b, u), x1 = lerp(a, b, v); o += shape(`M${f(lerp(ta, tb, u))} ${-H - 24}L${f(x0)} ${-H + 12}Q${f((x0 + x1) / 2)} ${-H + 32} ${f(x1)} ${-H + 12}L${f(lerp(ta, tb, v))} ${-H - 24}Z`); }
  return o + snow([[-W - 2, -H - 10], [-W + 4, -H - 24], [W - 4, -H - 24], [W + 2, -H - 10]], 12, { drip: 6, step: 18, seed });
}
const lamp = (h) => box(-3, -h, 6, h) + box(-8, -9, 16, 9) + shape(`M-7 ${-h}L-12 ${-h - 26}H12L7 ${-h}Z`) + line(`M0 ${-h}V${-h - 26}`) + snow([[-15, -h - 26], [0, -h - 38], [15, -h - 26]], 8, { drip: 3, step: 11, ends: 3, seed: h }) + wreath(0, -h * .72, 12);
function snowman() {
  return ellipse(0, -34, 42, 36) + ellipse(0, -88, 31, 28) + limb([[27, -92], [44, -106], [60, -122]], 5, 4) + line('M52 -113L64 -110M54 -116L53 -130') + limb([[-27, -92], [-46, -100], [-60, -92]], 5, 4) + line('M-52 -97L-60 -106') + circle(0, -132, 23) + circle(0, -84, 3, { fill: '#000' }) + circle(0, -98, 3, { fill: '#000' }) + circle(0, -44, 3, { fill: '#000' })
    + shape('M-24 -118Q0 -104 24 -118L26 -108Q0 -94 -26 -108Z') + shape('M8 -104L22 -108L28 -76L13 -73Z') + line('M12 -80L27 -83') + circle(-8, -137, 2.4, { fill: '#000' }) + circle(8, -138, 2.4, { fill: '#000' }) + shape('M-1 -135L30 -128L0 -121Z') + line('M-10 -122Q-2 -117 6 -119') + '<g transform="translate(0 -9)">' + shape('M-17 -150L-19 -186Q0 -191 19 -186L17 -150Z') + shape('M-18 -162Q0 -156 18 -162L17 -152Q0 -146 -17 -152Z') + shape('M-34 -154Q0 -142 34 -154Q32 -140 0 -136Q-32 -140 -34 -154Z') + '</g>';
}
function sleigh() {
  let o = put(gift(44, 46, 20, 3, { b: .16, sw: 2.2 }), -36, -44, -4, 1, 2.2) + put(gift(40, 34, 18, 2, { b: .15, sw: 2.2 }), 12, -46, 5, 1, 2.2) + put(blob([[0, 0], [-15, -18], [-14, -38], [0, -48], [14, -38], [15, -18]]) + circle(-5, -36, 1.8, { fill: '#000' }) + circle(5, -36, 1.8, { fill: '#000' }) + ellipse(0, -28, 6, 4.5) + circle(-12, -47, 6) + circle(12, -47, 6), -56, -52, -8, 1, 2.2);
  o += limb([[-86, 0], [-20, 2], [60, 1], [98, -8], [108, -28], [96, -38], [88, -28]], 6, 6) + box(-52, -22, 6, 20) + box(42, -22, 6, 22);
  o += blob([[-96, -86], [-84, -96], [-74, -84], [-66, -58], [-30, -50], [20, -52], [48, -62], [66, -84], [84, -86], [88, -72], [78, -60], [72, -36], [52, -20], [-50, -20], [-76, -34], [-88, -62]]);
  return o + curve([[-78, -78], [-68, -42], [-44, -30], [44, -30], [62, -46], [74, -74]]) + shape(star(0, -40, 12, .5)) + circle(-34, -40, 6) + circle(34, -41, 6);
}

// ---------- Página 4 ----------
function aldeia() {
  const sw = 2.3, q = rng(41); let o = '';
  const at = (s, x, y, k = 1, rot = 0, flip = 1) => { o += put(s, x, y, rot, k, sw, flip); };
  // céu em faixas, lua e estrelas
  for (const l of [[[-20, 120], [160, 170], [330, 120], [560, 190], [780, 250], [1020, 180]], [[-20, 215], [140, 250], [330, 215], [520, 275], [760, 330], [1020, 270]]]) o += curve(l);
  o += circle(640, 222, 60) + curve([[616, 168], [590, 206], [602, 258], [640, 281]]) + circle(650, 200, 9) + circle(672, 238, 12) + circle(638, 254, 7);
  for (const [x, y, r] of [[244, 214, 15], [470, 236, 15], [548, 156, 14], [560, 300, 13], [738, 232, 15], [812, 318, 14], [180, 300, 14], [900, 268, 14], [510, 196, 11], [90, 262, 11], [770, 150, 11], [395, 250, 11]]) o += shape(star(x, y, r, .47, 5, -90 + (x % 20) - 10));
  for (const [x, y, r] of [[446, 178, 20], [790, 262, 21], [720, 322, 19], [470, 306, 19]]) o += flake(x, y, r);
  for (const [x, y] of [[212, 262], [276, 176], [360, 178], [376, 210], [500, 270], [700, 176], [756, 190], [846, 214], [268, 280], [140, 246], [700, 286], [850, 288], [300, 250], [420, 300], [596, 330], [522, 330]]) o += circle(x, y, 5.2);
  // montanhas
  const mt = (p) => {
    o += shape(poly([...p, [1020, 560], [-20, 560]]));
    for (let i = 1; i < p.length - 1; i++) if (p[i][1] < p[i - 1][1] && p[i][1] < p[i + 1][1]) {
      const [x, y] = p[i], a = [lerp(x, p[i - 1][0], .5), lerp(y, p[i - 1][1], .5)], b = [lerp(x, p[i + 1][0], .46), lerp(y, p[i + 1][1], .46)], X = (t) => lerp(a[0], b[0], t), Y = lerp(a[1], b[1], .5);
      o += shape(poly([[x, y], b, [X(.82), Y - 9], [X(.66), Y + 9], [X(.5), Y - 8], [X(.32), Y + 11], [X(.17), Y - 7], a]));
      o += line(`M${f(X(.5))} ${f(Y + 14)}l10 26M${f(X(.3))} ${f(Y + 26)}l-10 24`, 1.8);
    }
  };
  mt([[-20, 390], [76, 312], [160, 384], [240, 334], [330, 404], [452, 326], [560, 404], [660, 346], [752, 396], [874, 306], [1020, 396]]);
  // colinas ao longe com pinheiros e casinhas
  o += blob([[-60, 440], [120, 398], [300, 424], [480, 440], [680, 410], [860, 420], [1060, 440], [1060, 700], [-60, 700]]);
  for (const [x, y, h] of [[36, 436, 64], [74, 430, 50], [452, 458, 62], [486, 462, 48], [610, 436, 58], [640, 440, 72], [676, 434, 50], [930, 442, 66], [966, 448, 52], [240, 430, 52]]) at(pine(h, h * .6, 3), x, y);
  at(gable(0, 0, 40, 22, 22, { th: 11, body: door(-6, 0, 12, 17, false) }), 734, 440);
  // colina da igreja
  o += blob([[-60, 560], [60, 500], [220, 474], [400, 486], [560, 540], [760, 520], [900, 486], [1060, 500], [1060, 760], [-60, 760]]);
  // igreja
  {
    let c = gable(0, 0, 104, 70, 62, { th: 17, body: [-34, 20].map((x) => win(x, -58, 14, 40, { arch: true, sill: false })).join('') + circle(0, -88, 14) + [0, 1.5].map((i) => line(`M${f(14 * Math.cos(i * 60 * RAD))} ${f(-88 + 14 * Math.sin(i * 60 * RAD))}L${f(-14 * Math.cos(i * 60 * RAD))} ${f(-88 - 14 * Math.sin(i * 60 * RAD))}`)).join('') + door(-11, 0, 22, 40, false) });
    let t = box(-26, -168, 52, 168) + box(-30, -118, 60, 7) + win(-9, -104, 18, 34, { arch: true, sill: false }) + win(-11, -160, 22, 36, { arch: true, sill: false }) + door(-12, 0, 24, 44, true);
    t += shape('M-33 -166L0 -258L33 -166Z') + snow([[-34, -166], [0, -258], [34, -166]], 13, { drip: 8, step: 17, seed: 4 }) + line('M0 -262V-292M-8 -283H8', 3.6);
    at(c, 402, 512); at(t, 326, 514);
  }
  // casas de trás
  at(stepped(0, 0, 84, 138, 3, { body: [-28, 6].flatMap((x) => [-124, -84].map((y) => win(x, y, 21, 26))).join('') + win(-9, -170, 18, 22, { arch: true, sill: false }) + door(-12, 0, 24, 42) }), 246, 596);
  at(eaves(0, 0, 124, 66, 66, { chim: 32, dorm: [-30, 26], body: win(-50, -50, 23, 27, { shut: true }) + win(28, -50, 23, 27, { shut: true }) + door(-12, 0, 24, 46) }), 712, 566);
  at(gable(0, 0, 96, 132, 60, { timber: 2, chim: 14, body: [-26, 8].map((x) => win(x, -124, 18, 34)).join('') + [-26, 8].map((x) => win(x, -52, 18, 26)).join('') + circle(0, -154, 11) + line('M0 -165V-143') }), 826, 592);
  at(smoke(0, 0, .8), 756, 412);
  // casas da frente
  at(gable(0, 0, 132, 124, 88, { timber: 1, chim: -46, body: [-46, 24].map((x) => win(x, -110, 22, 34, { shut: false })).join('') + win(-11, -110, 22, 34) + win(-46, -48, 26, 30) + win(22, -48, 26, 30) + door(-13, 0, 26, 48) + win(-12, -172, 24, 34, { arch: true }) }), 128, 640);
  at(smoke(0, 0, .8, -1), 92, 414);
  at(stepped(0, 0, 104, 172, 3, { sy: 22, body: [-38, -10, 18].map((x) => win(x, -158, 20, 32)).join('') + [-38, 16].map((x) => win(x, -100, 24, 34)).join('') + box(-52, -54, 104, 7) + win(-42, -40, 26, 26, { sill: false }) + door(6, 0, 28, 46) + win(-11, -216, 22, 28, { arch: true }) }), 924, 650);
  // chão da praça
  o += blob([[-60, 640], [100, 628], [300, 604], [500, 596], [700, 590], [900, 640], [1060, 650], [1060, 1060], [-60, 1060]]);
  o += curve([[300, 606], [360, 640], [345, 680], [318, 700]]) + curve([[352, 604], [420, 640], [410, 676], [372, 706]]);
  // bandeirolas de luzes entre casas
  for (const g of [[[288, 496], [336, 544], [392, 562]], [[392, 562], [515, 618], [640, 566]]]) { const s = sample(g, 30); o += curve(g); for (let i = 5; i < s.length - 3; i += 9) o += put(blob([[0, 0], [5, 5], [6, 13], [0, 19], [-6, 13], [-5, 5]]), s[i][0], s[i][1], 0, 1, sw); }
  // grande árvore da praça
  {
    const cx = 535, r2 = rng(5), J = 7, dim = (j) => { const t = j / (J - 1); return { t, y: lerp(462, 676, t), W: lerp(22, 104, Math.pow(t, .85)) }; };
    o += box(cx - 9, 676, 18, 34) + shape(`M${cx - 38} 690H${cx + 38}L${cx + 30} 722H${cx - 30}Z`) + line(`M${cx - 35} 702H${cx + 35}`);
    const orb = { 6: [-.8, -.3, .25, .75], 5: [-.55, .05, .6], 4: [-.8, -.2, .45, .95], 3: [-.4, .3], 2: [-.75, 0, .8], 1: [.2], 0: [] };
    for (let j = J - 1; j >= 0; j--) {
      const { t, y, W } = dim(j), m = [3, 3, 4, 5, 5, 6, 6][j];
      const us = [...Array(m).keys()].map((i) => i / (m - 1) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const u0 of us) { const u = u0, au = Math.abs(u), len = lerp(44, 62, t), e = [cx + u * W, y + (1 - au * au) * 12 + r2.range(-3, 3)], st = [cx + u * W * .3, e[1] - len * lerp(1, .55, au)]; o += frond([st, [lerp(st[0], e[0], .5), lerp(st[1], e[1], .48)], e], lerp(14, 21, t), 4, { seed: r2.int(1, 999), stem: 2.6 }); }
      if (j === 5 || j === 3 || j === 1) { const g = sample([[cx - W * .9, y - 14], [cx, y + 5], [cx + W * .9, y - 16]], 60); let acc = 0; for (let i = 1; i < g.length; i++) { acc += Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1]); if (acc > 12.4) { acc = 0; o += circle(g[i][0], g[i][1], 5.8); } } }
      for (const u of orb[j]) o += circle(cx + u * W, y + (1 - u * u) * 12 + 9, 8.5) + line(`M${f(cx + u * W - 8)} ${f(y + (1 - u * u) * 12 + 8)}q8 5 16 0`);
    }
    o += shape(star(cx, 412, 27, .45));
  }
  // bancas
  at(stall(150, { seed: 1, goods: 0, who: 0 }), 110, 742); at(stall(132, { seed: 2, goods: 2, who: 1 }), 268, 716);
  at(stall(140, { seed: 3, goods: 1, who: 2 }), 730, 716); at(stall(156, { seed: 4, goods: 0, who: 0 }), 892, 744);
  // candeeiros e clientes
  at(lamp(120), 392, 726); at(lamp(120), 640, 730);
  at(person({ skates: false, back: true, skirt: true, hat: 0 }), 204, 772, .92); at(person({ skates: false, back: true, hat: 2 }), 806, 776, .94); at(person({ skates: false, hat: 1, scarf: 1 }), 350, 752, .86); at(person({ skates: false, hat: 0, skirt: true }), 680, 758, .86);
  for (const [x, y, a] of [[170, 806, 20], [150, 824, 20], [128, 806, 20], [108, 824, 20], [850, 800, -20], [872, 816, -20], [896, 800, -20], [918, 816, -20]]) o += ellipse(x, y, 7.5, 4.6, a, { sw: 1.8 });
  // lago
  const pond = [[196, 838], [250, 792], [380, 768], [520, 764], [660, 772], [772, 800], [806, 842], [746, 886], [600, 908], [440, 908], [280, 888]];
  o += blob(pond.map(([x, y]) => [lerp(500, x, 1.06), lerp(838, y, 1.13)])) + blob(pond);
  for (const l of [[[250, 836], [300, 818], [360, 822]], [[420, 884], [500, 892], [580, 880]], [[640, 806], [700, 816], [730, 840]], [[330, 868], [380, 876], [420, 866]], [[520, 800], [560, 796], [590, 804]], [[610, 868], [660, 872], [700, 858]]]) o += curve(l, 1.8);
  // patinadores
  const G = { l: [[[-4, -38], [-12, -24], [-30, -18]], [[4, -38], [10, -22], [6, -4]]], up: [[[-9, -66], [-24, -70], [-38, -78]], [[9, -66], [24, -66], [38, -72]]] };
  at(person({ legs: G.l, arms: G.up, skirt: true, scarf: -1, hat: 0 }), 306, 834, 1.06);
  at(person({ legs: [[[-4, -38], [-10, -20], [-18, -4]], [[4, -38], [12, -22], [14, -4]]], arms: [[[-9, -66], [-20, -58], [-30, -60]], [[9, -66], [22, -60], [36, -62]]], hat: 1 }), 462, 872, 1.08);
  at(person({ legs: [[[-4, -38], [-8, -20], [-12, -4]], [[4, -38], [10, -20], [16, -4]]], arms: [[[-9, -66], [-22, -60], [-34, -62]], [[9, -66], [20, -54], [30, -58]]], skirt: true, hat: 0 }), 540, 874, 1.04);
  at(person({ legs: G.l, arms: [[[-9, -66], [-22, -62], [-36, -64]], [[9, -66], [18, -54], [30, -46]]], scarf: -1, hat: 2 }), 722, 848, 1.06);
  at(person({ legs: [[[-4, -34], [-14, -26], [-16, -4]], [[4, -34], [16, -26], [16, -4]]], arms: [[[-9, -66], [-22, -72], [-32, -84]], [[9, -66], [22, -72], [32, -84]]], hat: 1 }), 598, 822, .92);
  // primeiro plano
  o += blob([[-60, 900], [80, 884], [230, 906], [400, 936], [560, 938], [740, 914], [900, 880], [1060, 890], [1060, 1080], [-60, 1080]]);
  for (const [x, y, a] of [[392, 966, 10], [412, 984, 10], [700, 984, -8], [724, 992, -8], [860, 940, 20], [878, 958, 20]]) o += ellipse(x, y, 7.5, 4.6, a, { sw: 1.8 });
  for (const l of [[[60, 930], [130, 922], [180, 930]], [[850, 922], [910, 912], [980, 918]], [[590, 956], [650, 950], [700, 956]]]) o += curve(l, 1.8);
  at(sleigh(), 262, 958, .98); at(snowman(), 806, 966, .88);
  at(pine(150, 96, 4), 936, 916); at(pine(110, 72, 4), 62, 900); at(pine(84, 58, 3), 118, 914);
  at(person({ skates: false, hat: 0, scarf: 1, arms: [[[-9, -66], [-22, -72], [-32, -88]], [[9, -66], [20, -56], [30, -50]]] }), 648, 976, .96, 0, -1); o += circle(706, 896, 7) + circle(690, 974, 9.5) + circle(707, 976, 8.5) + circle(699, 963, 8.5);
  // cão
  at(limb([[-34, -30], [-46, -40], [-46, -52]], 7, 6) + limb([[-22, -24], [-24, -10], [-22, -2]], 9, 8) + limb([[14, -22], [16, -10], [14, -2]], 9, 8) + blob([[-34, -30], [-26, -42], [0, -44], [16, -46], [24, -30], [16, -18], [-24, -16], [-34, -20]]) + limb([[-30, -24], [-32, -10], [-30, -2]], 9, 8) + limb([[8, -22], [8, -10], [6, -2]], 9, 8) + blob([[10, -54], [18, -66], [32, -66], [38, -56], [52, -52], [50, -44], [34, -42], [20, -40]]) + blob([[16, -64], [6, -60], [4, -44], [12, -42], [20, -54]]) + circle(31, -58, 1.8, { fill: '#000' }) + circle(51, -50, 2.8, { fill: '#000' }) + shape('M10 -46L26 -38L24 -31L8 -39Z'), 462, 978, .95);
  // coelho
  at(blob([[-26, 0], [-32, -14], [-20, -28], [0, -28], [12, -24], [18, 0]]) + shape('M10 -34C2 -56 6 -64 11 -60C16 -54 16 -42 15 -36Z') + shape('M18 -34C16 -58 24 -64 28 -58C30 -50 24 -40 22 -34Z') + ellipse(17, -27, 13, 11) + circle(21, -30, 1.7, { fill: '#000' }) + circle(-32, -10, 6) + circle(30, -26, 1.6, { fill: '#000' }), 566, 982, .8);
  // moldura de abeto com enfeites
  const Fr = (pts, n, len, wid, seed) => { o += fir(pts, { n, len, wid, stem: 5, sw, seed }); };
  Fr([[-10, 60], [30, 160], [44, 260]], 7, 56, 18, 3); Fr([[1010, 60], [970, 160], [958, 262]], 7, 56, 18, 4);
  Fr([[10, 40], [90, 100], [160, 168]], 7, 58, 18, 5); Fr([[990, 40], [910, 100], [840, 160]], 7, 58, 18, 6);
  Fr([[520, 34], [430, 52], [340, 44]], 6, 50, 18, 7); Fr([[480, 34], [570, 52], [660, 44]], 6, 50, 18, 8);
  Fr([[60, 10], [190, 60], [330, 84]], 8, 58, 18, 9); Fr([[940, 10], [810, 60], [660, 78]], 8, 58, 18, 10);
  Fr([[-10, 0], [90, 26], [210, 24]], 7, 50, 18, 11); Fr([[1010, 0], [910, 26], [790, 24]], 7, 50, 18, 12);
  for (const [x, y0, y, b] of [[46, 262, 292, () => orn(1, 25)], [160, 168, 190, () => orn(5, 31)], [286, 80, 108, () => bell(25)], [398, 52, 78, () => orn(4, 24)], [604, 52, 74, () => drop(24)], [716, 72, 96, () => orn(3, 25)], [842, 160, 184, () => orn(0, 31)], [956, 262, 286, () => heart(23)]]) { o += line(`M${x} ${y0}V${y}`, 2); o += put(b(), x, y, 0, 1, sw); }
  // cantos
  for (const k of [1, -1]) { const X = (x) => k > 0 ? x : 1000 - x;
    Fr([[X(-10), 1000], [X(60), 960], [X(150), 962]], 6, 44, 17, 20 + k); Fr([[X(-10), 990], [X(20), 930], [X(26), 860]], 6, 44, 17, 24 + k); Fr([[X(0), 1000], [X(50), 940], [X(92), 900]], 6, 44, 17, 28 + k);
    at(holly(66, 42, 4), X(40), 972, 1, k > 0 ? -24 : 204); at(cone(70, 54), X(20), 930, 1, k > 0 ? -50 : 50); o += berry(X(46), 978, 10) + berry(X(62), 988, 9) + berry(X(30), 988, 9); }
  o += put(bow(), 500, 34, 0, .3, sw);
  return page(o, sw);
}

// ---------- Saída ----------
/** Passa a página pelo mesmo limiar da app e enche de tinta as lascas que o balde não consegue pintar. */
async function acabar(ids) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  for (const [id, min] of ids) for (let pass = 0; pass < 2; pass++) {
    const url = new URL(`../../paginas/${id}.svg`, import.meta.url), svg = readFileSync(url, 'utf8');
    const d = await p.evaluate(async ([svg, min]) => {
      const N = 2048, img = new Image(), k = N / 1000;
      await new Promise((ok) => { img.onload = ok; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
      const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
      const im = x.getImageData(0, 0, N, N).data, w = new Uint8Array(N * N);
      for (let i = 0; i < N * N; i++) if ((235 - im[4 * i]) * 255 / 175 > 100) w[i] = 1;
      let out = ''; const r = (v) => Math.round(v * 10) / 10;
      for (let i = 0; i < N * N; i++) {
        if (w[i]) continue; const st = [i], reg = []; w[i] = 2;
        while (st.length) { const q = st.pop(), X = q % N; reg.push(q); for (const [t, ok] of [[q - 1, X > 0], [q + 1, X < N - 1], [q - N, q >= N], [q + N, q < N * N - N]]) if (ok && !w[t]) { w[t] = 2; st.push(t); } }
        if (reg.length >= min) continue;
        reg.sort((a, b) => a - b);
        for (let s = 0; s < reg.length;) { let e = s; while (e + 1 < reg.length && reg[e + 1] === reg[e] + 1) e++; out += `M${r((reg[s] % N - .6) / k)} ${r((Math.floor(reg[s] / N) - .6) / k)}h${r((e - s + 2.2) / k)}v1.1h-${r((e - s + 2.2) / k)}z`; s = e + 1; }
      }
      return out;
    }, [svg, min]);
    if (d) writeFileSync(url, svg.replace('</g></svg>', `<path d="${d}" fill="#000" stroke="none"/></g></svg>`));
  }
  await b.close();
}
const all = { bolas, coroa, arvore, aldeia };
const feitas = [], want = process.argv.slice(2);
for (const [k, fn] of Object.entries(all)) if (!want.length || want.includes(k)) { save('natal-' + k, fn()); feitas.push(['natal-' + k, { bolas: 520, coroa: 380, arvore: 215 }[k] ?? 165]); }
await acabar(feitas);
