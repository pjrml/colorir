// Tema RAPOSAS (b): raposas-neve (nível 2) e raposas-familia (nível 4).
// Uso: node ferramentas/paginas/raposas-b.mjs [neve|familia]
import { createRequire } from 'node:module';
import { rng, f, lerp, spline, poly, sample, shape, line, circle, ellipse, ink, inside, flower, place, page, save } from '../kit.mjs';

// ---------- Ajudas locais ----------
/** Transformação de pontos (não mexe na espessura do traço): X(x, y, rot°, sx, sy)([[x,y],...]). */
const X = (x, y, rot = 0, sx = 1, sy = sx) => {
  const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180);
  const g = (p) => Array.isArray(p[0]) ? p.map(g) : [x + p[0] * sx * c - p[1] * sy * s, y + p[0] * sx * s + p[1] * sy * c, ...p.slice(2)];
  return g;
};
/** Curva suave com cantos: um ponto [x, y, 1] é um bico. Tangentes de arco e pegas proporcionais a cada segmento. */
function cs(pts, closed = true, k = 1) {
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[i];
  const T = pts.map((p, i) => {
    const a = at(i - 1), b = at(i + 1);
    if (p[2] || !a || !b) return null;
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const v = [(p[0] - a[0]) / l1 * l2 + (b[0] - p[0]) / l2 * l1, (p[1] - a[1]) / l1 * l2 + (b[1] - p[1]) / l2 * l1], m = Math.hypot(...v) || 1;
    return [v[0] / m, v[1] / m];
  });
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1), t = T[i], u = T[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) * .36 * k;
    let c1 = t && [p[0] + t[0] * L, p[1] + t[1] * L], c2 = u && [q[0] - u[0] * L, q[1] - u[1] * L];
    if (!c1 && !c2) { d += `L${f(q[0])} ${f(q[1])}`; continue; }
    c1 ??= [lerp(p[0], c2[0], .55), lerp(p[1], c2[1], .55)];
    c2 ??= [lerp(q[0], c1[0], .55), lerp(q[1], c1[1], .55)];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(q[0])} ${f(q[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
const mir = (half) => [...half, ...half.slice().reverse().filter((p) => p[0] !== 0).map((p) => [-p[0], ...p.slice(1)])];
/** Fita de largura variável ao longo de uma curva. w(t) = largura total. */
function ribbon(pts, w, per = 6, tip = true) {
  const s = sample(pts, per), n = s.length - 1, a = [], b = [];
  s.forEach(([x, y, t], i) => { const h = w(i / n) / 2; a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]); });
  a[0][2] = 1; b[b.length - 1][2] = 1; a[a.length - 1][2] = 1; b[0][2] = 1;
  return cs([...a, ...b]);
}
/** Várias formas fundidas numa só silhueta. */
const union = (ds, sw) => ds.map((d) => `<path d="${d}" stroke-width="${f(sw * 2)}"/>`).join('') + ds.map((d) => `<path d="${d}" fill="#fff" stroke="none"/>`).join('');
/** Folha simples: base, ângulo, comprimento, largura, opções { bend, veins, mid, sw, vsw, reach }. */
function fo(x, y, ang, len, wid, o = {}) {
  const { bend = .15, veins = 0, mid = true, sw, vsw, reach = 1, extra } = o;
  const g = X(x, y, ang), b = bend * len;
  const lado = (q) => [[0, 0], [len * .22, q * wid * .66 + b * 1.1], [len * .62, q * wid * .62 + b * 1.35], [len, 0]];
  const bz = (c, t) => [0, 1].map((m) => { const u = 1 - t; return u * u * u * c[0][m] + 3 * u * u * t * c[1][m] + 3 * u * t * t * c[2][m] + t * t * t * c[3][m]; });
  const P = (p) => { const [a, c] = g(p); return `${f(a)} ${f(c)}`; };
  const U = lado(-1), D = lado(1), M = lado(0);
  let r = shape(`M${P(U[0])}C${P(U[1])} ${P(U[2])} ${P(U[3])}C${P(D[2])} ${P(D[1])} ${P(D[0])}Z`, { sw, extra });
  if (mid) r += line(`M${P(M[0])}C${P(M[1])} ${P(M[2])} ${mid === true ? P(M[3]) : P(bz(M, mid))}`, vsw);
  for (let i = 1; i <= veins; i++) for (const [q, S] of [[-1, U], [1, D]]) {
    const t = i / (veins + 1) * .82, m = bz(M, t), e = bz(S, Math.min(.95, t + .17)), z = [lerp(m[0], e[0], reach), lerp(m[1], e[1], reach)];
    r += line(`M${P(m)}Q${P([lerp(m[0], z[0], .62), lerp(m[1], z[1], .4)])} ${P(z)}`, vsw);
  }
  return r;
}
/** Folha de carvalho com lóbulos. */
function carvalho(x, y, ang, s, o = {}) {
  const g = X(x, y, ang, s, s * (o.flip ? -1 : 1));
  const up = [[0, 0, 1], [16, -6], [30, -20], [44, -24], [50, -12, 1], [58, -30], [76, -40], [88, -30], [86, -15, 1], [100, -34], [120, -40], [130, -28], [124, -13, 1], [140, -26], [156, -22], [160, -8], [172, 0]];
  const pts = [...up, ...up.slice(1, -1).reverse().map(([a, b, c]) => [a - 4, -b * .94, c])];
  let r = shape(cs(g(pts)), o) + line(spline(g([[-(o.pe ?? 26), 5], [0, 0], [60, 3], [120, 1], [150, 0]])), o.vsw ?? o.sw);
  if (o.veins) for (const [a, b] of [[34, 34], [66, 66], [104, 60]].map((v, i) => [[26, 38, 11], [54, 74, 22], [92, 114, 22]][i]).map(([a, b, c]) => [[a, 2], [b, c]])) for (const q of [1, -1]) r += line(spline(g([a, [(a[0] + b[0]) / 2 + 3, q * b[1] * .5], [b[0], q * b[1]]])), o.vsw ?? o.sw);
  return r;
}
/** Bordo de pelo: percorre a curva com madeixas pontiagudas. size = altura, len = comprimento de cada madeixa. */
function pelo(pts, size, len, r, lean = .3) {
  const s = sample(pts, 24); let d = '', acc = 0, last = s[0], lim = len;
  const o = [];
  for (let i = 1; i < s.length; i++) {
    acc += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    if (acc >= lim || i === s.length - 1) {
      const [x, y, t] = s[i], h = size * (acc / len) * r.range(.75, 1.15), L = acc;
      const tip = [x + Math.sin(t) * h + Math.cos(t) * L * lean * .5, y - Math.cos(t) * h + Math.sin(t) * L * lean * .5];
      const m = [lerp(last[0], x, .45) + Math.sin(t) * h * .75, lerp(last[1], y, .45) - Math.cos(t) * h * .75];
      o.push(`Q${f(m[0])} ${f(m[1])} ${f(tip[0])} ${f(tip[1])}Q${f(x + Math.sin(t) * h * .25 + Math.cos(t) * L * .1)} ${f(y - Math.cos(t) * h * .25 + Math.sin(t) * L * .1)} ${f(x)} ${f(y)}`);
      last = s[i]; acc = 0; lim = len * r.range(.7, 1.3);
    }
  }
  return `M${f(s[0][0])} ${f(s[0][1])}` + o.join('');
}
function cogumelo(x, y, s, o = {}) {
  const g = X(x, y, o.rot ?? 0, s * (o.flip ? -1 : 1), s);
  let r = shape(cs(g([[-13, -40], [-15, -10], [-20, 6], [0, 11], [20, 6], [15, -10], [12, -40]])), o);
  r += shape(cs(g([[-52, -42, 1], [-26, -36], [0, -34], [26, -36], [52, -42, 1], [30, -52], [0, -55], [-30, -52]])), o);
  r += shape(cs(g([[-54, -42, 1], [-46, -72], [-22, -98], [6, -104], [32, -92], [50, -68], [54, -42, 1], [28, -51], [0, -54], [-28, -51]])), o);
  if (o.dots !== 0) for (const [a, b, c, e] of [[-24, -72, 9, 8], [8, -84, 11, 8], [30, -64, 8, 7], [0, -64, 6, 5]].slice(0, o.dots ?? 3)) { if (c * s < 6.5) continue; const [px, py] = g([a, b]); r += ellipse(px, py, c * s, e * s, 0, o); }
  return r;
}
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const estrela = (x, y, R, rot = 0, o = {}) => shape(poly([...Array(10)].map((_, i) => { const a = (i * 36 + rot - 90) * Math.PI / 180, q = i % 2 ? R * .46 : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })), o);
function pinheiro(x, y, h, w, n, o = {}) {
  let r = shape(`M${f(x - w * .07)} ${f(y - h * .1)}V${f(y)}H${f(x + w * .07)}V${f(y - h * .1)}Z`, o);
  for (let i = 0; i < n; i++) {
    const t = i / n, yb = y - h * .08 - h * .92 * t * .93, ww = w / 2 * (1 - t * .8), hh = h * .92 / n * 1.75, yt = Math.max(y - h, yb - hh);
    r += shape(cs([[x, yt, 1], [x - ww * .42, yb - hh * .3], [x - ww, yb, 1], [x - ww * .62, yb - hh * .02], [x - ww * .4, yb + hh * .06, 1], [x - ww * .18, yb], [x, yb + hh * .1, 1], [x + ww * .18, yb], [x + ww * .4, yb + hh * .06, 1], [x + ww * .62, yb - hh * .02], [x + ww, yb, 1], [x + ww * .42, yb - hh * .3]]), o);
  }
  return r;
}
function bolota(x, y, rot, s, o = {}) {
  const g = X(x, y, rot, s);
  return shape(cs(g([[-22, 6], [-21, 34], [-10, 56], [0, 68, 1], [10, 56], [21, 34], [22, 6]])), o) + line(cs(g([[0, -30, 1], [-2, -22], [0, -14]]), false), o.sw) + shape(cs(g([[-28, 8, 1], [-26, -8], [0, -20], [26, -8], [28, 8, 1], [0, 15]])), o) ;
}
const flor = {
  silvestre: (x, y, R, rot = 0) => place(flower([[5, R, R * 1.15]], R * .3, { notch: .14, rot }) + [...Array(5)].map((_, i) => { const a = (i * 72 + rot) * Math.PI / 180; return line(`M${f(Math.cos(a) * R * .38)} ${f(Math.sin(a) * R * .38)}L${f(Math.cos(a) * R * .6)} ${f(Math.sin(a) * R * .6)}`); }).join('') + (R > 44 ? circle(0, 0, R * .13) : ''), x, y),
  malmequer: (x, y, R, rot = 0, n = 11) => place(flower([[n, R, R * .52]], R * .33, { rot }) + (R > 44 ? circle(0, 0, R * .16) : ''), x, y),
  peonia: (x, y, R, rot = 0) => place(flower([[7, R, R * .95], [6, R * .74, R * .78], [5, R * .48, R * .56]], R * .15, { notch: .08, rot }), x, y),
};
const leque = (x, y, angs, len, wid, o = {}) => angs.map((a, i) => fo(x, y, a, len * (1 - (i % 2) * .16), wid, { bend: i % 2 ? .1 : -.1, ...o })).join('');
/** Fronde de feto: folíolos fechados aos pares ao longo de uma curva. */
function feto(pts, L, n, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let r = line(spline(pts), o.sw), ls = '';
  for (let i = n - 1; i >= 0; i--) { const t = (i + .6) / (n + .4), [x, y, a] = s[Math.round(t * N)], l = L * Math.min(1, .45 + t * 2.4) * Math.pow(1 - t, .62) + 7, A = a * 180 / Math.PI;
    for (const q of [1, -1]) ls += fo(x, y, A + q * lerp(74, 48, t), l, Math.max(10, Math.min(l * .5, o.w ?? 18)), { bend: -q * .1, mid: o.mid ?? false, sw: o.sw }); }
  const [x, y, a] = s[N]; return ls + r + fo(x, y, a * 180 / Math.PI, o.ponta ?? 26, 15, { mid: false, bend: 0, sw: o.sw });
}
function passaro(x, y, s, o = {}) {
  const g = X(x, y, o.rot ?? 0, s * (o.flip ? -1 : 1), s), c = (l, z = true) => cs(g(l), z), w = { sw: o.sw };
  let r = line(c([[2, 22, 1], [4, 38]], false), o.sw) + line(c([[14, 20, 1], [17, 37]], false), o.sw);
  r += shape(c([[-34, 0, 1], [-104, 2, 1], [-108, 18, 1], [-36, 20, 1]]), w) + line(c([[-50, 9, 1], [-104, 10, 1]], false), o.sw);
  r += shape(c([[50, -34, 1], [70, -26, 1], [50, -20, 1]]), w);
  r += shape(c([[53, -28], [44, -46], [26, -52], [6, -44], [-14, -26], [-44, -4, 1], [-36, 18], [-8, 28], [22, 22], [44, 4], [52, -14]]), w);
  r += line(c([[50, -20, 1], [32, -16], [20, -2], [18, 22]], false), o.sw);
  r += shape(c([[8, -20], [-12, -20], [-40, -4], [-72, 12, 1], [-38, 16], [-6, 14], [10, 0]]), w) + line(c([[-8, -8, 1], [-28, 0], [-54, 9]], false), o.sw);
  const [ex, ey] = g([36, -34]); return r + circle(ex, ey, 4.6 * s, { fill: '#000', sw: 1 });
}
const madeixa = (x, y, a, len, w, bend, o = {}) => fo(x, y, a, len, w, { bend, mid: o.mid ?? false, ...o });
const baga = (x, y, R, o = {}) => circle(x, y, R, o) + circle(x + R * .1, y + R * .35, R * .16, { fill: '#000', sw: 1 });
function ramada(pts, w0, n, L, W, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let ls = '';
  for (let i = 0; i < n; i++) { const t = lerp(o.de ?? .08, .96, i / (n - 1)), [x, y, a] = s[Math.round(t * N)], q = i % 2 ? 1 : -1, l = L * (1 - t * .3), A = a * 180 / Math.PI + q * lerp(68, 40, t); ls += o.car ? carvalho(x, y, A, l / 172, { flip: q > 0, veins: 1, pe: 0, vsw: o.vsw }) : fo(x, y, A, l, W, { bend: -q * .1, veins: o.veins ?? 0, vsw: o.vsw }); }
  const [x, y, a] = s[N]; ls += o.car ? carvalho(x, y, a * 180 / Math.PI, L * .7 / 172, { veins: 1, pe: 0, vsw: o.vsw }) : fo(x, y, a * 180 / Math.PI, L * .8, W * .9, { bend: 0, veins: o.veins ?? 0, vsw: o.vsw });
  return ls + shape(ribbon(pts, (t) => lerp(w0, 3, t)));
}

const PAG = {};

/** Ponto numa rede entre duas curvas: u ao longo, v de cima (0) para baixo (1). */
const rede = (cima, baixo) => {
  const a = sample(cima, 24), b = sample(baixo, 24);
  return (u, v) => { const p = a[Math.round(Math.max(0, Math.min(1, u)) * (a.length - 1))], q = b[Math.round(Math.max(0, Math.min(1, u)) * (b.length - 1))]; return [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; };
};
/** Floco de neve com braços fechados, para pintar. */
function floco(x, y, R, rot = 0, tipo = 0) {
  let r = '';
  for (let i = 0; i < 6; i++) {
    const g = X(x, y, rot + i * 60, R / 100);
    if (tipo === 0) r += shape(cs(g([[20, -9, 1], [46, -9, 1], [64, -34, 1], [79, -24, 1], [70, -9, 1], [100, 0, 1], [70, 9, 1], [79, 24, 1], [64, 34, 1], [46, 9, 1], [20, 9, 1]])));
    else r += shape(cs(g([[14, 0, 1], [38, -19], [64, 0, 1], [38, 19]]))) + shape(cs(g([[62, 0, 1], [80, -13], [100, 0, 1], [80, 13]])));
  }
  const c = X(x, y, rot + 30, R / 100);
  return r + shape(poly(c([0, 1, 2, 3, 4, 5].map((i) => [Math.cos(i * Math.PI / 3) * 30, Math.sin(i * Math.PI / 3) * 30]))));
}

// ================= SALTO NA NEVE (nível 2) =================
PAG.neve = () => {
  const SW = 4.2, C = 5.4, r = rng(8);
  let b = '';
  // ---------- cenário ----------
  b += circle(770, 214, 112) + ellipse(716, 176, 22, 18, -20) + ellipse(790, 142, 15, 12) + ellipse(742, 246, 13, 10);
  b += shape(cs([[-20, 640, 1], [110, 560], [260, 590], [430, 660], [640, 640], [830, 560], [1020, 590, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  const pin = (x, y, h, w, n) => pinheiro(x, y, h, w, n);
  b += pin(926, 650, 250, 150, 4);
  b += pin(150, 634, 120, 80, 3) + pin(66, 660, 150, 104, 3);
  b += shape(cs([[-20, 700, 1], [140, 668], [330, 700], [560, 740], [780, 690], [1020, 640, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(cs([[-20, 830, 1], [160, 780], [380, 790], [600, 838], [800, 830], [1020, 780, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // ---------- raposa ----------
  /** Pata: dedos na ponta de uma perna, a apontar segundo ang. */
  const dedos = (x, y, ang, s = 1) => { const g = X(x, y, ang, s); return line(cs(g([[4, -5, 1], [16, -8], [25, -5]]), false), 3.4) + line(cs(g([[4, 6, 1], [16, 7], [25, 5]]), false), 3.4); };
  // pernas do lado de lá
  const traL = cs([[400, 430, 1], [380, 510], [340, 552], [306, 582], [294, 622], [276, 672], [254, 710], [228, 744], [218, 774], [230, 792], [258, 786], [276, 760], [290, 726], [312, 684], [328, 642], [352, 610], [398, 578], [436, 530], [430, 440, 1]]);
  const diaL = cs([[640, 420, 1], [668, 500], [704, 566], [716, 604], [708, 650], [706, 690], [722, 716], [746, 710], [752, 682], [748, 646], [754, 602], [742, 556], [716, 490], [700, 420, 1]]);
  b += shape(traL, { sw: C }) + shape(diaL, { sw: C });
  b += line(poly([[288, 640], [303, 624], [308, 652], [318, 632], [325, 638]], false)) + line(poly([[704, 566], [716, 548], [722, 574], [734, 550], [742, 560]], false));
  b += dedos(241, 756, 122) + dedos(727, 684, 84);
  // cauda: madeixas em três filas e ponta branca
  const cauda = cs([[336, 372, 1], [296, 344], [270, 290], [254, 226], [226, 164], [178, 118], [112, 92, 1], [116, 124], [88, 160], [76, 216], [90, 288], [132, 352], [196, 402], [270, 426], [330, 432, 1]]);
  let q = '';
  const eixo = [[340, 402], [272, 372], [206, 316], [166, 244], [140, 160], [116, 96]], me = sample(eixo, 20);
  for (const [t, W, L, n] of [[.6, 156, 92, 3], [.43, 158, 92, 4], [.26, 130, 92, 3], [.1, 90, 84, 2]]) {
    const [x, y, a] = me[Math.round(t * (me.length - 1))];
    for (let i = 0; i < n; i++) { const v = (i + .5) / n - .5; q += fo(x - Math.sin(a) * v * W - Math.cos(a) * 20, y + Math.cos(a) * v * W - Math.sin(a) * 20, a * 180 / Math.PI + v * 16, L, W / n * 1.12, { bend: -v * .2, mid: .6 }); }
  }
  b += inside(cauda, q, { sw: C });
  // corpo
  const cima = [[322, 408], [334, 336], [390, 264], [475, 220], [570, 212], [655, 246], [722, 318], [776, 410]];
  const baixo = [[352, 500], [400, 462], [455, 412], [525, 398], [600, 430], [650, 478], [706, 502], [760, 480]];
  const corpo = cs([...cima, ...baixo.slice().reverse()]);
  const R = rede(cima, baixo);
  let m = '';
  const N = 12;
  for (let i = 0; i < N; i++) { const u = lerp(.1, .78, i / (N - 1)), p = R(u, .24), z = R(u + .035, .24), a = Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI; m += fo(...R(u + .045, .05), a + 116, 84, 46, { mid: false, bend: .12 }); }
  const curva = (v, a = 0, z = 1) => Array.from({ length: 12 }, (_, i) => R(lerp(a, z, i / 11), v));
  m += shape(cs([...curva(.36), ...curva(1.2).reverse()])) + line(spline(curva(.47)));
  for (let i = 0; i < 7; i++) { const u = lerp(.24, .7, i / 6), p = R(u, .6), z = R(u + .04, .6); m += place(shape(cs([[-20, 0, 1], [0, -14], [20, 0, 1], [0, 14]])), p[0], p[1], Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI); }
  m += line(spline(curva(.74)));
  b += inside(corpo, m, { sw: C });
  // perna de trás: a garupa segue o dorso, curvilhão marcado, pata estreita
  const tras = [[388, 264, 1], [350, 306], [326, 358], [316, 420], [298, 470], [262, 510], [222, 536], [193, 560], [184, 602], [164, 652], [138, 690], [110, 722], [96, 752], [106, 772], [134, 768], [154, 744], [170, 712], [194, 668], [214, 630], [238, 594], [276, 568], [336, 552], [394, 520], [434, 470], [450, 404], [440, 336], [418, 288]];
  b += shape(cs(tras), { sw: C });
  b += line(poly([[178, 620], [192, 606], [198, 632], [207, 613], [215, 624]], false)) + dedos(122, 736, 125, 1);
  for (const [a, L, W] of [[-150, 74, 32], [-30, 70, 32], [-118, 96, 38], [-58, 92, 38], [-88, 112, 42]]) b += fo(378, 462, a, L, W, { mid: .7, bend: a < -90 ? .12 : -.12 });
  // braço de cá: omoplata, cotovelo e pulso dobrado
  const diante = [[628, 230, 1], [592, 278], [574, 350], [574, 420], [592, 486], [626, 540], [654, 582], [652, 622], [638, 654], [634, 688], [650, 702], [670, 692], [677, 662], [688, 622], [691, 580], [676, 536], [672, 500], [710, 500], [752, 470], [770, 420], [752, 366], [712, 298], [672, 254]];
  b += shape(cs(diante), { sw: C });
  b += line(poly([[634, 554], [646, 534], [656, 566], [668, 538], [679, 550]], false)) + dedos(653, 668, 98, .9);
  // gola de madeixas à volta do pescoço
  for (const [x, y, a, L, W] of [[690, 404, 146, 100, 52], [722, 446, 124, 100, 52], [752, 470, 106, 82, 46]]) b += fo(x, y, a, L, W, { mid: .72, bend: -.1 });
  // cabeça
  const h = X(752, 420, 54, 1.24), H = (l, z = true) => cs(h(l), z);
  b += shape(H([[-10, -58, 1], [4, -112], [34, -160, 1], [54, -120], [56, -78], [40, -36, 1]]), { sw: C }) + line(H([[34, -70, 1], [40, -100], [34, -132, 1]], false));
  b += shape(H([[122, 6], [114, -10], [88, -14], [62, -20], [42, -36], [20, -57], [-14, -72], [-54, -76], [-92, -64], [-116, -36], [-120, -6], [-102, 24, 1], [-114, 46], [-132, 58, 1], [-104, 66], [-78, 58, 1], [-80, 80], [-90, 98, 1], [-54, 88], [-26, 62], [14, 47], [54, 36], [86, 32], [108, 26]]), { sw: C });
  b += shape(H([[-20, -70, 1], [-14, -126], [-40, -184, 1], [-80, -138], [-90, -58, 1], [-56, -46]]), { sw: C });
  b += shape(H([[-34, -72, 1], [-30, -120], [-44, -154, 1], [-68, -122], [-76, -68, 1], [-60, -84, 1], [-50, -60, 1]]));
  b += line(H([[108, -11, 1], [84, 0], [56, 4], [28, 6], [0, -2], [-34, -4], [-70, 6], [-102, 24, 1]], false));
  b += shape(H([[-10, -27, 1], [2, -39], [18, -39], [32, -28], [44, -12, 1], [26, -11], [6, -15]]), { sw: 3 }) + shape(H([[6, -39], [19, -38], [26, -27], [22, -14], [10, -15], [3, -27]]), { fill: '#000', sw: 1 }) + circle(...h([[17, -31]])[0], 5, { sw: .4 });
  b += ink(h([[-14, -25], [2, -41], [20, -41], [46, -11]]), 6.5);
  b += shape(H([[124, 7], [114, 14], [103, 5], [103, -11], [116, -10]]), { fill: '#000' });
  b += line(H([[112, 14, 1], [98, 21], [76, 20], [58, 21], [44, 14, 1]], false));

  // ---------- frente ----------
  // buraco na neve com o ratinho a espreitar
  const T = X(858, 850, -10);
  b += shape(cs(T([[-44, 60, 1], [-46, 10], [-34, -28], [0, -46], [34, -28], [46, 10], [44, 60, 1]])));
  for (const v of [-1, 1]) b += shape(cs(T([[v * 14, -40], [v * 24, -72], [v * 50, -74], [v * 56, -48], [v * 34, -24]]))) + line(cs(T([[v * 27, -40, 1], [v * 31, -58], [v * 45, -58]]), false), 3.2);
  b += shape(cs(T([[-15, 10], [-9, -10], [0, -15], [9, -10], [15, 10], [0, 20]])), { sw: 3.2 });
  for (const v of [-1, 1]) { b += ellipse(...T([v * 21, -12]), 6.5, 8, -10, { fill: '#000', sw: 1 }) + circle(...T([v * 21 + 2, -15]), 2.2, { sw: .3 }); for (const k of [-1, 1]) b += line(poly(T([[v * 24, 8 + k * 4], [v * 50, 6 + k * 9]]), false), 2.6); }
  b += ellipse(...T([0, -10]), 6, 4.6, -10, { fill: '#000', sw: 1 });
  b += shape(cs([[-20, 910, 1], [200, 880], [460, 900], [690, 896], [780, 868], [810, 884, 1], [856, 870], [900, 886, 1], [930, 868], [1020, 880, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  for (const v of [-1, 1]) b += shape(cs(T([[v * 22 - 11, 32], [v * 22, 22], [v * 22 + 11, 32], [v * 22 + 9, 46], [v * 22 - 9, 46]])), { sw: 3.4 });
  // montes de neve levantados no salto e pegadas
  const monte = (x, y, s, q = 1) => shape(cs(X(x, y, 0, s * q, s)([[-90, 0, 1], [-84, -26], [-58, -34], [-44, -20, 1], [-34, -56], [2, -64], [24, -36, 1], [44, -44], [66, -28], [66, -14, 1], [84, -18], [96, 0, 1], [0, 10]])));
  b += monte(292, 900, .7, -1) + monte(160, 900, 1.1);
  b += line(cs([[560, 946, 1], [680, 930], [790, 942, 1]], false)) + line(cs([[60, 940, 1], [150, 928], [230, 938, 1]], false));
  for (const [a, L] of [[-158, 84], [-22, 84], [-112, 78], [-64, 80]]) b += fo(446, 940, a, L, 42, { mid: .8, bend: a < -90 ? .1 : -.1 });
  b += circle(434, 936, 13) + circle(460, 938, 13) + circle(447, 918, 13);
  for (const [x, y, R0, t, k] of [[430, 112, 76, 8, 0], [532, 622, 70, 5, 1], [96, 440, 52, 14, 1], [640, 88, 0, 0, 0]]) if (R0) b += floco(x, y, R0, t, k);
  for (const [x, y, q] of [[330, 86, 11], [560, 80, 13], [600, 164, 9], [330, 214, 10], [196, 500, 9], [410, 700, 11], [600, 740, 9], [944, 250, 11], [640, 130, 8], [790, 580, 9], [470, 520, 9], [240, 60, 9], [930, 90, 12]]) b += circle(x, y, q, { sw: 3.4 });
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= FAMÍLIA NA TOCA (nível 4) =================
/** Campo de madeixas dentro de uma silhueta. dir(x, y) devolve o ângulo do pelo em graus. */
function pelagem(caixa, passo, L, W, dir, o = {}) {
  const [x0, y0, x1, y1] = caixa, l = [], am = (dir((x0 + x1) / 2, (y0 + y1) / 2)) * Math.PI / 180;
  for (let j = 0, y = y0; y <= y1; y += passo, j++) for (let x = x0 + (j % 2) * W * .5; x <= x1; x += W) l.push([x, y]);
  l.sort((a, b) => (b[0] * Math.cos(am) + b[1] * Math.sin(am)) - (a[0] * Math.cos(am) + a[1] * Math.sin(am)));
  return l.map(([x, y]) => { const a = dir(x, y); return fo(x - Math.cos(a * Math.PI / 180) * L * .4, y - Math.sin(a * Math.PI / 180) * L * .4, a, L, W * 1.36, { bend: o.bend ?? .1, mid: o.mid ?? .7, vsw: o.vsw }); }).join('');
}
let brilhos = '';
/** Cabeça de raposa quase de frente. vira desloca os traços do rosto para um lado; cria = proporções de cria. */
function cara(x, y, rot, s, o = {}) {
  const { vira = 0, cria = false, C = 3.6, sw = 2.4, olhar = [0, 0] } = o;
  const T = X(x, y, rot, s);
  const M = (l) => T(l.map(([a, b, c]) => { let u = a, v = b; if (cria) { if (v > 20) v = 20 + (v - 20) * .74; if (v > 60) u *= 1.12; if (b > 196) v += 16; } const q = Math.max(0, 1 - (u / 215) ** 2); return [u + vira * q * (v < -110 ? .15 : 1), v, c]; }));
  const c = (l, z = true) => cs(M(l), z), E = (l, q) => l.map((p) => [p[0] * q, ...p.slice(1)]);
  let r = '';
  // orelhas
  for (const q of [-1, 1]) {
    r += shape(c(E([[-40, -84, 1], [-62, -160], [-122, -244, 1], [-166, -170], [-172, -50, 1], [-110, -40]], q)), { sw: C });
    r += shape(c(E([[-66, -92, 1], [-82, -150], [-119, -204, 1], [-146, -150], [-150, -76, 1], [-128, -104, 1], [-112, -60, 1], [-80, -60, 1]], q)), { sw });
  }
  r += shape(c(mir([[0, -96], [-50, -98], [-112, -80], [-164, -40], [-186, 0], [-204, 26], [-226, 50, 1], [-204, 60], [-184, 60, 1], [-192, 80], [-208, 98, 1], [-180, 102], [-156, 98, 1], [-160, 116], [-170, 134, 1], [-132, 130], [-98, 124], [-64, 144], [-42, 176], [-24, 200], [0, 206]])), { sw: C });
  for (const q of [-1, 1]) {
    r += line(c(E([[-226, 50, 1], [-164, 28], [-110, 36], [-68, 66], [-44, 112], [-25, 158, 1]], q), false), sw);
    const ol = cria ? [[-38, 38, 1], [-46, 6], [-74, -24], [-108, -22], [-130, 12, 1], [-112, 34], [-76, 44]] : [[-38, 38, 1], [-56, 4], [-86, -18], [-114, -14], [-136, 6, 1], [-114, 24], [-78, 36]];
    r += shape(c(E(ol, q)), { sw });
    const [px, py] = M(E([[-84 + olhar[0] * q, 9 + olhar[1]]], q))[0], R = (cria ? 28 : 22) * s;
    r += ellipse(px, py, R * .84, R * 1.05, rot, { fill: '#000', sw: 1 }); brilhos += circle(px + R * .3, py - R * .42, Math.max(2.6, R * .3), { sw: .2 });
    r += ink(M(E(cria ? [[-138, 14], [-112, -24], [-74, -28], [-44, 4], [-36, 38]] : [[-146, 8], [-116, -17], [-85, -22], [-54, 2], [-37, 38]], q)), 11 * s, { start: .3, end: .3 });
  }
  // nariz e boca
  r += shape(c([[-30, 150], [0, 142], [30, 150], [22, 170], [0, 182], [-22, 170]]), { fill: '#000', sw: 1 });
  r += line(c([[0, 180, 1], [0, 190, 1]], false), sw) + line(c([[-30, 184, 1], [-14, 193], [0, 189, 1], [14, 193], [30, 184, 1]], false), sw);
  if (o.testa) r += o.testa(M, c);
  return r;
}

/** Ouriço virado para +x, pousado em y = 0. */
function ourico(x, y, s, q = 1, sw = 2.2) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z);
  let r = shape(k([[-34, -4], [-36, 8], [-14, 8], [-16, -4]]), { sw }) + shape(k([[22, -4], [22, 8], [44, 8], [40, -4]]), { sw });
  r += shape(k([[20, -52, 1], [46, -50], [66, -32], [88, -21], [92, -11], [74, -2], [52, 4], [26, 4, 1]]), { sw: 3 });
  const [ex, ey] = T([57, -29]), [nx, ny] = T([92, -17]); r += circle(ex, ey, 4 * s, { fill: '#000', sw: 1 }) + circle(nx, ny, 5 * s, { fill: '#000', sw: 1 }) + line(k([[64, -11, 1], [72, -8], [82, -12, 1]], false), sw);
  for (const [R, n, L] of [[56, 9, 28], [41, 8, 28], [26, 6, 27], [10, 4, 27]]) for (let i = 0; i < n; i++) { const a = Math.PI * (1.0 + i / (n - 1) * .76), p = T([-10 + Math.cos(a) * R * 1.05, -4 + Math.sin(a) * R]), z = T([-10 + Math.cos(a) * (R + L) * 1.05, -4 + Math.sin(a) * (R + L)]); r += fo(p[0], p[1], Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI, L * s * 1.15, 25 * s, { mid: false, bend: 0, sw }); }
  return r + shape(k([[-64, 4, 1], [-40, -8], [0, -12], [30, -8], [36, 5, 1], [-10, 9]]), { sw }) + shape(k([[26, -40], [25, -54], [37, -58], [45, -46], [38, -36]]), { sw }) + circle(ex, ey, 4 * s, { fill: '#000', sw: 1 });
}
function caracol(x, y, s, q = 1, sw = 2.2) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z), [cx, cy] = T([-6, -30]);
  let r = line(k([[48, -26, 1], [52, -44], [60, -54, 1]], false), sw) + line(k([[42, -26, 1], [42, -44], [46, -56, 1]], false), sw);
  for (const p of [[60, -55], [46, -57]]) r += circle(...T(p), 3.4 * s, { fill: '#000', sw: 1 });
  r += shape(k([[-56, 0, 1], [-34, -12], [16, -14], [30, -28], [46, -32], [58, -22], [52, -8], [30, 0, 1]]), { sw });
  return r + circle(cx, cy, 31 * s, { sw }) + shape(k([[25, -28, 1], [18, -48], [-4, -52], [-24, -36], [-22, -16], [-4, -8], [10, -18], [8, -32], [-4, -36], [-10, -28], [-4, -22, 1], [-6, -28], [-2, -30], [3, -26], [-2, -16], [-14, -20], [-16, -34], [-2, -44], [12, -38], [16, -24], [12, -10, 1], [22, -14]]), { fill: 'none', sw });
}
/** Carriça: corpo redondo, bico fino e cauda empinada. */
function carrica(x, y, s, q = 1, sw = 2.2) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z);
  let r = line(k([[-4, 26, 1], [-2, 42, 1]], false), sw) + line(k([[10, 26, 1], [13, 42, 1]], false), sw);
  for (const [a, b] of [[-58, -58], [-44, -66]]) r += shape(k([[-30, 0, 1], [a - 6, b + 14], [a, b, 1], [a + 14, b + 8], [-18, -12, 1]]), { sw });
  r += shape(k([[44, -32, 1], [70, -34, 1], [44, -22, 1]]), { sw });
  r += shape(k([[48, -28], [38, -46], [18, -50], [0, -36], [-20, -18], [-38, -4], [-30, 18], [-6, 30], [20, 26], [38, 6], [46, -12]]), { sw: 3 });
  r += line(k([[46, -34, 1], [28, -42], [8, -36, 1]], false), sw) + line(k([[44, -16, 1], [24, -10], [16, 8], [20, 26, 1]], false), sw);
  r += shape(k([[4, -20], [-14, -14], [-46, 6, 1], [-20, 14], [2, 10], [12, -6]]), { sw }) + line(k([[-2, -8, 1], [-14, -2], [-32, 5, 1]], false), sw) + line(k([[2, 2, 1], [-10, 6], [-20, 8, 1]], false), sw);
  return r + circle(...T([32, -32]), 4 * s, { fill: '#000', sw: 1 });
}
function besouro(x, y, rot, s, sw = 2.2) {
  const T = X(x, y, rot, s), k = (l, z = true) => cs(T(l), z); let r = '';
  for (const q of [-1, 1]) for (const [a, b, c2] of [[-20, -30, -34], [0, 0, 6], [18, 34, 44]]) r += line(poly(T([[q * 18, a], [q * 38, b], [q * 46, c2]]), false), sw);
  for (const q of [-1, 1]) r += line(k([[q * 5, -44, 1], [q * 14, -58], [q * 24, -60, 1]], false), sw);
  r += shape(k([[-12, -36], [-9, -48], [9, -48], [12, -36], [0, -30]]), { sw }) + shape(k([[-20, -18], [-18, -34], [0, -40], [18, -34], [20, -18], [0, -14]]), { sw });
  r += shape(k([[0, -18], [-24, -14], [-29, 12], [-18, 38], [0, 46], [18, 38], [29, 12], [24, -14]]), { sw: 3 }) + line(poly(T([[0, -17], [0, 46]]), false), sw);
  for (const q of [-1, 1]) r += circle(...T([q * 14, 2]), 6 * s, { sw }) + circle(...T([q * 11, 24]), 5 * s, { sw });
  return r;
}
/** Vara de silva arqueada: folhas em trio e amoras. */
function silva(pts, n, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let ls = '';
  for (let i = 0; i < n; i++) { const [x, y, a] = s[Math.round((i + .6) / n * N)], q = (i % 2 ? 1 : -1) * (o.q ?? 1), A = a * 180 / Math.PI + q * 62, L = o.L ?? 44;
    const px = x + Math.cos(A * Math.PI / 180) * 12, py = y + Math.sin(A * Math.PI / 180) * 12;
    if (i % 3 === 2) { const cx = x + Math.cos(A * Math.PI / 180) * 26, cy = y + Math.sin(A * Math.PI / 180) * 26; ls += line(`M${f(x)} ${f(y)}L${f(cx)} ${f(cy)}`); for (const [u, v] of [[0, -11], [-10, -5], [10, -5], [-9, 6], [9, 6], [0, 13], [0, 1]]) ls += circle(cx + u, cy + v, 7.4); }
    else { ls += line(`M${f(x)} ${f(y)}L${f(px)} ${f(py)}`); for (const [d, k] of [[-62, .82], [62, .82], [0, 1.1]]) ls += fo(px, py, A + d, L * k, L * .62 * k, { bend: .04, veins: o.veins ?? 1, vsw: 1.9 }); } }
  return shape(ribbon(pts, (t) => lerp(o.w ?? 13, 7, t))) + ls;
}

PAG.familia = () => {
  const SW = 2.4, fino = 1.9, C = 3.8, r = rng(31);
  let b = '';
  // ---------- fundo: colinas, troncos ao longe ----------
  b += shape(cs([[-20, 470, 1], [140, 430], [320, 470], [520, 450], [800, 440], [1020, 420, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  const tronco = (x, w, y) => { let t = shape(cs([[x - w / 2, -20, 1], [x - w * .46, 200], [x - w * .5, y - 40], [x - w * .8, y, 1], [x + w * .8, y, 1], [x + w * .52, y - 40], [x + w * .44, 200], [x + w / 2, -20, 1]])); for (let i = 0; i < 6; i++) { const yy = 150 + i * (y - 190) / 6 + r.range(-10, 10), q = i % 2 ? 1 : -1; t += line(cs([[x + q * w * .47, yy, 1], [x + q * w * .15, yy + 5], [x - q * w * .1, yy + 3, 1]], false)) + line(cs([[x + q * w * .47, yy + 9, 1], [x + q * w * .3, yy + 12], [x + q * w * .1, yy + 11, 1]], false), 1.9); } return t; };
  b += circle(244, 326, 182) + tronco(914, 40, 500) + tronco(436, 26, 500);
  b += shape(cs([[-20, 560, 1], [120, 540], [300, 560], [500, 540], [1020, 520, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // ---------- carvalho velho ----------
  const esq = [[508, -20], [512, 120], [504, 240], [474, 340], [420, 430], [350, 510], [280, 590], [240, 660]];
  const dir = [[800, -20], [792, 120], [802, 240], [836, 340], [886, 420], [950, 490], [1020, 560], [1060, 640]];
  const arvore = cs([...esq, [500, 760], [800, 760], ...dir.slice().reverse()].map((p, i, l) => i === 0 || i === l.length - 1 ? [...p, 1] : p));
  let casca = '';
  const Q = rede(esq, dir);
  for (let i = 1; i < 11; i++) { const v = i / 11; casca += line(spline(Array.from({ length: 12 }, (_, k) => Q(k / 11, v + Math.sin(k * 1.3 + i * 2.1) * .018)))); }
  for (let i = 0; i < 10; i++) for (let k = 0; k < 7; k++) { const u = .07 + (k + r() * .5) / 8 * .78, w = (j, e) => { const q = u * 11; return Q(u + e, j / 11 + (j > 0 && j < 11 ? Math.sin(q * 1.3 + j * 2.1) * .018 : 0)); }; const p = w(i, 0), z = w(i + 1, r.range(-.02, .03)); casca += line(`M${f(p[0])} ${f(p[1])}Q${f((p[0] + z[0]) / 2)} ${f(Math.max(p[1], z[1]) + 12)} ${f(z[0])} ${f(z[1])}`, fino); }
  for (const [u, v, a, c] of [[.16, .3, 26, 40], [.3, .68, 24, 36]]) { const [x, y] = Q(u, v); casca += ellipse(x, y, a + 9, c + 11, -6) + ellipse(x, y, a, c, -6) + ellipse(x + 2, y + 2, a * .6, c * .62, -6); }
  b += inside(arvore, casca, { sw: C });
  // toca
  const toca = cs([[540, 720, 1], [536, 600], [580, 500], [680, 450], [780, 496], [828, 600], [828, 720, 1]]);
  b += inside(toca, [0].map((k) => shape(cs([[566 + k * 26, 740, 1], [562 + k * 28, 610], [600 + k * 24, 530 + k * 26], [680, 490 + k * 30], [764 - k * 24, 528 + k * 26], [800 - k * 28, 610], [798 - k * 26, 740, 1]]))).join(''), { sw: 3 });
  // raízes: duas laterais e uma grande em arco por cima da entrada
  const raiz = (pts, w, ks = [-.2, .18]) => inside(ribbon(pts, w), ks.map((k) => line(spline(sample(pts, 5).map(([x, y, an], i, l) => { const h = w(i / (l.length - 1)) * k + Math.sin(i * 1.1) * 1.5; return [x - Math.sin(an) * h, y + Math.cos(an) * h]; })), fino)).join(''), { sw: 3.2 });
  b += raiz([[546, 540], [500, 590], [462, 640], [420, 730], [360, 790]], (t) => lerp(50, 26, t));
  b += raiz([[830, 530], [870, 580], [900, 640], [950, 712], [1020, 750]], (t) => lerp(50, 30, t));
  b += raiz([[452, 800], [506, 716], [520, 600], [566, 494], [680, 442], [794, 494], [842, 600], [852, 716], [908, 800]], (t) => 48 + 12 * Math.cos(t * Math.PI * 2), [-.24, 0, .24]);
  b += besouro(756, 376, 24, .74) + caracol(660, 420, .74, -1);
  for (const [x, y, w] of [[812, 312, 27], [822, 350, 36], [842, 392, 31]]) b += shape(`M${x - w} ${y}A${w} ${f(w * .74)} 0 0 1 ${x + w} ${y}Q${x} ${y + 11} ${x - w} ${y}Z`) + line(`M${f(x - w * .62)} ${y + 3}A${f(w * .62)} ${f(w * .42)} 0 0 1 ${f(x + w * .62)} ${y + 3}`, fino);
  b += ramada([[452, 640], [508, 470], [548, 330], [532, 190], [560, 60]], 9, 19, 44, 32, { veins: 0 });
  b += silva([[1000, 740], [972, 620], [926, 530], [862, 486]], 7, { L: 46 }) + silva([[1000, 560], [960, 440], [900, 372]], 5, { L: 42, q: -1 });
  b += feto([[428, 800], [420, 700], [436, 610], [420, 520]], 52, 9, { w: 17 }) + feto([[66, 760], [44, 640], [56, 540], [96, 470]], 54, 9, { w: 17 });

  // ---------- cria na toca ----------
  b += shape(cs([[596, 760, 1], [600, 670], [640, 620], [700, 616], [750, 660], [764, 760, 1]]), { sw: 3.2 });
  b += cara(690, 592, 7, .43, { cria: true, C: 3.2, olhar: [-3, 6] });
  b += fo(660, 650, 100, 46, 30, { mid: .7 }) + fo(690, 654, 88, 54, 32, { mid: .7 }) + fo(718, 650, 76, 46, 30, { mid: .7 });
  // chão
  b += shape(cs([[-20, 760, 1], [100, 730], [300, 740], [480, 716], [600, 700], [760, 704], [900, 730], [1020, 720, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  for (const x of [650, 734]) { b += shape(cs([[x - 20, 712], [x - 18, 694], [x, 686], [x + 18, 694], [x + 20, 712], [x, 720]]), { sw: 3 }) + line(`M${x - 6} 706V717M${x + 6} 706V717`, fino); }

  // ---------- mãe ----------
  const c = (l, z = true) => cs(l, z), fora = b, luz = brilhos; b = ''; brilhos = '';
  const cauda = [[126, 770], [136, 840], [214, 884], [330, 890], [430, 866], [500, 818], [524, 756]];
  const torso = c([[214, 400], [178, 470], [140, 560], [112, 660], [106, 750], [136, 815], [250, 830], [360, 800], [424, 700], [440, 600], [434, 520], [404, 440], [370, 390]]);
  b += shape(c([[376, 600], [398, 650], [398, 720], [396, 780], [392, 812], [404, 826], [438, 828], [450, 814], [442, 792], [434, 740], [432, 660], [420, 600]]), { sw: C });
  b += inside(torso, pelagem([100, 400, 330, 830], 42, 74, 40, (x, y) => 118 - (y - 400) * .06 + (x - 200) * .1), { sw: C });
  b += shape(c([[300, 540], [326, 650], [334, 730], [330, 790], [324, 818], [336, 834], [378, 836], [394, 822], [384, 794], [380, 740], [392, 650], [420, 560], [380, 500], [330, 490]]), { sw: C });
  b += line(poly([[330, 700], [340, 684], [350, 712], [360, 684], [370, 712], [383, 690]], false)) + line(poly([[399, 706], [408, 690], [416, 714], [425, 692], [433, 708]], false));
  // coxa e pé
  const coxa = c([[150, 640], [204, 606], [266, 618], [306, 672], [316, 740], [298, 800], [240, 830], [150, 826], [112, 770], [116, 700]]);
  b += shape(c([[230, 806], [296, 800], [340, 812], [352, 830], [330, 844], [240, 846], [206, 832]]), { sw: C });
  // peitoral
  let gola = '';
  for (const [y, n, w, L] of [[560, 3, 34, 86], [520, 4, 36, 84], [478, 5, 34, 80], [440, 5, 32, 76]]) for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2; gola += fo(350 + u * w + (560 - y) * -.12, y, 90 - u * 11, L, w * 1.4, { mid: .7, bend: u * .04, vsw: fino }); }
  b += gola;
  // cauda: madeixas em filas e ponta branca
  const larg = (t) => (34 + 78 * Math.sin(Math.PI * Math.pow(t, .75))) * (1 - Math.pow(t, 7)) + 1, eixo = sample(cauda, 20);
  let q = '';
  for (let k = 7; k >= 0; k--) { const t = .05 + k * .08, [x, y, a] = eixo[Math.round(t * (eixo.length - 1))], n = 3 + k % 2, W = larg(t + .06) * 1.02; for (let i = 0; i < n; i++) { const v = (i + .5) / n - .5; q += fo(x - Math.sin(a) * v * W, y + Math.cos(a) * v * W, a * 180 / Math.PI + v * 14, 62, W / n * 1.4, { bend: -.08, mid: .7, vsw: fino }); } }
  b += inside(ribbon(cauda, larg, 8), q, { sw: C });
  // coxa com medalhão
  let md = '';
  for (let i = 0; i < 9; i++) md += fo(212, 716, i * 40 + 10, 78, 44, { mid: .8, bend: .06, vsw: fino });
  md += place(flower([[9, 44, 26], [6, 27, 24]], 9, { rot: 12 }), 212, 716);
  b += inside(coxa, line(c([[150, 660], [204, 626], [256, 636], [290, 682], [298, 740], [284, 786], [236, 812], [152, 808], [126, 764], [132, 704]])) + md, { sw: C });
  // cabeça
  const testa = (M, c2) => { let t = ''; const F = (x, y, a, L, W) => { const [p, z] = M([[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]]); return fo(p[0], p[1], Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI, Math.hypot(z[0] - p[0], z[1] - p[1]), W, { mid: false, bend: 0 }); }; const R = Math.PI / 180;
    t += F(0, 22, -148 * R, 62, 17) + F(0, 22, -32 * R, 62, 17) + F(0, 22, -118 * R, 88, 20) + F(0, 22, -62 * R, 88, 20) + F(0, 24, -90 * R, 106, 23) + F(0, 34, 90 * R, 62, 17); return t + circle(...M([[0, 28]])[0], 7.5); };
  b += cara(300, 330, 6, .62, { vira: 26, C, olhar: [7, 7], testa });
  brilhos = brilhos.replace(/^/, `<g transform="translate(-40 80) scale(.9)">`) + '</g>' + luz;
  b = fora + `<g transform="translate(-40 80) scale(.9)" stroke-width="${f(SW / .9)}">${b}</g>`;

  // ---------- cria a brincar com a cauda da mãe ----------
  const meia2 = (T, l) => line(poly(T(l), false));
  {
    const T = X(560, 866, 0, -1.12, 1.12), k = (l, z = true) => cs(T(l), z), S = { sw: 3.2 };
    const tl = T([[-50, -10], [-92, 2], [-116, -34], [-100, -84]]), lt = (t) => (22 + 36 * Math.sin(Math.PI * Math.pow(t, .8))) * (1 - t ** 7) + 1;
    b += inside(ribbon(tl, lt, 8), line(pelo(T([[-144, -56], [-120, -42], [-96, -50], [-80, -46]]), 14, 18, r)) + line(spline(T([[-60, 24], [-72, 0], [-66, -30]]))) + line(spline(T([[-88, 26], [-94, 0], [-80, -24]]))), S);
    b += shape(k([[-14, -122], [-42, -94], [-66, -54], [-76, -16], [-62, 6], [-30, 9], [14, 6], [44, -30], [52, -70], [46, -108], [20, -126]]), S);
    b += shape(k([[12, -84], [24, -44], [27, -8], [25, 4], [32, 10], [50, 9], [54, 1], [46, -12], [47, -50], [50, -84]]), S) + meia2(T, [[26, -36], [32, -46], [37, -32], [42, -44], [47, -36]]);
    b += shape(k([[30, -98], [58, -72], [80, -74], [98, -88], [112, -86], [112, -70], [94, -54], [64, -44], [30, -58]]), S) + meia2(T, [[74, -74], [80, -66], [72, -60], [80, -54], [78, -48]]);
    b += shape(k([[-14, -4], [16, -8], [34, -2], [36, 7], [22, 11], [-14, 11]]), S);
    b += line(k([[-44, -66, 1], [-16, -68], [10, -52], [18, -28], [10, -6, 1]], false), 3.2) + fo(...T([-46, -14]), -62, 44, 24, { mid: .7 }) + fo(...T([-36, -10]), -96, 48, 24, { mid: .7 }) + fo(...T([-24, -10]), -130, 42, 24, { mid: .7 });
    for (const [x, y, a] of [[8, -104, 80], [44, -104, 104], [26, -104, 92]]) b += fo(...T([x, y]), a, 48, 28, { mid: .7 });
    b += cara(530, 704, -10, .38, { cria: true, C: 3.2, vira: -34, olhar: [-8, 0] });
  }
  // ---------- cria em vénia de brincadeira ----------
  {
    const T = X(804, 892, 0, -1.1, 1.1), k = (l, z = true) => cs(T(l), z), S = { sw: 3.2 };
    const pt = (d, e) => k([[-104, -124], [-116, -90], [-102, -62], [-114, -36], [-106, -14], [-104, 2], [-92, 7], [-68, 6], [-64, -4], [-80, -14], [-86, -34], [-66, -54], [-40, -70], [-28, -98], [-50, -132]].map(([a, z]) => [a + d, (d ? Math.max(z, -88) : z) + e]));
    const tl = T([[-92, -126], [-124, -164], [-124, -214], [-88, -248]]), lt = (t) => (20 + 42 * Math.sin(Math.PI * Math.pow(t, .8))) * (1 - t ** 7) + 1;
    b += inside(ribbon(tl, lt, 8), line(pelo(T([[-160, -206], [-130, -196], [-110, -204], [-84, -194]]), 14, 18, r)) + line(spline(T([[-150, -168], [-124, -158], [-96, -170]]))) + line(spline(T([[-134, -140], [-112, -140], [-92, -154]]))), S);
    b += shape(pt(32, -8), S) + shape(k([[34, -50], [70, -30], [116, -28], [138, -20], [142, -10], [126, -4], [60, -6]]), S);
    b += union([k([[-106, -112], [-90, -140], [-54, -140], [-8, -114], [40, -88], [78, -64], [70, -20], [34, -14], [-8, -40], [-44, -60]]), pt(0, 0)], 3);
    b += line(k([[-52, -130, 1], [-30, -108], [-28, -84], [-42, -66, 1]], false));
    for (const [x, y, a] of [[-60, -112, 26], [-28, -98, 28], [4, -80, 30]]) b += fo(...T([x, y]), 180 - a, 46, 26, { mid: .7 });
    b += meia2(T, [[-108, -44], [-102, -30], [-96, -44], [-90, -32], [-84, -40]]);
    b += shape(k([[16, -46], [52, -22], [98, -18], [122, -12], [127, 0], [112, 8], [50, 7], [12, -2]]), S) + meia2(T, [[74, -20], [82, -12], [74, -6], [82, 0], [76, 8]]) + line(k([[112, -4, 1], [120, -5], [126, -4, 1]], false));
    b += cara(716, 812, 12, .39, { cria: true, C: 3.2, vira: -24, olhar: [-8, 2] });
  }

  // ---------- copa ----------
  const O = { car: true, vsw: fino };
  b += ramada([[14, 66], [130, 92], [260, 76], [410, 120]], 22, 12, 88, 0, O);
  for (const [x, y, a] of [[196, 116, 8], [226, 114, -12], [330, 118, 6]]) b += bolota(x, y + 12, a, .62);
  b += ramada([[990, 190], [900, 176], [820, 130], [770, 60]], 20, 9, 80, 0, O) + carrica(898, 134, .92, -1);

  // ---------- primeiro plano ----------
  b += feto([[40, 990], [44, 930], [36, 880]], 34, 5, { w: 15 });
  b += cogumelo(938, 954, .6, { dots: 3, rot: 4 }) + cogumelo(884, 962, .44, { dots: 0, rot: -8 });
  b += ourico(462, 944, .95, 1);
  const G = [[106, 958, 'silvestre', 30, [190, 240, 300], 40], [186, 962, 'malmequer', 34, [200, 250, 300], 44], [270, 958, 'silvestre', 32, [200, 250, 300, 340], 42], [342, 962, 'malmequer', 28, [200, 260, 320], 38], [610, 948, 'peonia', 40, [235, 285, 335], 50], [680, 962, 'malmequer', 30, [200, 260, 320], 40], [750, 958, 'silvestre', 34, [200, 250, 300, 340], 44], [822, 964, 'malmequer', 26, [200, 260, 320], 38], [400, 968, 'silvestre', 22, [200, 250, 300], 30]];
  for (const [x, y, t, R, an, L] of G) b += leque(x, y, an, R + L * .8, L * .72, { veins: 1, vsw: fino });
  for (const [x, y, t, R] of G) b += flor[t](x, y, R, r.range(0, 70));
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};
/**
 * Passagem final de tinta: as lascas que sobram entre contornos (menos de ~60 unidades², impossíveis de pintar)
 * são cheias a preto, como faz a tinta quando junta num canto apertado. Usa as mesmas regras da app.
 */
async function entintar(svg, b, min = 215) {
  const p = await b.newPage();
  const d = await p.evaluate(async ([svg, min]) => {
    const N = 2048, img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('SVG inválido')); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
    const D = x.getImageData(0, 0, N, N).data, v = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) if ((235 - (D[i * 4] * .299 + D[i * 4 + 1] * .587 + D[i * 4 + 2] * .114)) * 255 / 175 > 100) v[i] = 1;
    let out = '';
    for (let i = 0; i < N * N; i++) {
      if (v[i]) continue;
      const st = [i], px = []; let n = 0; v[i] = 1;
      while (st.length) { const q = st.pop(), X = q % N; if (n++ < min) px.push(q);
        for (const [k, ok] of [[q - 1, X > 0], [q + 1, X < N - 1], [q - N, q >= N], [q + N, q < N * N - N]]) if (ok && !v[k]) { v[k] = 1; st.push(k); } }
      if (n >= min) continue;
      const rows = {}; for (const q of px) { const y = Math.floor(q / N), X = q % N; (rows[y] ??= []).push(X); }
      for (const y in rows) { const l = rows[y].sort((a, b) => a - b); let a = l[0]; l.forEach((X, j) => { if (l[j + 1] !== X + 1) { out += `M${(a * 1000 / N).toFixed(1)} ${((+y + .5) * 1000 / N).toFixed(1)}H${((X + 1) * 1000 / N).toFixed(1)}`; a = l[j + 1]; } }); }
    }
    return out;
  }, [svg, min]);
  await p.close();
  return svg.replace('</g></svg>', `<path d="${d}" stroke-width="1"/></g></svg>`);
}

const quer = process.argv.slice(2), nav = await createRequire(new URL('../verificar.mjs', import.meta.url))('playwright').chromium.launch();
for (const k of Object.keys(PAG)) if (!quer.length || quer.includes(k)) {
  brilhos = '';
  const svg = await entintar(PAG[k](), nav);
  save('raposas-' + k, svg.replace('</g></svg>', brilhos + '</g></svg>')); // brilho dos olhos por cima da tinta
}
await nav.close();
