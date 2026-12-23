// Tema FLORESTA: raposa (1), coruja (2), veado (3), urso (4).
// Uso: node ferramentas/paginas/floresta.mjs [raposa|coruja|veado|urso ...]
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

/** Grupo com escala que mantém a espessura do traço. */
const grupo = (body, x, y, s, sw) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-width="${f(sw / s)}">${body}</g>`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

const PAG = {};

// ================= RAPOSA (nível 1) =================
PAG.raposa = () => {
  const SW = 5.5, r = rng(4);
  let fundo = '', b = '', frente = '';
  // lua, colinas e plantas de trás
  fundo += circle(590, 400, 300);
  fundo += shape(cs([[-20, 560, 1], [120, 520], [300, 530], [470, 580], [700, 560], [860, 520], [1020, 535, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  fundo += line(cs([[-20, 700, 1], [60, 690], [160, 710]], false)) + line(cs([[1020, 680, 1], [930, 670], [840, 700]], false));
  fundo += fo(270, 610, -128, 330, 116, { bend: -.1 }) + fo(270, 610, -98, 400, 130, { bend: -.08 });
  fundo += cogumelo(893, 552, 1.2, { rot: 9, dots: 3 });
  // --- raposa ---
  // corpo: garupa redonda, dorso com ligeira quebra na espádua
  b += shape(cs([[250, 560], [330, 440], [430, 365], [530, 336], [650, 318], [770, 352], [862, 440], [904, 550], [914, 660], [830, 780], [600, 800], [360, 800], [250, 720]]));
  b += line(pelo([[545, 336], [600, 420], [622, 520], [618, 600]], 34, 84, r));
  // coxa
  b += shape(cs([[610, 850, 1], [588, 760], [604, 670], [668, 588], [756, 562], [846, 600], [902, 690], [890, 800, 1]]));
  // cauda
  const cauda = cs([[914, 640, 1], [872, 714], [770, 754], [640, 754], [500, 744], [360, 752], [250, 748], [160, 712], [100, 655], [58, 560, 1], [34, 640], [36, 696, 1], [14, 676, 1], [34, 780], [84, 846, 1], [50, 842, 1], [120, 898], [250, 932], [420, 946], [600, 944], [760, 916], [872, 850], [922, 750]]);
  b += inside(cauda, line(pelo([[240, 738], [296, 800], [326, 870], [330, 990]], 40, 74, r)));
  b += line(cs([[748, 806, 1], [660, 838], [560, 848]], false)) + line(cs([[804, 850, 1], [730, 880], [650, 892]], false));
  // pata da frente
  b += shape(cs([[420, 640], [510, 668], [600, 704], [640, 746], [620, 790], [548, 800], [470, 786], [400, 760]]));
  b += line(cs([[632, 754], [604, 752], [586, 762]], false)) + line(cs([[606, 794], [586, 782], [566, 784]], false));
  // cabeça
  const h = X(338, 566, 17, 1.0);
  const half = [[0, -98], [-52, -110, 1], [-84, -180], [-148, -246, 1], [-182, -160], [-180, -66], [-206, -4], [-246, 52, 1], [-196, 62, 1], [-206, 110, 1], [-148, 106], [-92, 132], [-54, 174], [-30, 206], [0, 217]];
  b += shape(cs(h(mir(half))));
  for (const q of [1, -1]) {
    const m = (l) => h(l.map((p) => [p[0] * q, ...p.slice(1)]));
    b += shape(cs(m([[-84, -120, 1], [-106, -165], [-141, -205, 1], [-161, -150], [-160, -78, 1], [-136, -108, 1], [-118, -66, 1], [-108, -112, 1]])));
    b += line(cs(m([[-226, 30, 1], [-160, 26], [-98, 50], [-54, 92], [-33, 148, 1]]), false));
    b += ink(m([[-138, -16], [-118, 10], [-90, 21], [-58, 14]]), 11, { start: .3, end: .3 });
    b += ink(m([[-124, 4], [-140, 18]]), 7, { start: .9 }) + ink(m([[-106, 15], [-114, 34]]), 7, { start: .9 });
  }
  b += shape(cs(h([[-34, 148], [0, 139], [34, 148], [27, 172], [0, 188], [-27, 172]])), { fill: '#000' });
  b += carvalho(690, 420, -38, 1.15);
  // folhas a cair e folhas à frente
  frente += fo(84, 100, 34, 170, 90) + carvalho(480, 150, 128, 1.05) + fo(850, 95, 112, 170, 84, { bend: -.12 });
  frente += fo(310, 945, -168, 230, 116) + carvalho(600, 912, 3, 1.3) + fo(940, 790, 128, 180, 100);
  const m = rr(30, 30, 940, 940, 46);
  return page(inside(m, fundo + grupo(b, 72, 44, .92, SW) + frente), SW);
};

// ================= CORUJA (nível 2) =================
/** Pena: base, ângulo, comprimento, largura; raq = raque central, gota = olho decorativo. */
function pena(x, y, ang, len, wid, o = {}) {
  const g = X(x, y, ang), w = wid / 2, b = (o.bend ?? 0) * len, q = o.bico ?? .5;
  let r = shape(cs(g([[0, -w * .55], [len * .35, -w * .95 + b * .7], [len * .72, -w * .95 + b * .8], [len * (1 - .08 * q), -w * .42 + b * .3], [len, 0, q > .7 ? 1 : 0], [len * (1 - .08 * q), w * .42 + b * .3], [len * .72, w * .95 + b * .8], [len * .35, w * .95 + b * .7], [0, w * .55]])), o);
  if (o.raq) r += line(cs(g([[len * .1, b * .3], [len * .5, b * .85], [len * o.raq, b * .5]]), false), o.vsw);
  if (o.gota) r += shape(cs(g([[len * .5, 0, 1], [len * .68, -w * .34], [len * .82, 0], [len * .68, w * .34]])), o);
  return r;
}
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
PAG.coruja = () => {
  const SW = 4.2, r = rng(11), fino = 3;
  let b = '';
  // céu
  b += circle(520, 400, 330);
  for (const [x, y, a, c] of [[270, 330, 34, 27], [300, 520, 22, 18], [765, 270, 26, 22], [790, 500, 36, 28], [235, 430, 13, 11]]) b += ellipse(x, y, a, c, -20);
  for (const [x, y, R, t] of [[96, 100, 26, 10], [172, 208, 15, -8], [90, 330, 17, 20], [890, 110, 28, -12], [912, 262, 15, 12], [780, 78, 14, 0], [205, 90, 13, 30]]) b += estrela(x, y, R, t);
  // nuvens
  const nuvem = (x, y, s, q) => shape(cs(X(x, y, 0, s * q, s)([[-150, 0, 1], [-128, -26], [-92, -26, 1], [-74, -62], [-28, -62], [-14, -36, 1], [18, -56], [54, -40], [60, -20, 1], [96, -30], [128, -14], [140, 0, 1]])));
  b += nuvem(850, 420, .95, 1) + nuvem(140, 560, .95, -1) + nuvem(800, 640, .7, -1);
  // colinas e pinheiros
  b += shape(cs([[-20, 830, 1], [200, 770], [420, 830], [640, 790], [850, 750], [1020, 790, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(cs([[-20, 900, 1], [180, 880], [420, 915], [700, 880], [1020, 905, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += pinheiro(330, 952, 100, 78, 3) + pinheiro(712, 956, 92, 74, 3) + pinheiro(882, 950, 104, 80, 3) + pinheiro(798, 962, 122, 92, 3);

  // --- coruja ---
  // cauda
  for (const [a, l] of [[112, 300], [70, 300], [102, 325], [79, 325], [91, 340]]) b += pena(500, 610, a, l, 74, { raq: .9, bico: .3 });
  // corpo
  const corpo = cs([[500, 330], [380, 370], [322, 470], [310, 600], [345, 720], [420, 800], [500, 822], [580, 800], [655, 720], [690, 600], [678, 470], [620, 370]]);
  let peito = '';
  for (let k = 8; k >= 0; k--) {
    const y = 372 + k * 48, n = 6;
    for (let i = -n / 2; i <= n / 2; i++) {
      const u = i + (k % 2 ? .5 : 0), x = 500 + u * 62;
      peito += pena(x, y - 26, 90 - u * 3, 84, 66, { bico: 1, gota: k % 2 === 0 && k > 1 });
    }
  }
  b += inside(corpo, peito);
  // asas
  for (const q of [-1, 1]) {
    const m = (l) => l.map((p) => [500 + p[0] * q, ...p.slice(1)]);
    const pe = (x, y, a, l, w, o) => { const c = (90 - a) * q + 90; return pena(500 + x * q, y, 180 - c, l, w, { ...o, bend: (o.bend ?? 0) * -q }); };
    // rémiges: da mais comprida (fora) para a mais curta (dentro)
    const R = [[212, 520, 98, 380], [196, 520, 104, 346], [178, 515, 110, 306], [158, 510, 115, 262], [140, 500, 119, 214]];
    R.forEach(([x, y, a, l], i) => { b += pe(x, y, a, l, 70, { raq: i > 2 ? .9 : 0, bend: -.05, bico: .6 }); });
    const ombro = cs(m([[96, 352], [150, 356], [206, 402], [240, 480], [250, 570], [246, 630], [226, 684], [216, 700, 1], [36, 700, 1], [36, 560, 1], [60, 440], [70, 400]]));
    let cob = '';
    for (let k = 4; k >= 0; k--) for (let i = 0; i < 5; i++) if (k < 4 || i < 4) cob += pe(86 + i * 42 + (k % 2) * 22 + k * 5, 346 + k * 52 + i * 4, 92, 86, 49, { bico: .5 });
    b += inside(ombro, cob, { fill: 'none', extra: 'stroke="none"' });
    b += line(cs(m([[96, 352, 1], [150, 356], [206, 402], [240, 480], [250, 570], [247, 622], [242, 645, 1]]), false));
  }
  // cabeça, ligeiramente inclinada
  const h = X(500, 312, -7, 1.02);
  const H = (l, q = 1) => h(l.map((p) => [p[0] * q, ...p.slice(1)]));
  b += shape(cs(h(mir([[0, -112], [-50, -118], [-104, -150], [-186, -238, 1], [-172, -150], [-176, -70], [-186, 10], [-166, 84], [-104, 136], [0, 156]]))));
  // testa: penas em escama
  let testa = '';
  for (let k = 3; k >= 0; k--) for (let i = -k; i <= k; i += 2) testa += (() => { const [x, y] = h([[i * 17, -128 + (3 - k) * 32]])[0]; return pena(x, y, 83, 54, 38, { bico: .9 }); })();
  b += testa;
  // disco facial
  for (const q of [1, -1]) {
    const disco = cs(H([[0, 6, 1], [-40, -62], [-100, -82], [-152, -36], [-154, 40], [-108, 100], [-50, 122], [-14, 128], [0, 128, 1]], q));
    let raios = '';
    for (let i = 0; i < 15; i++) { const a = i / 15 * 360, [x, y] = H([[-76, 4]], q)[0]; raios += pena(x, y, a, 132, 46, { bico: .9 }); }
    b += inside(disco, raios);
    const [ex, ey] = H([[-76, 4]], q)[0];
    b += circle(ex, ey, 60) + circle(ex, ey, 46) + circle(ex, ey, 26, { fill: '#000' }) + circle(ex + 9, ey - 10, 8, { sw: 1 });
    // sobrancelha até à orelha
    b += shape(cs(H([[0, 34, 1], [-22, -24], [-72, -62], [-128, -70], [-160, -122], [-178, -204, 1], [-118, -128], [-62, -88], [-18, -44], [0, -20, 1]], q)));
    b += line(cs(H([[-20, -14, 1], [-62, -72], [-118, -96], [-152, -140]], q), false));
  }
  // bico
  b += shape(cs(H([[0, 4], [-20, 24], [-22, 52], [0, 92, 1], [22, 52], [20, 24]]))) + line(cs(H([[-18, 40], [0, 34], [18, 40]]), false));

  // ramo
  const ramo = [ribbon([[-40, 838], [160, 822], [340, 838], [540, 826], [760, 806], [1040, 742]], (t) => 62 - t * 16), ribbon([[690, 812], [770, 752], [840, 700], [880, 640]], (t) => 34 - t * 20), ribbon([[230, 830], [196, 878], [150, 900]], (t) => 30 - t * 18)];
  b += union(ramo, SW);
  b += line(cs([[60, 826, 1], [130, 818], [190, 822]], false)) + line(cs([[90, 846, 1], [180, 838], [260, 846]], false)) + line(cs([[640, 826, 1], [720, 816], [800, 806]], false)) + line(cs([[850, 784, 1], [900, 772], [950, 764]], false)) + ellipse(318, 836, 20, 10, 4) + line(cs([[480, 838, 1], [540, 838], [590, 834]], false));
  // folhas e bolotas
  b += carvalho(872, 660, -96, .95, { veins: 1, vsw: fino }) + carvalho(862, 684, -44, .72, { veins: 1, vsw: fino }) + carvalho(800, 730, -140, .7, { veins: 1, vsw: fino });
  b += carvalho(160, 896, 172, .66, { veins: 1, vsw: fino }) + fo(168, 896, 96, 58, 30, { bend: .1, mid: false }) + bolota(222, 872, 10, .9) + bolota(268, 868, -14, .85);
  b += carvalho(78, 820, -62, .9, { pe: 8, veins: 1, vsw: fino }) + carvalho(112, 814, -22, .72, { pe: 6, veins: 1, vsw: fino }) + bolota(740, 846, -6, .95);
  // patas
  for (const [cx, cy, q] of [[438, 808, -1], [566, 802, 1]]) {
    for (const [dx, a, L] of [[-26, 104, 58], [26, 76, 58], [0, 90, 66]]) {
      const g = X(cx + dx, cy - 6, a);
      b += shape(cs(g([[L * .74, -9], [L * 1.1, -8], [L * 1.38, 2, 1], [L * 1.05, 10], [L * .74, 9]])), { fill: '#000' });
      b += shape(cs(g([[-14, 0], [0, -17], [L * .5, -16], [L * .86, -11], [L * .92, 0], [L * .86, 11], [L * .5, 16], [0, 17]])));
      b += line(cs(g([[L * .5, -14], [L * .56, 0], [L * .5, 14]]), false), fino);
    }
    b += pena(cx - 24, cy - 52, 96, 52, 40, { bico: 1 }) + pena(cx + 24, cy - 52, 84, 52, 40, { bico: 1 }) + pena(cx, cy - 56, 90, 60, 42, { bico: 1 });
  }
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= VEADO (nível 3) =================
const flor = {
  silvestre: (x, y, R, rot = 0) => place(flower([[5, R, R * 1.15]], R * .3, { notch: .14, rot }) + [...Array(5)].map((_, i) => { const a = (i * 72 + rot) * Math.PI / 180; return line(`M${f(Math.cos(a) * R * .38)} ${f(Math.sin(a) * R * .38)}L${f(Math.cos(a) * R * .6)} ${f(Math.sin(a) * R * .6)}`); }).join('') + (R > 44 ? circle(0, 0, R * .13) : ''), x, y),
  malmequer: (x, y, R, rot = 0, n = 11) => place(flower([[n, R, R * .52]], R * .33, { rot }) + (R > 44 ? circle(0, 0, R * .16) : ''), x, y),
  peonia: (x, y, R, rot = 0) => place(flower([[7, R, R * .95], [6, R * .74, R * .78], [5, R * .48, R * .56]], R * .15, { notch: .08, rot }), x, y),
};
/** Folhas em leque à volta de um ponto (desenhar antes da flor). */
const leque = (x, y, angs, len, wid, o = {}) => angs.map((a, i) => fo(x, y, a, len * (1 - (i % 2) * .16), wid, { bend: i % 2 ? .1 : -.1, ...o })).join('');
/** Fronde de feto: folíolos fechados aos pares ao longo de uma curva. */
function feto(pts, L, n, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let r = line(spline(pts), o.sw), ls = '';
  for (let i = n - 1; i >= 0; i--) { const t = (i + .6) / (n + .4), [x, y, a] = s[Math.round(t * N)], l = L * Math.min(1, .45 + t * 2.4) * Math.pow(1 - t, .62) + 7, A = a * 180 / Math.PI;
    for (const q of [1, -1]) ls += fo(x, y, A + q * lerp(74, 48, t), l, Math.max(10, Math.min(l * .5, o.w ?? 18)), { bend: -q * .1, mid: o.mid ?? false, sw: o.sw }); }
  const [x, y, a] = s[N]; return ls + r + fo(x, y, a * 180 / Math.PI, o.ponta ?? 26, 15, { mid: false, bend: 0, sw: o.sw });
}
/** Passarinho pousado, virado para +x. Patas em 0,30. */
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
/** Passarinho a voar para +x, asas erguidas. */
function voo(x, y, s, o = {}) {
  const g = X(x, y, o.rot ?? 0, s * (o.flip ? -1 : 1), s), c = (l, z = true) => cs(g(l), z), w = { sw: o.sw };
  const pn = (px, py, a, L, W, bico) => { const p = X(px, py, a), w = W / 2; return shape(cs(g(p([[0, -w * .4], [L * .5, -w], [L * .85, -w * .75], [L, 0, bico], [L * .85, w * .75], [L * .5, w], [0, w * .4]]))), w0); }, w0 = w;
  const asa = (dx, giro, k) => [[-158, 74], [-140, 94], [-122, 110], [-104, 120]].map(([a, L]) => pn(dx, -10, a + giro, L * k, 31, 1)).join('') + [[-152, 46], [-126, 54], [-100, 54]].map(([a, L]) => pn(dx, -4, a + giro, L * k, 29, 0)).join('');
  let r = asa(20, 34, .92);
  r += shape(c([[-40, -4, 1], [-104, -22, 1], [-92, -2, 1], [-108, 14, 1], [-38, 12, 1]]), w);
  r += shape(c([[54, -14, 1], [72, -6, 1], [54, -2, 1]]), w);
  r += shape(c([[55, -8], [46, -24], [28, -28], [4, -22], [-24, -10], [-50, 0, 1], [-28, 16], [2, 22], [30, 16], [50, 4]]), w) + line(c([[53, 0, 1], [34, 2], [8, 8], [-14, 19]], false), o.sw);
  r += asa(-2, 0, 1);
  const [ex, ey] = g([39, -13]); return r + circle(ex, ey, 4.6 * s, { fill: '#000', sw: 1 });
}
/** Madeixa de pelo: gota curva com bico. */
const madeixa = (x, y, a, len, w, bend, o = {}) => fo(x, y, a, len, w, { bend, mid: o.mid ?? false, ...o });

PAG.veado = () => {
  const SW = 3, fino = 2.3, r = rng(21);
  let b = '';
  // --- fundo: halo atrás das hastes, colinas ---
  const CX = 500, CY = 528;
  const nuv = (x, y, k, q) => shape(cs(X(x, y, 0, k * q, k)([[-150, 0, 1], [-128, -26], [-92, -26, 1], [-74, -62], [-28, -62], [-14, -36, 1], [18, -56], [54, -40], [60, -20, 1], [96, -30], [128, -14], [140, 0, 1]])));
  b += nuv(128, 590, 1.0, 1) + nuv(884, 540, .95, -1) + nuv(90, 480, .55, -1);
  for (let i = 0; i < 28; i++) { const a = (i + .5) / 28 * Math.PI * 2; b += circle(CX + Math.cos(a) * 282, CY + Math.sin(a) * 282, 32); }
  b += circle(CX, CY, 278) + circle(CX, CY, 250);
  b += shape(cs([[-20, 690, 1], [90, 640], [210, 668], [330, 720], [500, 700], [680, 716], [800, 650], [910, 632], [1020, 670, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  for (const [x, y, h] of [[70, 756, 150], [150, 770, 118], [940, 748, 160], [862, 766, 124]]) b += pinheiro(x, y, h, h * .58, 3);
  b += shape(cs([[-20, 770, 1], [130, 742], [330, 800], [660, 800], [860, 742], [1020, 762, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // --- pescoço ---
  const OX = 500, OY = 612, P = (l) => l.map((p) => [OX + p[0], OY + p[1], ...p.slice(2)]);
  const pesc = cs(P([[-72, -40], [-96, 60], [-128, 160], [-176, 270], [-216, 420, 1], [216, 420, 1], [176, 270], [128, 160], [96, 60], [72, -40]]));
  b += shape(pesc);
  for (let k = 6; k >= 0; k--) {
    const y = 62 + k * 50, half = 84 + k * 19, n = 7 + (k % 2);
    const idx = [...Array(n)].map((_, i) => i).sort((a, c) => Math.abs(c - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of idx) { const u = (i - (n - 1) / 2) / ((n - 1) / 2), x = u * half; b += madeixa(OX + x, OY + y - 24, 90 - u * 24, 112 + r.range(-6, 10), 50 + k * 2.5, (u >= 0 ? 1 : -1) * .1, { mid: .72, vsw: fino }); }
  }

  // --- hastes ---
  const T = [ // [pontos, largura na base, largura na ponta], lado esquerdo
    [[[-32, -112], [-56, -176], [-126, -240], [-214, -290], [-264, -368], [-262, -440], [-232, -506]], 40, 5],
    [[[-54, -174], [-40, -226], [-52, -276], [-92, -316]], 27, .6],
    [[[-140, -248], [-140, -306], [-118, -358], [-126, -418]], 28, .6],
    [[[-204, -284], [-278, -296], [-336, -330], [-374, -396]], 29, .6],
    [[[-262, -362], [-318, -398], [-348, -448], [-344, -506]], 25, 4],
    [[[-264, -418], [-214, -446], [-178, -484], [-168, -528]], 23, .6],
  ];
  const vary = (q, [x, y]) => q < 0 ? [x, y] : [-x * .98 + (y < -300 ? 6 : 0), y + (x < -300 ? -14 : x > -140 && y < -300 ? 16 : 0)];
  const haste = (q) => {
    const m = (l) => P(l.map((p) => vary(q, p)));
    let s = union(T.map(([l, a, z]) => ribbon(m(l), (t) => lerp(a, z, Math.pow(t, 1.5)))), SW);
    const an = (k, t) => { const [l, a0, z] = T[k], S = sample(m(l), 20), [x, y, a] = S[Math.round(t * (S.length - 1))], h = lerp(a0, z, Math.pow(t, 1.3)) / 2; return line(`M${f(x - Math.sin(a) * h)} ${f(y + Math.cos(a) * h)}Q${f(x + Math.cos(a) * 9)} ${f(y + Math.sin(a) * 9)} ${f(x + Math.sin(a) * h)} ${f(y - Math.cos(a) * h)}`); };
    for (const [k, t] of [[0, .1], [0, .24], [0, .3], [0, .42], [0, .57], [0, .62], [1, .3], [1, .5], [2, .3], [2, .52], [3, .5], [3, .66], [4, .4], [4, .6], [5, .4]]) s += an(k, t);
    const [bx, by] = m([[-36, -124]])[0];
    return s + shape(cs(X(bx, by, q * 22)([[-28, -6], [-14, -15], [0, -11], [14, -15], [28, -6], [24, 9], [0, 13], [-24, 9]])));
  };
  b += haste(-1) + haste(1);

  // --- orelhas ---
  for (const q of [-1, 1]) {
    const m = (l) => P(l.map((p) => [p[0] < -60 ? (-60 + (p[0] + 60) * .9) * q : p[0] * q, p[1] + (q > 0 ? (Math.abs(p[0]) - 60) * .16 : 0), ...p.slice(2)]));
    b += shape(cs(m([[-52, -98], [-92, -142], [-152, -180], [-240, -206, 1], [-222, -152], [-178, -100], [-124, -66], [-76, -50]])));
    b += shape(cs(m([[-78, -88, 1], [-112, -132], [-158, -162], [-216, -186, 1], [-196, -140], [-160, -104], [-120, -80]])));
    b += line(cs(m([[-90, -90, 1], [-128, -122], [-172, -148]]), false), fino) + line(cs(m([[-104, -84, 1], [-136, -104], [-164, -124]]), false), fino);
  }

  // --- cabeça ---
  const meia = [[0, -128], [-34, -126], [-64, -108], [-84, -72], [-92, -34], [-82, 4], [-63, 48], [-47, 90], [-40, 120], [-43, 146], [-37, 170], [-22, 187], [0, 193]];
  b += shape(cs(P(mir(meia))), { sw: 4 });
  for (const q of [-1, 1]) {
    const m = (l) => P(l.map((p) => [p[0] * q, ...p.slice(1)]));
    b += line(cs(m([[-14, -127, 1], [-42, -84], [-30, -26], [-22, 36], [-23, 84], [-31, 116, 1]]), false));
    b += line(cs(m([[-86, -4, 1], [-58, 14], [-40, 56], [-33, 104, 1]]), false));
    b += line(cs(m([[-88, -62, 1], [-70, -70], [-52, -60], [-38, -36, 1]]), false));
    // olho amendoado, canto interior mais baixo
    b += shape(cs(m([[-96, -30, 1], [-82, -48], [-62, -45], [-46, -24], [-37, -4, 1], [-54, -4], [-74, -9], [-88, -18]])));
    b += shape(cs(m([[-86, -30], [-75, -42], [-61, -37], [-52, -21], [-61, -11], [-78, -16]])), { fill: '#000' });
    const [ex, ey] = m([[-70 + (q > 0 ? 7 : 0), -31]])[0]; b += circle(ex, ey, 5.6, { sw: .5 });
    b += ink(m([[-100, -30], [-84, -51], [-61, -48], [-42, -18]]), 6.5);
  }
  // ornamento da testa e do chanfro
  b += fo(OX, OY - 50, 90, 72, 27, { mid: false, bend: 0 }) + fo(OX, OY + 24, 90, 56, 21, { mid: false, bend: 0 });
  b += flor.malmequer(OX, OY - 66, 27, 0, 8);
  // focinho
  b += shape(cs(P([[-34, 124], [-20, 110], [0, 105], [20, 110], [34, 124], [36, 138], [24, 152], [8, 161], [0, 163], [-8, 161], [-24, 152], [-36, 138]])));
  for (const q of [-1, 1]) b += shape(cs(P([[13 * q, 136], [19 * q, 126], [30 * q, 128], [29 * q, 138], [21 * q, 141]])), { fill: '#000' });
  b += line(cs(P([[0, 163, 1], [0, 173, 1]]), false)) + line(cs(P([[-34, 163, 1], [-19, 176], [0, 173, 1], [19, 176], [34, 163, 1]]), false));

  // --- flores nas hastes (folhas por trás, depois flor) ---
  const F = [ // [lado, x, y, tipo, raio, ângulos das folhas, comprimento]
    [-1, -216, -292, 'peonia', 50, [35, 80, 128, 262], 62], [1, -218, -294, 'silvestre', 45, [145, 100, 50, -80], 62],
    [-1, -264, -412, 'malmequer', 35, [160, 205, 20], 50], [1, -264, -410, 'peonia', 41, [20, -25, 160], 54],
    [-1, -130, -246, 'silvestre', 31, [75, 125], 50], [1, -112, -236, 'malmequer', 31, [100, 60], 50],
    [-1, -326, -324, 'silvestre', 30, [95, 140, 60], 48], [1, -330, -324, 'malmequer', 31, [85, 40, 120], 48],
    [1, -122, -356, 'silvestre', 29, [150, 200, 20], 46],
  ];
  const onde = (q, x, y) => P([vary(q, [x, y])])[0];
  for (const [q, x, y, t, R, an, L] of F) b += leque(...onde(q, x, y), an, R + L, L * .62, { mid: R > 34 });
  for (const [q, k, a] of [[-1, 1, 215], [-1, 2, 262], [-1, 0, 300], [1, 0, 240], [1, 3, -62], [1, 4, -85], [-1, 4, 275]]) { const [px, py] = onde(q, ...T[k][0].at(-1)); b += fo(px, py, a - 50, 36, 22, { mid: false }) + fo(px, py, a + 50, 36, 22, { mid: false, bend: -.15 }) + fo(px, py, a, 44, 30, { mid: false, bend: 0 }); }
  for (const [q, x, y, t, R] of F) b += flor[t](...onde(q, x, y), R, r.range(0, 70));

  // --- passarinhos ---
  b += passaro(496, 450, .92, { flip: true }) + voo(516, 178, 1.12, { rot: -12 });

  // --- primeiro plano ---
  b += feto([[250, 990], [190, 880], [120, 800], [60, 762]], 78, 8, { w: 24 }) + feto([[750, 990], [812, 880], [884, 806], [942, 772]], 78, 8, { w: 24 });
  b += feto([[330, 1000], [270, 880], [232, 800], [222, 716]], 64, 6, { w: 22 }) + feto([[680, 1000], [736, 880], [768, 800], [776, 712]], 64, 6, { w: 22 });
  const G = [[300, 916, 'peonia', 78, [180, 220, 260, 300, 330], 90], [708, 920, 'peonia', 74, [0, -40, -80, -120, 210], 90], [410, 948, 'malmequer', 50, [230, 280, 320], 60], [604, 950, 'silvestre', 50, [230, 270, 310], 60], [506, 936, 'silvestre', 58, [215, 250, 290, 325], 62], [184, 940, 'malmequer', 52, [180, 220, 260], 64], [822, 944, 'malmequer', 50, [-10, -50, -90], 64], [94, 934, 'silvestre', 40, [200, 280], 50], [908, 930, 'silvestre', 42, [-20, -100], 50]];
  for (const [x, y, t, R, an, L] of G) b += leque(x, y, an, R + L * .6, L * .5, { veins: 0 });
  for (const [x, y, t, R] of G) b += flor[t](x, y, R, r.range(0, 70));
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= URSO (nível 4) =================
const arbusto = (x, y, w, h, n, o = {}) => { const p = [[x - w / 2, y, 1]]; for (let i = 0; i < n; i++) { const u = (i + .5) / n, e = Math.sin(Math.PI * (.12 + u * .76)); p.push([x - w / 2 + w * u, y - h * e - h * .28], [x - w / 2 + w * (i + 1) / n, i === n - 1 ? y : y - h * Math.sin(Math.PI * (.12 + (i + 1) / n * .76)) * .8, 1]); } return shape(cs(p), o); };
function montanha(x, y, h, w, sk = 0, o = {}) {
  const T = [x + sk, y - h], e = [x - w / 2, y], d = [x + w / 2, y], L = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const a = L(T, e, .34), c = L(T, d, .36), wz = c[0] - a[0];
  let r = shape(poly([e, L(e, T, .5).map((v, i) => v + (i ? 4 : -5)), T, L(d, T, .55).map((v, i) => v + (i ? -3 : 5)), d]), o);
  r += shape(poly([T, [a[0] - 2, a[1]], [a[0] + wz * .2, a[1] - h * .07], [a[0] + wz * .34, a[1] + h * .08], [a[0] + wz * .52, a[1] - h * .05], [a[0] + wz * .7, a[1] + h * .1], [a[0] + wz * .84, a[1] - h * .02], [c[0] + 2, c[1]]]), o);
  return r + line(poly([[a[0] + wz * .52, a[1] - h * .05], [T[0] + w * .06, y - h * .42], [T[0] - w * .02, y - h * .24], [T[0] + w * .08, y]], false), o.sw);
}
function cabana(x, y, s, o = {}) {
  const g = X(x, y, 0, s), P = (l) => shape(poly(g(l)), o), w = o.sw;
  let r = P([[22, -92], [22, -124], [40, -124], [40, -80]]) + P([[18, -132], [44, -132], [44, -122], [18, -122]]);
  r += P([[-44, 0], [-44, -52], [0, -96], [44, -52], [44, 0]]);
  for (const k of [13, 26, 39]) r += line(poly(g([[-44, -k], [44, -k]]), false), w);
  r += line(poly(g([[-44, -52], [44, -52]]), false), w);
  r += P([[0, -110], [-60, -50], [-52, -40], [0, -92], [52, -40], [60, -50]]);
  r += P([[-14, 0], [-14, -38], [10, -38], [10, 0]]) + P([[20, -36], [38, -36], [38, -18], [20, -18]]) + line(poly(g([[29, -36], [29, -18]]), false), w);
  const [cx, cy] = g([0, -68]); return r + circle(cx, cy, 8 * s, o);
}
const baga = (x, y, R, o = {}) => circle(x, y, R, o) + circle(x + R * .1, y + R * .35, R * .16, { fill: '#000', sw: 1 });
/** Ramo com folhas alternadas ao longo de uma curva. */
function ramada(pts, w0, n, L, W, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let ls = '';
  for (let i = 0; i < n; i++) { const t = lerp(o.de ?? .08, .96, i / (n - 1)), [x, y, a] = s[Math.round(t * N)], q = i % 2 ? 1 : -1, l = L * (1 - t * .3), A = a * 180 / Math.PI + q * lerp(68, 40, t); ls += o.car ? carvalho(x, y, A, l / 172, { flip: q > 0, veins: 1, pe: 0, vsw: o.vsw }) : fo(x, y, A, l, W, { bend: -q * .1, veins: o.veins ?? 0, vsw: o.vsw }); }
  const [x, y, a] = s[N]; ls += o.car ? carvalho(x, y, a * 180 / Math.PI, L * .7 / 172, { veins: 1, pe: 0, vsw: o.vsw }) : fo(x, y, a * 180 / Math.PI, L * .8, W * .9, { bend: 0, veins: o.veins ?? 0, vsw: o.vsw });
  return ls + shape(ribbon(pts, (t) => lerp(w0, 3, t)));
}
function coelho(x, y, s, o = {}) {
  const g = X(x, y, 0, s * (o.flip ? -1 : 1), s), c = (l) => shape(cs(g(l)), o); const [ex, ey] = g([31, -44]);
  return c([[18, -58, 1], [4, -84], [10, -98], [20, -84], [27, -60, 1]]) + c([[-34, -4], [-52, -8], [-54, -24], [-40, -30], [-30, -18]]) + c([[-36, 0, 1], [-40, -24], [-22, -44], [4, -42], [22, -30], [26, 0, 1]]) + c([[24, -62], [12, -52], [12, -36], [24, -28], [40, -32], [45, -42], [38, -56]]) + c([[26, -60, 1], [20, -88], [30, -102], [38, -86], [34, -58, 1]]) + line(cs(g([[-30, 0, 1], [-28, -20], [-12, -26], [2, -14], [0, 0, 1]]), false)) + circle(ex, ey, 3.2 * s, { fill: '#000', sw: 1 });
}

PAG.urso = () => {
  const SW = 2.4, fino = 1.8, r = rng(77);
  let b = '';
  // ---------- fundo ----------
  b += shape(cs([[-20, 560, 1], [120, 520], [300, 560], [560, 600], [800, 560], [1020, 520, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += pinheiro(64, 716, 138, 76, 4) + pinheiro(502, 742, 116, 66, 4) + pinheiro(552, 748, 100, 58, 4) + pinheiro(462, 748, 86, 50, 3);
  b += shape(cs([[-20, 700, 1], [200, 672], [480, 730], [760, 700], [1020, 676, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // ---------- pernas de trás (mais longe) ----------
  const pata = (x, y) => { let a = '', u = ''; for (let i = 3; i >= 0; i--) { const px = x + i * 27, py = y - 6 - i, e = 1 - i * .05; a += shape(cs([[px - 15 * e, py + 4], [px - 12 * e, py - 14 * e], [px + 4, py - 20 * e], [px + 16 * e, py - 8 * e], [px + 16 * e, py + 8], [px, py + 13]]), { sw: 3 }); u += shape(cs([[px - 13, py + 1], [px - 24, py + 5], [px - 29, py + 14, 1], [px - 17, py + 13], [px - 7, py + 10]]), { sw: 1.4, fill: '#000' }); } return a + u; };
  const longe = (d, x0, y0, x1, y1) => { let c = ''; for (let k = 4; k >= 0; k--) for (let i = -2; i <= 2; i++) { const t = k / 4, x = lerp(x0, x1, t) + (i + (k % 2) * .5) * 34, y = lerp(y0, y1, t); c += madeixa(x, y - 40, 96, 92, 38, .1); } return inside(d, c, { sw: 4 }); };
  b += longe(cs([[300, 540, 1], [236, 580], [196, 660], [168, 724], [128, 768], [96, 800], [100, 826, 1], [236, 826, 1], [262, 770], [300, 690], [350, 600, 1]]), 280, 600, 170, 790) + pata(122, 818);
  b += longe(cs([[760, 560, 1], [664, 590], [628, 660], [640, 722], [612, 770], [580, 800], [586, 826, 1], [716, 826, 1], [734, 770], [780, 700], [830, 600, 1]]), 720, 600, 640, 790) + pata(608, 818);

  // ---------- corpo ----------
  const lig = (d) => d.replace(/^M[^C]*/, ''), T = 15, Lm = 52;
  const corpo = 'M262 330' + [
    pelo([[262, 330], [330, 284], [420, 240], [500, 246], [610, 284], [720, 284], [820, 306], [892, 368], [926, 430]], T, Lm, r).replace(/^M[-\d. ]+/, ''),
    pelo([[926, 430], [940, 500], [928, 580], [906, 650], [896, 706], [910, 762]], T * .8, Lm, r).replace(/^M[-\d. ]+/, ''),
    lig(cs([[910, 762, 1], [922, 800], [914, 826, 1]], false)), 'L786 826', lig(cs([[786, 826, 1], [770, 800], [792, 764], [794, 700], [772, 640], [736, 602, 1]], false)),
    pelo([[736, 602], [650, 620], [540, 620], [434, 596]], T * .9, Lm, r).replace(/^M[-\d. ]+/, ''),
    'L438 640' + pelo([[438, 640], [430, 700], [424, 740], [428, 776]], T * .7, Lm, r).replace(/^M[-\d. ]+/, ''),
    lig(cs([[428, 776, 1], [438, 804], [430, 826, 1]], false)), 'L292 826', lig(cs([[292, 826, 1], [276, 800], [300, 768], [306, 700], [292, 620], [250, 540], [210, 470, 1]], false)),
  ].join('') + 'Z';
  let c = '';
  // céu, sol e montanhas
  c += [...Array(16)].map((_, i) => { const a = i / 16 * Math.PI * 2; return shape(poly([[560 + Math.cos(a - .15) * 44, 352 + Math.sin(a - .15) * 44], [560 + Math.cos(a) * (i % 2 ? 62 : 78), 352 + Math.sin(a) * (i % 2 ? 62 : 78)], [560 + Math.cos(a + .15) * 44, 352 + Math.sin(a + .15) * 44]])); }).join('') + circle(560, 352, 42) + circle(560, 352, 30);
  const nuv = (x, y, k, q) => shape(cs(X(x, y, 0, k * q, k)([[-150, 0, 1], [-128, -26], [-92, -26, 1], [-74, -62], [-28, -62], [-14, -36, 1], [18, -56], [54, -40], [60, -20, 1], [96, -30], [128, -14], [140, 0, 1]])));
  c += nuv(400, 312, .42, 1) + nuv(690, 336, .36, -1) + nuv(800, 352, .4, 1);
  c += montanha(420, 500, 150, 230, -10) + montanha(860, 500, 128, 200, 6) + montanha(690, 500, 134, 220, 14) + montanha(545, 500, 104, 190, -8) + montanha(320, 500, 100, 150, 0);
  c += shape(cs([[230, 486, 1], [330, 462], [440, 482], [560, 474], [700, 484], [820, 462], [960, 480, 1], [960, 900, 1], [230, 900, 1]]));
  for (const [x, y, h] of [[352, 504, 70], [392, 500, 58], [432, 504, 68], [474, 502, 54], [800, 502, 62], [838, 504, 76], [880, 502, 64], [918, 504, 60]]) c += pinheiro(x, y, h, h * .68, 2);
  c += shape(cs([[230, 512, 1], [360, 496], [500, 508], [620, 500], [760, 512], [860, 498], [960, 508, 1], [960, 900, 1], [230, 900, 1]]));
  // rio que desce até à pata e cai em cascata
  c += shape(cs([[566, 502, 1], [604, 518], [586, 536], [500, 556], [404, 588], [330, 640], [310, 700], [290, 840, 1], [440, 840, 1], [430, 700], [446, 650], [520, 612], [620, 580], [664, 546], [644, 516], [592, 502, 1]]));
  for (const l of [[[612, 530], [604, 552], [520, 574], [430, 608], [376, 656]], [[634, 548], [560, 582], [480, 610], [420, 650]], [[470, 588], [400, 620], [350, 664]]]) c += line(spline(l), fino);
  c += line(cs([[312, 690, 1], [340, 676], [380, 684], [430, 672, 1]], false));
  for (const x of [330, 350, 371, 392, 412]) c += line(cs([[x, 682, 1], [x - 3, 720], [x + (x - 371) * .1, 752]], false), fino);
  c += arbusto(320, 780, 60, 14, 3) + arbusto(368, 784, 66, 18, 3) + arbusto(418, 780, 60, 14, 3) + shape(poly([[270, 780], [450, 780], [450, 840], [270, 840]]));
  // canoa
  c += shape(cs([[492, 560, 1], [524, 568], [564, 552, 1], [552, 577], [524, 584], [500, 577]])) + line(cs([[546, 546, 1], [518, 592]], false), 3);
  // cabana com fumo
  c += shape(cs([[736, 442, 1], [724, 430], [738, 416], [728, 398], [748, 384], [744, 402], [756, 418], [744, 432], [746, 442, 1]]));
  c += shape(cs([[600, 640, 1], [640, 580], [700, 560], [790, 556], [960, 576, 1], [960, 900, 1], [600, 900, 1]]));
  c += pinheiro(652, 576, 92, 52, 4) + pinheiro(776, 566, 118, 62, 4) + cabana(712, 574, .98) ;
  c += shape(cs([[704, 574, 1], [690, 596], [640, 622, 1], [676, 624, 1], [716, 600], [722, 574, 1]]));
  // árvores grandes à frente
  c += shape(cs([[230, 560, 1], [300, 552], [350, 578], [320, 640], [290, 700, 1], [230, 700, 1]]));
  c += pinheiro(270, 600, 120, 66, 5) + pinheiro(318, 596, 142, 72, 5) + pinheiro(364, 584, 104, 56, 4);
  c += shape(cs([[740, 640, 1], [800, 612], [870, 618], [960, 600, 1], [960, 900, 1], [740, 900, 1]]));
  c += pinheiro(842, 632, 142, 74, 5) + pinheiro(896, 640, 176, 90, 5) + pinheiro(806, 640, 90, 50, 4);
  c += shape(cs([[740, 690, 1], [820, 668], [960, 690, 1], [960, 900, 1], [740, 900, 1]]));
  c += pinheiro(822, 742, 104, 58, 4) + pinheiro(876, 752, 130, 70, 5);
  c += shape(cs([[740, 762, 1], [830, 746], [960, 760, 1], [960, 900, 1], [740, 900, 1]]));
  c += arbusto(470, 640, 80, 22, 4) + arbusto(550, 640, 90, 24, 4) + arbusto(630, 636, 80, 24, 4) + arbusto(706, 630, 76, 22, 4);
  b += inside(corpo, c, { sw: 4.6 });
  b += pata(312, 818) + pata(806, 818);

  // ---------- cabeça ----------
  const orelha = (d, e) => shape(cs(d), { sw: 4 }) + shape(cs(e));
  b += orelha([[166, 356], [152, 326], [166, 302], [192, 304], [208, 336]], [[173, 346], [166, 328], [176, 316], [190, 320], [194, 342]]);
  const gola = pelo([[286, 300], [334, 360], [340, 440], [304, 520], [240, 566]], 20, 58, r).replace(/^M[-\d. ]+/, '');
  const cab = 'M66 462' + lig(cs([[66, 462, 1], [74, 444], [106, 430], [138, 404], [158, 364], [204, 326], [286, 300, 1]], false)) + gola + lig(cs([[240, 566, 1], [196, 556], [150, 550], [108, 540], [84, 520], [80, 500], [66, 484], [66, 462, 1]], false)) + 'Z';
  let k = '';
  for (const [col, x, n] of [[0, 292, 5], [1, 250, 5], [2, 212, 4]]) for (let i = n - 1; i >= 0; i--) k += madeixa(x - Math.abs(i - 1.5) * 5 - 18, 338 + col * 12 + i * 46, 20 + i * 14, 78, 42, .1);
  // face: tapa as raízes das madeixas
  k += shape(cs([[150, 340, 1], [186, 362], [216, 392], [228, 436], [214, 480], [186, 512], [166, 580, 1], [20, 580, 1], [20, 340, 1]]));
  const face = k;
  b += inside(cab, face, { sw: 4.6 });
  b += orelha([[226, 340], [208, 308], [220, 278], [250, 272], [274, 294], [274, 336]], [[236, 330], [224, 308], [232, 291], [249, 288], [261, 303], [260, 328]]);
  b += line(cs([[128, 418, 1], [148, 440], [146, 470], [126, 492, 1]], false));
  b += line(cs([[82, 500, 1], [112, 506], [146, 500], [168, 484]], false), 3);
  b += shape(cs([[66, 464], [74, 446], [96, 442], [104, 454], [94, 474], [76, 482]])) + shape(cs([[70, 466], [78, 460], [86, 463], [80, 472]]), { fill: '#000' });
  b += madeixa(206, 344, 14, 74, 34, -.12) + madeixa(236, 330, 26, 66, 32, -.12);
  b += shape(cs([[147, 428, 1], [156, 413], [170, 410], [181, 419], [184, 430, 1], [170, 436], [157, 435]])) + shape(cs([[154, 424], [161, 413], [173, 414], [178, 424], [170, 433], [159, 432]]), { fill: '#000' }) + circle(163.5, 419.5, 5, { sw: .3 }) + ink([[142, 412], [156, 400], [176, 401], [190, 414]], 5);

  // ---------- copa: ramos no topo ----------
  b += ramada([[20, 60], [130, 92], [250, 96], [360, 150]], 22, 11, 88, 0, { car: true, vsw: fino });
  // colmeia pendurada e abelhas
  b += line('M96 84L98 142', 4) + shape(cs([[74, 156], [84, 142], [112, 142], [122, 156], [142, 176], [146, 204], [134, 232], [114, 250], [84, 250], [64, 232], [52, 204], [56, 176]]), { sw: 3.4 });
  for (const [y, w] of [[158, 25], [180, 43], [206, 47], [231, 34]]) b += line(`M${99 - w} ${y}Q99 ${y + 13} ${99 + w} ${y}`);
  b += ellipse(100, 214, 12, 14, 0, { fill: '#fff' });
  const abelha = (x, y, a, k) => { const g = X(x, y, a, k), e = (cx, cy, rx, ry, t, o) => { const [u, v] = g([cx, cy]); return ellipse(u, v, rx * Math.abs(k), ry * Math.abs(k), a + t, o); }; const [hx, hy] = g([17, -1]); return e(-6, -14, 8, 13, -24) + e(6, -14, 8, 13, 18) + e(0, 0, 17, 11, 0) + line(cs(g([[-5, -10], [-2, 0], [-5, 10]]), false), 3.4) + line(cs(g([[6, -10], [9, 0], [6, 10]]), false), 3.4) + circle(hx, hy, 5.5 * Math.abs(k)); };
  b += abelha(70, 312, 20, 1.2) + abelha(142, 290, -158, 1.15) + abelha(72, 396, -30, 1.15) + line(cs([[48, 322], [40, 344], [56, 360], [48, 384]], false), fino);
  b += ramada([[980, 70], [860, 108], [740, 96], [620, 140]], 22, 12, 84, 40, { veins: 3, vsw: fino });
  b += ramada([[970, 170], [900, 210], [880, 280]], 12, 7, 62, 30, { veins: 2, vsw: fino });
  b += ramada([[430, 24], [470, 80], [540, 120]], 12, 8, 60, 28, { veins: 2, vsw: fino });
  for (const [x, y, a] of [[196, 112, 6], [226, 114, -14], [300, 140, 10]]) b += bolota(x, y + 14, a, .62);
  for (const [x, y] of [[806, 132], [828, 142], [806, 154]]) b += line(`M${x} ${y}L${x + 4} ${y - 30}`) + baga(x, y, 11);
  b += passaro(494, 213, .82, { flip: true, rot: 4 }) + voo(700, 236, .74, { flip: true, rot: 8 });

  // ---------- chão e plantas ----------
  b += shape(cs([[-20, 838, 1], [120, 822], [300, 834], [520, 824], [760, 836], [1020, 818, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  for (const [x, y, a, c] of [[250, 852, 17, 8], [282, 858, 11, 6], [566, 850, 15, 7], [748, 850, 18, 8], [900, 846, 14, 7], [930, 852, 10, 6]]) b += ellipse(x, y, a, c);
  b += feto([[62, 960], [54, 890], [66, 820], [56, 760]], 40, 9, { w: 17 }) ;
  b += feto([[500, 900], [510, 850], [494, 800], [512, 752]], 42, 8, { w: 14 });
  b += feto([[130, 980], [170, 900], [222, 868], [288, 864]], 48, 9, { w: 15 }) + feto([[870, 980], [852, 900], [806, 872], [738, 864]], 48, 9, { w: 15 });
  b += cogumelo(470, 930, .95, { dots: 4 }) + cogumelo(526, 944, .66, { dots: 1, rot: 6 }) + cogumelo(414, 944, .6, { dots: 1, rot: -8 });
  b += cogumelo(884, 938, .8, { dots: 4, rot: 5 }) + cogumelo(140, 930, .7, { dots: 3, rot: -5 });
  b += coelho(640, 918, 1.05, { flip: true });
  const G = [[290, 930, 'peonia', 46, [185, 235, 285, 335], 58], [720, 932, 'peonia', 44, [195, 245, 295, 345], 58], [208, 950, 'malmequer', 34, [200, 250, 300], 44], [368, 952, 'silvestre', 34, [210, 270, 320], 40], [580, 948, 'malmequer', 34, [200, 250, 300], 44], [656, 958, 'silvestre', 26, [200, 260, 320], 36], [800, 950, 'silvestre', 34, [210, 260, 310], 42], [80, 944, 'silvestre', 30, [200, 250, 300], 40], [944, 948, 'malmequer', 30, [200, 250, 300], 40]];
  for (const [x, y, t, R, an, L] of G) b += leque(x, y, an, R + L * .8, L * .72, { veins: 2, vsw: fino });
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
for (const k of Object.keys(PAG)) if (!quer.length || quer.includes(k)) save('floresta-' + k, await entintar(PAG[k](), nav));
await nav.close();
