// Tema GATOS: gatos-novelo (1), gatos-janela (2), gatos-retrato (3), gatos-livraria (4).
// Uso: node ferramentas/paginas/gatos.mjs [novelo|janela|retrato|livraria]
import { createRequire } from 'node:module';
import { rng, f, lerp, spline, poly, sample, shape, line, circle, ellipse, ink, inside, flower, place, page, save } from '../kit.mjs';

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
const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const estrela = (x, y, R, rot = 0, o = {}) => shape(poly([...Array(10)].map((_, i) => { const a = (i * 36 + rot - 90) * Math.PI / 180, q = i % 2 ? R * .46 : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })), o);
const flor = {
  silvestre: (x, y, R, rot = 0) => place(flower([[5, R, R * 1.15]], R * .3, { notch: .14, rot }) + [...Array(5)].map((_, i) => { const a = (i * 72 + rot) * Math.PI / 180; return line(`M${f(Math.cos(a) * R * .38)} ${f(Math.sin(a) * R * .38)}L${f(Math.cos(a) * R * .6)} ${f(Math.sin(a) * R * .6)}`); }).join('') + (R > 44 ? circle(0, 0, R * .13) : ''), x, y),
  malmequer: (x, y, R, rot = 0, n = 11) => place(flower([[n, R, R * .52]], R * .33, { rot }) + (R > 44 ? circle(0, 0, R * .16) : ''), x, y),
  peonia: (x, y, R, rot = 0) => place(flower([[7, R, R * .95], [6, R * .74, R * .78], [5, R * .48, R * .56]], R * .15, { notch: .08, rot }), x, y),
};
/** Ponto numa rede entre duas curvas: u ao longo, v de cima (0) para baixo (1). */
const rede = (cima, baixo) => {
  const a = sample(cima, 24), b = sample(baixo, 24);
  return (u, v) => { const p = a[Math.round(Math.max(0, Math.min(1, u)) * (a.length - 1))], q = b[Math.round(Math.max(0, Math.min(1, u)) * (b.length - 1))]; return [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; };
};

// ================= A CABEÇA =================
// Modelo 3D simples: o rosto é desenhado de frente (raio ~100, y para baixo) sobre um elipsoide com focinho
// saliente, depois roda-se (vira = guinada, baixa = inclinação, em graus) e projeta-se. A silhueta fica em 2D.
let brilhos = '';
const G = Math.PI / 180;
const relevo = (x, y) => Math.sqrt(Math.max(0, 1 - (x / 106) ** 2 - (y / 100) ** 2)) * 78 + 22 * Math.exp(-((x / 36) ** 2 + ((y - 50) / 26) ** 2));
/**
 * Cabeça de gato. o: { vira, baixa, cria, sono, C, sw, olhar:[dx,dy], pup: [rx, ry], riscas, simples, bigodes, boca, testa(P,c) }
 * Devolve { orelhas, rosto } para se poder encaixar pelo ou joias entre ambas; cara(...) junta tudo.
 */
function cabeca(x, y, rot, s, o = {}) {
  const { vira = 0, baixa = 0, cria = false, C = 3.6, sw = 2.4, olhar = [0, 0], sono = false, simples = false } = o;
  const T = X(x, y, rot, s), sy = Math.sin(vira * G), cy = Math.cos(vira * G), sp = Math.sin(baixa * G), cp = Math.cos(baixa * G);
  // rosto (com relevo) e silhueta (plana)
  const P = (l) => T(l.map(([a, b, c]) => { const z = relevo(a, b); return [a * cy + z * sy, b * cp + z * sp, c]; }));
  const c = (l, z = true) => cs(P(l), z), S = (l, z = true) => cs(T(l), z), E = (l, q) => l.map((p) => [p[0] * q, ...p.slice(1)]);
  let r = '';
  // ---- orelhas ----
  const oh = cria ? 1 : .96;
  for (const q of vira > 0 ? [1, -1] : [-1, 1]) {
    const dx = -sy * 10, dy = -sp * 26, w = 1 + q * sy * .28; // a orelha do lado de lá estreita
    const O = (l) => l.map(([a, b, k]) => { const base = 58; return [q * (base + (a - base) * (q * sy > 0 ? 1 - Math.abs(sy) * .35 : 1)) + dx, -40 + (b + 40) * oh + dy * Math.min(1, (-b) / 100), k]; });
    r += shape(S(O([[12, -70, 1], [38, -98], [68, -126], [99, -148, 1], [111, -108], [113, -58], [103, 0, 1], [60, -30]])), { sw: C });
    if (!o.semInterior) {
      r += shape(S(O([[38, -72, 1], [62, -101], [93, -126, 1], [100, -92], [97, -38, 1], [70, -56]])), { sw });
      if (!simples && !o.semTracos) r += (o.umTraco ? '' : line(S(O([[50, -66, 1], [64, -85], [82, -101, 1]]), false), sw)) + line(S(O([[66, -58, 1], [76, -74], [88, -86, 1]]), false), sw);
    }
  }
  const orelhas = r; r = '';
  // ---- silhueta ----
  const lado = o.lado ?? (o.tufos === false
    ? [[0, -80], [36, -79], [74, -60], [101, -24], [111, 12], [106, 44], [84, 72], [52, 91], [22, 100], [0, 101]]
    : [[0, -80], [36, -79], [74, -60], [100, -26], [109, 6], [107, 28], [119, 46, 1], [102, 48], [101, 65, 1], [78, 72], [50, 90], [24, 101], [0, 104]]);
  const sil = lado.map(([a, b, k]) => cria ? [a * 1.05, b > 0 ? b * 1.03 : b * .95, k] : [a, b, k]);
  r += shape(S(mir(sil).map(([a, b, k]) => [a + sy * (b > 20 ? 10 : 4), b + sp * (b > 0 ? 8 : -4), k])), { sw: C });
  if (o.riscas) { // "M" do tigrado e riscas das faces, fechadas
    const m = (l) => shape(c(l), { sw });
    if (s < .7) { // cabeças pequenas: menos riscas e mais largas
      r += m([[0, -30, 1], [-11, -56], [0, -80, 1], [11, -56]]);
      for (const q of [-1, 1]) { r += m(E([[24, -34, 1], [21, -56], [40, -76, 1], [44, -52]], q)); }
    } else {
    r += m([[0, -28, 1], [-6, -50], [0, -78, 1], [6, -50]]);
    for (const q of [-1, 1]) {
      r += m(E([[15, -30, 1], [14, -54], [24, -74, 1], [28, -52]], q));
      r += m(E([[36, -32, 1], [42, -50], [56, -64, 1], [52, -46]], q));
      if (q * sy < .35) r += m(E([[74, 16, 1], [88, 8], [103, 6, 1], [92, 18]], q)) + m(E([[66, 32, 1], [82, 26], [100, 28, 1], [84, 37]], q));
    }
    }
  }
  if (o.testa) r += o.testa(P, c);
  // ---- olhos ----
  for (const q of [-1, 1]) {
    const ol = cria ? [[17, 30, 1], [19, 8], [34, -11], [58, -15], [80, -4, 1], [83, 16], [68, 36], [42, 41]] : [[15, 23, 1], [25, 0], [46, -15], [67, -15], [84, -8, 1], [76, 14], [56, 27], [33, 28]];
    if (sono) {
      r += ink(P(E([[18, 12], [30, 22], [48, 24], [66, 15], [76, 2]], q)), Math.max(sw * 1.5, 6.5 * s), { start: .35, end: .35 });
      if (!simples) for (const [a, b] of [[60, 19], [71, 9]]) r += line(poly(P(E([[a, b], [a + 7, b + 7]], q)), false), sw);
      continue;
    }
    r += shape(c(E(ol, q)), { sw });
    if (o.iris) { const [ix, iy] = P(E([[51, 4]], q))[0]; r += inside(c(E(ol, q)), ellipse(ix, iy, 24 * s, 25 * s, rot, { sw }), { sw }); }
    const pc = [(cria ? 51 : 51) + olhar[0] * q, (cria ? 13 : 6) + olhar[1]], [px, py] = P(E([pc], q))[0];
    const [rx, ry] = o.pup ?? (cria ? [21, 23.5] : [10.5, 18.5]);
    r += ellipse(px, py, rx * s * (1 - Math.abs(sy) * .25), ry * s, rot, { fill: '#000', sw: 1 });
    const R = Math.max(1.6, rx * s * .36); brilhos += circle(px + rx * s * .22, py - ry * s * .42, R, { sw: .2 });
    if (cria && o.brilho2 && s > .8) brilhos += circle(px - rx * s * .3, py + ry * s * .42, R * .55, { sw: .2 });
    r += ink(P(E(cria ? [[17, 22], [22, 3], [38, -14], [60, -16], [82, -4]] : [[13, 27], [24, 0], [46, -17], [68, -16], [90, -11]], q)), Math.max(sw * 1.5, 7.5 * s), { start: .25, end: .3, peak: .55, per: 20 });
  }
  // ---- focinho ----
  const n = cria ? 1.22 : 1.16, N = (l) => l.map(([a, b, k]) => [a * n, 40 + (b - 40) * n * .93 + (cria ? 3 : 0), k]);
  if (!simples && !cria) for (const q of [-1, 1]) r += line(c([[q * 16, 36, 1], [q * 11, 18], [q * 13, -4, 1]], false), sw);
  if (!simples) r += line(c(N([[-13, 39, 1], [-28, 40], [-40, 52], [-38, 67], [-24, 76]]), false), sw) + line(c(N([[13, 39, 1], [28, 40], [40, 52], [38, 67], [24, 76]]), false), sw);
  if (!(sono && simples)) r += line(c(N([[-18, 70, 1], [-10, 79], [0, 81], [10, 79], [18, 70, 1]]), false), sw);
  r += line(c(N([[0, 49, 1], [0, 59, 1]]), false), sw * 1.1) + ink(P(N([[0, 58], [-6, 66], [-18, 68], [-29, 60]])), Math.max(sw * 1.2, 4 * s), { start: .7, end: .2, peak: .2 }) + ink(P(N([[0, 58], [6, 66], [18, 68], [29, 60]])), Math.max(sw * 1.2, 4 * s), { start: .7, end: .2, peak: .2 });
  r += shape(c(N([[-14, 36], [0, 32], [14, 36], [9, 45], [0, 51], [-9, 45]])), { sw, fill: s < .55 || o.nariz ? '#000' : '#fff' });
  if (s >= .55 && !o.nariz) for (const q of [-1, 1]) { const [u, v] = P(N([[q * 7, 42]]))[0]; r += ellipse(u, v, 3 * s, 1.7 * s, rot - q * 24, { fill: '#000', sw: .6 }); }
  if (!simples && s > .5) for (const q of [-1, 1]) for (const [a, b] of [[22, 52], [31, 56], [23, 60]]) { const [u, v] = P(N([[q * a, b]]))[0]; r += circle(u, v, 1.5 * s, { fill: '#000', sw: .4 }); }
  const bl = o.bigL ?? 1;
  if (o.bigodes !== false) for (const q of [-1, 1]) for (const [a, b, u, v] of [[44, 47, 150, 26], [47, 56, 158, 58], [43, 66, 146, 90]]) {
    const L = (t) => lerp(a, u, t * bl), H = (t) => lerp(b, v, t * bl), [p] = P([[q * (a * n + 7), 40 + (b - 40) * n * .93 + (cria ? 4 : 0)]]), z = T([q * L(1) + sy * 26, H(1) + sp * 20]), k = T([q * lerp(a * n + 7, u, .5 * bl) + sy * 34, H(.5) - 7 * bl ** 2 + sp * 20]);
    r += ink([p, k, z], Math.max(1.8, 2.6 * Math.min(1.5, s)), { start: .8, end: .1, peak: .15 });
  }
  return { orelhas, rosto: r };
}
const cara = (...a) => { const h = cabeca(...a); return h.orelhas + h.rosto; };

/** Fio de lã com laçadas: em cada cruzamento o troço mais adiantado passa por cima. */
function fio(pts, w = 15, sw = 5) {
  const s = sample(pts, 24), n = s.length, M = 6; let r = '';
  const t = (a, b, l, cor, cap = 'butt') => `<path d="${poly(s.slice(Math.max(0, a), Math.min(n, b + 1)), false)}" stroke="${cor}" stroke-width="${f(l)}" stroke-linecap="${cap}"/>`;
  for (let i = 0; i < n - 1; i += M) { const e = i + M >= n - 1; r += t(i - 1, i + M + 1, w + sw * 2, '#000', e ? 'round' : 'butt') + t(i - (e ? 9 : 3), i + M + 2, w, '#fff', e ? 'round' : 'butt'); }
  return `<g>${r}</g>`;
}

const PAG = {};

/** Novelo de lã: fios em três feixes curvos, sempre fechados. */
function novelo(x, y, R, rot = 0, o = {}) {
  const k = (l) => X(x, y, rot, R / 100)(l), sw = o.sw, n = o.n ?? 4, d = cs(k([[0, -100], [71, -71], [100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71]]));
  let q = '';
  for (let i = 0; i < n; i++) { const u = lerp(-70, 78, (i + .5) / n); q += line(spline(k([[-120, u - 34], [-40, u - 6], [40, u + 4], [120, u - 14]])), sw); }
  const feixe = (pts, w, m) => { const a = ribbon(k(pts), () => w * R / 100); let z = ''; const s = sample(k(pts), 8); for (let i = 1; i < m; i++) { const h = (i / m - .5) * w * R / 100; z += line(spline(s.map(([a0, b0, t]) => [a0 - Math.sin(t) * h, b0 + Math.cos(t) * h])), sw); } return inside(a, z, { sw }); };
  q += feixe([[-60, -130], [-6, -60], [14, 20], [-10, 130]], 74, 3);
  if (o.dois !== false) q += feixe([[34, -130], [56, -60], [100, -14], [150, 4]], 58, 2);
  return inside(d, q, { sw: o.C });
}
/** Almofadas de uma pata vista por baixo, centro em 0,0, dedos para -y. */
const almofadas = (x, y, rot, s, o = {}) => {
  const T = X(x, y, rot, s); let r = shape(cs(T([[0, -8], [19, 4], [27, 22], [14, 31], [0, 27], [-14, 31], [-27, 22], [-19, 4]])), o);
  for (const [a, b, c] of [[-32, -8, -24], [-13, -27, -8], [13, -27, 8], [32, -8, 24]]) { const g = X(...T([a, b]), rot + c, s); r += shape(cs(g([[0, -13], [9, -2], [7, 10], [0, 13], [-7, 10], [-9, -2]])), o); }
  return r;
};

// ================= NOVELO (nível 1) =================
PAG.novelo = () => {
  const SW = 5, C = 7, O = { sw: C };
  let b = '';
  // tapete redondo com cercadura
  b += circle(500, 500, 466, O);
  for (let i = 0; i < 10; i++) b += place(shape('M-100 -384C-66 -464 66 -464 100 -384'), 500, 500, i * 36 + 18);
  b += circle(500, 500, 398);
  const rot = -27, T = X(520, 505, rot, .96), k = (l, z = true) => cs(T(l), z);
  // fio
  b += fio([[640, 560], [740, 580], [820, 545], [858, 480], [838, 416], [780, 396], [730, 430], [736, 488], [786, 512], [838, 500], [866, 452]], 13);
  b += fio([[560, 700], [500, 800], [420, 846], [340, 826], [310, 766], [346, 716], [402, 732], [414, 792], [362, 846], [270, 836], [212, 770], [205, 700]], 13) + novelo(206, 636, 72, -20, { C, n: 0, dois: false });
  // cauda
  const cauda = T([[10, 215], [40, 300], [130, 345], [234, 318], [280, 236], [262, 160]]), lt = (t) => 62 * Math.sqrt(Math.max(0.02, 1 - Math.pow(t, 9)));
  const sc = sample(cauda, 20); let rc = '';
  for (const t of [.5, .74]) { const [x, y, a] = sc[Math.round(t * (sc.length - 1))]; rc += line(spline([[x - Math.sin(a) * 40, y + Math.cos(a) * 40], [x + Math.cos(a) * 12, y + Math.sin(a) * 12], [x + Math.sin(a) * 40, y - Math.cos(a) * 40]])); }
  b += inside(ribbon(cauda, lt, 8), rc, O);
  // corpo
  b += shape(k([[-90, -150], [-128, -90], [-156, 0], [-172, 100], [-150, 200], [-80, 246], [0, 254], [80, 246], [150, 200], [172, 100], [156, 0], [128, -90], [90, -150]]), O);
  b += line(k([[92, -60, 1], [112, 40], [108, 130, 1]], false));
  // braço erguido
  b += shape(k([[60, -118], [118, -150], [178, -188], [214, -236], [246, -262], [284, -250], [296, -214], [280, -178], [240, -146], [196, -98], [140, -44], [96, -40]]), O);
  b += almofadas(...T([255, -214]), rot + 40, .74);
  // novelo
  b += novelo(...T([6, 42]), 122, rot + 20, { C, n: 1, dois: false });
  // braço que abraça
  b += shape(k([[-72, -128], [-130, -122], [-176, -70], [-190, -6], [-166, 46], [-118, 66], [-72, 58], [-48, 28], [-58, 0], [-88, -16], [-104, -40], [-84, -76], [-40, -100]]), O);
  b += line(k([[-78, 57, 1], [-72, 42], [-78, 28, 1]], false)) + line(k([[-54, 40, 1], [-56, 26], [-66, 16, 1]], false));
  // pernas e plantas
  for (const [q, px, py, a] of [[-1, -98, 196, -8], [1, 118, 190, 22]]) {
    b += shape(k([[q * 128, 84], [q * 182, 104], [q * 208, 168], [q * 190, 232], [q * 140, 268], [q * 90, 262], [q * 84, 180]]), O);
    const F = X(...T([px, py]), rot + a, .96);
    b += shape(cs(F([[0, -94], [38, -80], [58, -44], [54, 4], [44, 56], [24, 90], [0, 98], [-24, 90], [-44, 56], [-54, 4], [-58, -44], [-38, -80]])), O);
    b += almofadas(...F([0, -34]), rot + a, 1.12);
  }
  // cabeça
  b += cara(...T([-6, -232]), rot + 8, 1.46, { cria: true, bigL: .92, umTraco: true, tufos: false, C, sw: SW, vira: 8, baixa: 6, olhar: [3, 3] });
  return page(b, SW);
};

/** Risca de tigrado: cunha fechada que nasce em pts[0] e acaba em bico. */
const risca = (pts, w, o = {}) => shape(ribbon(pts, (t) => w * Math.pow(1 - t, o.e ?? .7) * (o.gota ? Math.min(1, t * 4 + .1) : 1) + .6, 7), o);
/** Casa vista de frente: empena (tipo 0) ou telhado de duas águas de lado (tipo 1), com janelas e chaminé. */
function casa(x, y, w, h, t, o = {}) {
  const { tipo = 0, jan = [[.5, .3]], sw, ch, jw = 26, jh = 34, telhas = 2 } = o; let r = '';
  if (ch != null) { const cx = x + w * ch, a = y - h - t * (tipo ? .8 : 1 - Math.abs(ch - .5) * 1.4); r += shape(`M${f(cx - 11)} ${f(a + 60)}V${f(a - 22)}H${f(cx + 11)}V${f(a + 60)}Z`, { sw }) + shape(rr(f(cx - 16), f(a - 34), 32, 13, 3), { sw }); }
  r += shape(poly(tipo ? [[x, y], [x, y - h], [x + w, y - h], [x + w, y]] : [[x, y], [x, y - h], [x + w / 2, y - h - t], [x + w, y - h], [x + w, y]]), { sw });
  if (tipo) {
    const d = poly([[x - 12, y - h], [x + 16, y - h - t], [x + w - 16, y - h - t], [x + w + 12, y - h]]); let q = '';
    const n = Math.round(w / 30), rh = t / telhas;
    for (let j = 0; j < telhas; j++) for (let i = -1; i <= n; i++) { const ww = (w + 24) / n, a = x - 12 + (i + (j % 2) * .5) * ww, b = y - h - t + j * rh; q += line(`M${f(a)} ${f(b)}V${f(b + rh * .55)}Q${f(a + ww / 2)} ${f(b + rh * 1.25)} ${f(a + ww)} ${f(b + rh * .55)}`, sw); }
    r += inside(d, q, { sw });
  } else r += shape(poly([[x - 14, y - h + 8], [x + w / 2, y - h - t - 14], [x + w + 14, y - h + 8], [x + w + 4, y - h + 20], [x + w / 2, y - h - t + 6], [x - 4, y - h + 20]]), { sw });
  for (const [a, b, k] of jan) { const X0 = x + w * a - jw / 2, Y0 = y - h + h * b; r += shape(k ? `M${f(X0)} ${f(Y0 + jh)}V${f(Y0 + jw / 2)}A${jw / 2} ${jw / 2} 0 0 1 ${f(X0 + jw)} ${f(Y0 + jw / 2)}V${f(Y0 + jh)}Z` : `M${f(X0)} ${f(Y0)}h${jw}v${jh}h${-jw}Z`, { sw }) + line(`M${f(X0 + jw / 2)} ${f(Y0)}v${jh}`, sw); }
  return r;
}
/** Vaso de barro com aro. */
const vaso = (x, y, w, h, o = {}) => shape(cs([[x - w * .42, y - h * .74, 1], [x - w * .3, y, 1], [x + w * .3, y, 1], [x + w * .42, y - h * .74, 1]]), o) + (o.faixa ? inside(cs([[x - w * .42, y - h * .74, 1], [x - w * .3, y, 1], [x + w * .3, y, 1], [x + w * .42, y - h * .74, 1]]), o.faixa, o) : '') + shape(rr(f(x - w / 2), f(y - h), f(w), f(h * .27), 6), o);

// ================= JANELA (nível 2) =================
PAG.janela = () => {
  const SW = 4, C = 5.8, O = { sw: C }; let b = '';
  // ---------- céu, lua, telhados ----------
  let v = '';
  v += circle(642, 226, 96) + circle(596, 214, 24) + circle(668, 162, 13) + circle(690, 232, 18) + circle(622, 274, 11);
  const nuvem = (x, y, s, q = 1) => shape(cs(X(x, y, 0, s * q, s)([[-120, 0, 1], [-112, -26], [-84, -32], [-70, -22, 1], [-58, -58], [-14, -66], [12, -42, 1], [36, -60], [72, -44], [76, -20, 1], [100, -26], [122, 0, 1], [0, 6]])));
  v += nuvem(770, 304, .95) + nuvem(300, 206, .86, -1);
  for (const [x, y, R, a] of [[430, 122, 22, 8], [520, 200, 15, 20], [372, 286, 15, 0], [506, 322, 17, 12], [196, 292, 14, 10]]) if (R) v += estrela(x, y, R, a);
  v += casa(420, 760, 100, 300, 96, { jan: [[.5, .06, 1]], ch: null });
  v += casa(690, 760, 90, 330, 110, { jan: [[.5, .1, 1]], ch: null });
  v += casa(500, 760, 200, 230, 76, { tipo: 1, jan: [[.2, .1], [.5, .1], [.8, .1]], ch: .7 });
  v += casa(764, 760, 150, 236, 100, { jan: [[.3, .1], [.7, .1]], ch: .78 });
  const vao = 'M112 760V440A388 372 0 0 1 888 440V760Z', fora = 'M66 760V440A434 416 0 0 1 934 440V760Z';
  b += shape(rr(22, 10, 956, 968, 26), O);
  for (const [x, y] of [[46, 36], [80, 78], [46, 120], [112, 36], [896, 36], [862, 78], [896, 120], [830, 36]]) b += shape(rr(x, y, 58, 36, 5));
  b += shape(fora, O) + inside(vao, v, O);
  // ---------- parapeito e azulejos ----------
  b += shape('M22 846H978V978H22Z', O);
  for (let i = 0; i < 7; i++) {
    const x = 22 + (i + .5) * 956 / 7, y = 912, w = 956 / 14; b += line(`M${f(x + w)} 846V978`);
    b += shape(cs([[x, y - 62, 1], [x + 20, y - 22], [x + 64, y, 1], [x + 20, y + 22], [x, y + 62, 1], [x - 20, y + 22], [x - 64, y, 1], [x - 20, y - 22]])) + circle(x, y, 15);
  }
  b += shape(rr(22, 812, 956, 34, 8), O) + shape(rr(10, 752, 980, 62, 12), O);
  // ---------- planta da esquerda ----------
  const ger = (x, y, R, rot = 0) => { let r = ''; const k = X(x, y, rot, R); const l = []; for (let i = 0; i < 7; i++) { const a = (-90 + (i - 3) * 46) * G, c = Math.cos(a), s = Math.sin(a); if (i) l.push([Math.cos(a - 23 * G) * .8, Math.sin(a - 23 * G) * .8, 1]); l.push([c, s]); } l.push([0, .3, 1]); r += shape(cs(k(l))); for (const i of [-2, 0, 2]) { const a = (-90 + i * 46) * G; r += line(poly(k([[0, .25], [Math.cos(a) * .58, Math.sin(a) * .58]]), false)); } return r; };
  const haste = (l) => shape(ribbon(l, (t) => lerp(11, 8, t)));
  b += haste([[112, 640], [104, 540], [104, 440], [116, 380]]) + haste([[120, 640], [70, 560], [58, 500]]) + haste([[126, 640], [160, 560], [176, 500]]);
  for (const [x, y, R, a] of [[70, 520, 44, -30], [172, 520, 42, 26], [64, 600, 42, -48], [172, 598, 40, 48], [118, 572, 46, 4]]) b += ger(x, y, R, a);
  b += ger(74, 462, 34, -40) + ger(152, 458, 34, 34);
  for (const [x, y, R, a] of [[92, 392, 32, 0], [146, 384, 32, 30], [118, 346, 33, 10], [122, 412, 30, 50]]) b += place(flower([[5, R, R * 1.05]], R * .28, { rot: a }), x, y);
  b += vaso(118, 752, 118, 122, { sw: SW + .8, faixa: line('M50 690L78 722L106 690L134 722L162 690L190 722') });
  // ---------- planta da direita ----------
  for (const [x, y, a, L, W, bd] of [[862, 660, -110, 200, 52, .06], [892, 660, -72, 186, 50, -.06], [876, 664, -92, 260, 58, .03], [846, 668, -130, 124, 44, .08], [906, 668, -56, 100, 40, -.08]]) b += fo(x, y, a, L, W, { bend: bd, mid: .86 });
  b += vaso(878, 752, 112, 112, { sw: SW + .8, faixa: line('M812 712H950') + [852, 878, 904].map((x) => circle(x, 732, 8)).join('') });

  // ---------- gato ----------
  const k = cs, cima = [[372, 520], [430, 496], [500, 512], [580, 524], [660, 510], [730, 522], [784, 578], [806, 660]], baixo = [[330, 770], [400, 790], [480, 790], [560, 790], [640, 790], [720, 790], [770, 790], [800, 780]];
  // braço de lá, esticado no parapeito
  b += shape(k([[300, 650], [258, 684], [214, 700], [184, 716], [178, 740], [200, 756], [250, 756], [330, 752], [370, 700]]), O) + line(k([[186, 731, 1], [198, 727], [208, 730, 1]], false)) + line(k([[184, 744, 1], [198, 741], [210, 744, 1]], false));
  const corpo = k([...cima, [796, 726], [764, 756], [600, 758], [420, 758], [310, 756], [270, 700], [262, 620], [300, 556]]), R = rede(cima, baixo); let m = '';
  for (const [u, l, w] of [[.2, .42, 30], [.33, .5, 32], [.46, .5, 32], [.57, .36, 28]]) m += risca([R(u, -.06), R(u + .012, l * .4), R(u + .002, l * .75), R(u - .02, l)], w);
  b += inside(corpo, m, O);
  // cauda pendente
  const cd = [[770, 700], [806, 752], [806, 830], [764, 892], [700, 904], [664, 868]], ct = (t) => 52 * Math.sqrt(Math.max(.03, 1 - t ** 10)), sc = sample(cd, 20); let q = '';
  for (const t of [.3, .37, .5, .57, .7, .77]) { const [x, y, a] = sc[Math.round(t * (sc.length - 1))]; q += line(spline([[x - Math.sin(a) * 32, y + Math.cos(a) * 32], [x + Math.cos(a) * 9, y + Math.sin(a) * 9], [x + Math.sin(a) * 32, y - Math.cos(a) * 32]])); }
  b += inside(ribbon(cd, ct, 8), q, O);
  // coxa e pé
  const coxa = k([[706, 548], [648, 580], [618, 640], [622, 706], [650, 752], [760, 756], [800, 716], [806, 650], [786, 584], [750, 548]]);
  b += shape(k([[650, 716], [596, 722], [562, 734], [562, 752], [590, 760], [700, 760], [720, 730]]), O) + line(k([[572, 736, 1], [584, 735], [594, 738, 1]], false));
  b += `<clipPath id="coxa"><path d="${coxa}"/></clipPath><g clip-path="url(#coxa)"><path d="${coxa}" fill="#fff" stroke="none"/>` + risca([[830, 610], [770, 606], [716, 618], [676, 650]], 30) + risca([[832, 668], [780, 662], [730, 672], [694, 700]], 28) + risca([[770, 520], [738, 562], [706, 584], [676, 618]], 26) + '</g>';
  b += line(k([[694, 560, 1], [644, 592], [618, 646], [624, 708], [650, 742, 1]], false), C) + line(spline([[660, 510], [730, 522], [784, 578], [806, 660], [796, 726], [766, 758], [724, 769], [684, 771]]), C);
  // braço de cá, pendurado
  const br = k([[420, 566], [446, 630], [446, 694], [416, 744], [366, 772], [352, 806], [354, 846], [348, 876], [318, 888], [286, 878], [280, 850], [288, 810], [284, 760], [290, 700], [318, 620]]);
  b += inside(br, risca([[466, 706], [416, 694], [376, 704], [340, 730]], 26), O);
  b += line(k([[304, 884, 1], [302, 872], [305, 862, 1]], false)) + line(k([[328, 885, 1], [328, 873], [324, 863, 1]], false));
  // peito e coleira
  for (const [x, y, a, L] of [[300, 600, 112, 84], [388, 600, 76, 84], [326, 606, 100, 96], [360, 606, 86, 96]]) b += fo(x, y, a, L, 44, { mid: .7, bend: .04 });
  b += shape(k([[246, 556, 1], [340, 600], [432, 552, 1], [438, 584, 1], [342, 636], [246, 590, 1]]), { sw: SW + .6 });
  b += circle(342, 650, 22, { sw: SW + .6 }) + line('M323 644H361') + circle(342, 657, 4, { fill: '#000' });
  b += cara(338, 484, -5, 1.22, { C, sw: SW, riscas: true, vira: 10, pup: [12.5, 19], umTraco: true });
  return page(b, SW);
};

/** Madeixa longa em S: base larga, ponta em bico, 1 ou 2 linhas interiores soltas. curva em graus por lado. */
function mecha(x, y, a, L, W, curva = 30, o = {}) {
  const pts = [[x, y]]; let A = a, px = x, py = y; const n = 6;
  for (let i = 0; i < n; i++) { A = a + curva * Math.sin((i + .5) / n * Math.PI * 1.7) * (i > 3 ? 1.15 : 1); px += Math.cos(A * G) * L / n; py += Math.sin(A * G) * L / n; pts.push([px, py]); }
  const w = o.bico ? (t) => W * Math.sin(Math.PI * Math.pow(t, .72)) * (1 - .25 * t) + .4 : (t) => W * (.62 + .5 * Math.sin(Math.PI * Math.min(1, t * 1.25 + .1))) * Math.pow(1 - t, .58) + .4;
  let r = shape(ribbon(pts, w, 5), o);
  const s = sample(pts, 10), N = s.length - 1;
  for (const [k, t0, t1] of o.fios ?? [[-.17, .1, .7], [.17, .22, .82]]) {
    const l = []; for (let t = t0; t <= t1 + .001; t += (t1 - t0) / 6) { const [X0, Y0, an] = s[Math.round(t * N)], h = w(t) * k; l.push([X0 - Math.sin(an) * h, Y0 + Math.cos(an) * h]); }
    r += line(spline(l), o.vsw);
  }
  return r;
}
/** Conta de colar e pedras lapidadas. */
const gota = (x, y, R, rot = 0, o = {}) => { const k = X(x, y, rot, R); return shape(cs(k([[0, -1.5, 1], [.72, -.25], [.78, .5], [0, 1.1], [-.78, .5], [-.72, -.25]])), o) + (o.oca === false ? '' : shape(cs(k([[0, -.85, 1], [.38, -.1], [.4, .4], [0, .68], [-.4, .4], [-.38, -.1]])), { sw: o.vsw })); };
const losango = (x, y, a, c, rot = 0, o = {}) => { const k = X(x, y, rot); return shape(poly(k([[0, -c], [a, 0], [0, c], [-a, 0]])), o); };

// ================= RETRATO (nível 3) =================
PAG.retrato = () => {
  const SW = 2.9, C = 4.4, fino = 2.2, r = rng(12); let b = '';
  const cx = 500, cy = 366, S = 1.5;
  // ---------- auréola com fases da lua ----------
  b += circle(cx, 442, 404, { sw: C }) + circle(cx, 442, 332);
  for (let i = 0; i < 24; i++) {
    const a = (i * 15 - 90) * G, x = cx + Math.cos(a) * 368, y = 442 + Math.sin(a) * 368, g = i * 15;
    if (i % 2) b += place(shape(cs([[0, -26, 1], [11, 0], [0, 26, 1], [-11, 0]])), x, y, g) ;
    else { b += circle(x, y, 24); const ph = [0, 1, 2, 3, 2, 1][(i / 2) % 6], q = (i / 2) % 6 > 3 ? -1 : 1; if (ph && ph < 3) b += place(line(`M0 -24Q${q * (ph === 1 ? -30 : 30)} 0 0 24`), x, y, g); if (ph === 3) b += circle(x, y, 11); }
  }
  // leques dos cantos
  for (const [qx, qy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const T = X(qx > 0 ? 30 : 970, qy > 0 ? 30 : 970, 0, qx, qy);
    for (const a of [27, 63, 9, 45, 81]) { const [x, y] = T([0, 0]), z = T([Math.cos(a * G), Math.sin(a * G)]); b += fo(x, y, Math.atan2(z[1] - y, z[0] - x) / G, a % 18 ? 128 : 112, 40, { veins: 0, bend: 0, vsw: fino }); }
    b += circle(...T([0, 0]), 52) + circle(...T([0, 0]), 30);
  }
  // ---------- juba: madeixas de trás ----------
  const esp = (l, j = 1) => l.flatMap((m) => [m, [1000 - m[0], m[1], 180 - m[2], m[3] * r.range(.93, 1.07), m[4], -m[5], m[6]]]);
  const V = { vsw: fino, sw: 3.4 };
  const mec = (l, o = {}) => l.map(([x, y, a, L, W, c]) => mecha(x, y, a, L, W, c, { ...V, ...o })).join('');
  const ponta = ([x, y, a, L, , c]) => { let A = a; for (let i = 0; i < 6; i++) { A = a + c * Math.sin((i + .5) / 6 * Math.PI * 1.7) * (i > 3 ? 1.15 : 1); x += Math.cos(A * G) * L / 6; y += Math.sin(A * G) * L / 6; } return [x, y, A]; };
  const fundo = esp([[530, 560, 80, 320, 112, 14], [565, 540, 52, 340, 112, 22], [590, 480, 28, 330, 106, 26]]).slice(0) , tras = esp([[552, 520, 62, 385, 124, 20], [580, 500, 40, 395, 110, 28], [600, 470, 22, 352, 104, 32], [600, 430, 8, 315, 100, 32], [600, 390, -10, 300, 94, 32]]);
  const P0 = tras.map(ponta), folhagem = (x, y, a, L, W, n = 3) => [-48, 48, 0].slice(3 - n).map((d) => fo(x - Math.cos((a + d) * G) * 10, y - Math.sin((a + d) * G) * 10, a + d, L * (d ? .85 : 1), W, { veins: 2, vsw: fino })).join('');
  P0.forEach(([x, y, a], i) => { b += folhagem(x, y, a + (x > 500 ? 20 : -20), [104, 100, 92, 84, 0][i >> 1], [48, 46, 42, 38, 0][i >> 1]); });
  // grinalda de baixo
  for (const [x, y, a, L, W] of [[348, 876, 118, 80, 44], [384, 896, 96, 68, 42], [420, 896, 62, 70, 42], [430, 890, 20, 84, 40], [580, 896, 118, 68, 42], [572, 890, 160, 84, 40], [616, 900, 84, 68, 42], [654, 878, 58, 82, 44]]) b += fo(x, y, a, L, W, { veins: 2, bend: a > 90 ? -.08 : .08, vsw: fino });
  b += mec(fundo) + mec(tras);
  // flores e botões nas pontas das madeixas
  const tipos = ['malmequer', 'peonia', 'silvestre', 'peonia', 'silvestre', 'malmequer', 'peonia', 'silvestre', 'malmequer', 'peonia'], raio = [36, 44, 34, 46, 40, 36, 46, 36, 34, 40];
  const botao = (x, y, a, k) => { const T = X(x, y, a, k); return shape(cs(T([[-6, 0, 1], [10, -17], [34, -15], [52, 0, 1], [34, 15], [10, 17]]))) + line(cs(T([[8, -15, 1], [26, -4], [50, 0, 1]]), false), fino) + shape(cs(T([[-14, 0, 1], [-4, -15], [18, -17, 1], [10, 0], [18, 17, 1], [-4, 15]]))); };
  P0.forEach(([x, y, a], i) => { if (i > 7) { b += fo(x, y, a - 50, 44, 22, { mid: .7 }) + fo(x, y, a + 50, 44, 22, { mid: .7 }) + botao(x, y, a, 1.05); return; } b += flor[tipos[i]](x, y, raio[i], r.range(0, 60)); });
  for (const [x, y, t, k, a] of [[352, 882, 'silvestre', 36, 10], [414, 906, 'malmequer', 38, 0], [586, 906, 'silvestre', 40, 30], [650, 884, 'peonia', 40, 0]]) b += flor[t](x, y, k, a);
  // peito
  b += mec([[500, 600, 90, 250, 92, 7]]) + mec(esp([[530, 580, 78, 260, 84, 9]])) + mec(esp([[570, 520, 60, 220, 90, 12], [536, 516, 76, 200, 86, 7]])) + mec([[500, 500, 90, 190, 92, -5]]);
  // ---------- colar ----------
  const col = [[352, 560], [410, 640], [500, 676], [590, 640], [648, 560]], cs0 = sample(col, 30), CN = cs0.length - 1;
  b += shape(ribbon(col, () => 44, 8), { sw: 3.4 });
  for (let i = 0; i < 11; i++) { const [x, y, a] = cs0[Math.round((i + .5) / 11 * CN)]; b += i % 2 ? losango(x, y, 11, 17, a / G) : circle(x, y, 10); }
  for (const [t, R] of [[.27, 14], [.385, 17], [.615, 17], [.73, 14]]) { const [x, y, a] = cs0[Math.round(t * CN)]; const px = x - Math.sin(a) * 24, py = y + Math.cos(a) * 24; b += circle(px, py + 4, 7) + gota(px, py + R * 1.5 + 11, R, 0, { vsw: fino }); }
  b += circle(500, 708, 11) + place(flower([[8, 50, 34]], 25, { rot: 22.5 }), 500, 762) + circle(500, 762, 14) + circle(500, 820, 8) + gota(500, 860, 21, 0, { vsw: fino });
  b += mec(esp([[562, 505, 46, 235, 88, 24], [588, 470, 26, 250, 88, 30], [600, 430, 10, 240, 84, 32], [600, 390, -4, 215, 76, 32]]));
  // ---------- cabeça ----------
  const testa = (P, c) => {
    let t = ''; const p1 = (a, z) => P([[a, z]])[0].slice(0, 2);
    // corrente de contas entre as orelhas, com pingentes
    for (const q of [-1, 1]) for (const [a, z, R] of [[32, -42], [46, -50], [58, -60]]) t += circle(...p1(q * a, z), 6 * S);
    for (const q of [-1, 1]) t += gota(...p1(q * 32, -27), 6.5 * S, 0, { oca: false });
    for (const [a, L, W] of [[-150, 32, 14], [-30, 32, 14], [-122, 40, 16], [-58, 40, 16], [-90, 46, 18]]) { const [x, y] = p1(0, -34); t += fo(x, y, a, L * S * .86, W * S, { mid: false, bend: 0 }); }
    t += gota(...p1(0, -27), 11 * S, 0, { vsw: fino }) + circle(...p1(0, -8), 5 * S);
    return t;
  };
  const h = cabeca(cx, cy, 0, S, { C, sw: SW, vira: 0, iris: true, testa, pup: [10, 18.5], bigL: 1.05, semTracos: true, lado: [[0, -80], [36, -79], [74, -60], [98, -28], [112, -4], [136, 16, 1], [110, 8, 1], [122, 32], [146, 58, 1], [106, 40, 1], [112, 68], [130, 100, 1], [92, 66, 1], [96, 90], [114, 122, 1], [70, 85, 1], [68, 102], [80, 126, 1], [44, 94, 1], [24, 103], [0, 106]] });
  b += h.orelhas;
  for (const q of [-1, 1]) for (const [x, y, a, L, W] of [[86, -40, -92, 66, 19], [58, -58, -56, 52, 19], [73, -50, -70, 74, 24]]) b += mecha(cx + q * x * S, cy + y * S, q > 0 ? a : 180 - a, L * S * .84, W * S, q * -9, { fios: [[0, .15, .7]], vsw: fino });
  b += h.rosto;
  // fios soltos que continuam os recortes do pelo das faces
  for (const q of [-1, 1]) for (const l of [[[110, 8], [102, 2], [96, -8]], [[106, 40], [94, 34], [86, 24]], [[92, 66], [80, 62], [70, 52]], [[68, 84], [58, 82], [50, 74]]]) b += ink(l.map(([x, y]) => [cx + q * x * S, cy + y * S]), 4.4, { start: .9, end: .1, peak: .1 });
  return page(inside(rr(30, 30, 940, 940, 46), b, { sw: C }), SW);
};

// ================= LIVRARIA (nível 4) =================
/** Livro em pé (lombada) com nervos e um pequeno ornamento. */
function livro(x, y, w, h, t, sw = 2) {
  let q = '';
  if (t === 0) q += line(`M${f(x)} ${f(y - h * .82)}h${f(w)}M${f(x)} ${f(y - h * .2)}h${f(w)}`, sw);
  if (t === 1) q += line(`M${f(x)} ${f(y - h * .72)}h${f(w)}M${f(x)} ${f(y - h * .28)}h${f(w)}`, sw) + (w > 20 ? losango(x + w / 2, y - h * .5, w * .32, h * .15, 0, { sw }) : '');
  if (t === 2) q += line(`M${f(x)} ${f(y - h * .84)}h${f(w)}M${f(x)} ${f(y - h * .64)}h${f(w)}`, sw);
  if (t === 3 && w > 19) q += circle(x + w / 2, y - h * .74, Math.max(6.2, w * .27), { sw }) + line(`M${f(x)} ${f(y - h * .16)}h${f(w)}`, sw);
  if (t === 4) q += line(`M${f(x)} ${f(y - h * .5)}h${f(w)}`, sw);
  return shape(rr(f(x), f(y - h), f(w), f(h), 3)) + q;
}
/** Pilha de livros deitados: [[dx, largura, altura, lado do miolo], ...] de baixo para cima. */
function pilha(x, y, l, sw = 2) {
  let r = '', Y = y;
  for (const [dx, w, h, q] of l) {
    const X0 = x + dx - w / 2; Y -= h;
    r += shape(rr(f(X0), f(Y), f(w), f(h), 4));
    if (q) { const e = q > 0 ? X0 + w : X0; r += shape(`M${f(e)} ${f(Y + 4)}H${f(e - q * w * .16)}Q${f(e - q * w * .19)} ${f(Y + h / 2)} ${f(e - q * w * .16)} ${f(Y + h - 4)}H${f(e)}Z`, { sw }); }
    const c = X0 + w * (q > 0 ? .1 : q < 0 ? .9 : .15); r += line(`M${f(c)} ${f(Y)}v${f(h)}M${f(X0 + w * .5 + (q || 1) * -w * .12)} ${f(Y)}v${f(h)}`, sw);
  }
  return r;
}
function prateleira(x0, x1, y, H, r, vagas = []) {
  let s = '', x = x0 + 2, ult = -1;
  while (x < x1 - 12) {
    const v = vagas.find(([a, b]) => x + 8 > a && x < b); if (v) { x = v[1]; continue; }
    const lim = Math.min(x1 - 1, ...vagas.filter(([a]) => a > x).map(([a]) => a)), k = r();
    if (k < .1 && lim - x > 74) { const w = r.range(60, 72), hs = [0, 0, 0].map(() => r.range(18, 22)); s += pilha(x + w / 2, y, hs.map((h, i) => [r.range(-3, 3), w - i * 5, h, 0])); x += w + 5; continue; }
    if (k < .22 && lim - x > 52) { const w = r.range(17, 22), h = H * r.range(.68, .78), a = r.range(9, 13); s += place(livro(0, 0, w, h, r.int(0, 4)), x, y - Math.sin(a * G) * w, a); x += w + Math.sin(a * G) * h + 6; continue; }
    let w = r.range(15, 27); if (lim - x - w < 14) w = lim - x; if (w > 34) w = 24; if (w < 10) break;
    let t = r.int(0, 4); if (t === ult) t = (t + 1) % 5; ult = t;
    s += livro(x, y, w, H * r.range(.7, .94), t); x += w;
  }
  return s;
}

// ---------- gatos em poses (base em y = 0, cabeça de raio ~42) ----------
const anel = (pts, w, ts, sw, o = {}) => { const s = sample(pts, 16), N = s.length - 1, W = (t) => w * Math.sqrt(Math.max(.03, 1 - t ** 9)) * Math.sqrt(Math.min(1, t * 9 + .06)) * (o.fina ? lerp(1.15, .85, t) : 1); return inside(ribbon(pts, W, 7), ts.map((t) => { const [x, y, a] = s[Math.round(t * N)]; return line(spline([[x - Math.sin(a) * w * .62, y + Math.cos(a) * w * .62], [x + Math.cos(a) * w * .16, y + Math.sin(a) * w * .16], [x + Math.sin(a) * w * .62, y - Math.cos(a) * w * .62]]), 2); }).join(''), { sw }); };
const KC = 3.3, KF = { sw: KC };
const pose = (x, y, q, s, rot = 0) => { const T = X(x, y, rot, s * q, s); return { T, k: (l, z = true) => cs(T(l), z), m: (pts, w) => risca(T(pts), w * s, { sw: 2 }) }; };
const dedos2 = (T, l) => l.map((d) => line(cs(T(d), false), 2)).join('');
/** Sentado de costas, cauda pendurada. */
function gatoCostas(x, y, q, s) {
  const { T, k, m } = pose(x, y, q, s); let r = '';
  const corpo = k([[0, -134], [-28, -122], [-42, -92], [-54, -54], [-64, -18], [-52, 2], [0, 5], [52, 2], [64, -18], [54, -54], [42, -92], [28, -122]]);
  r += inside(corpo, m([[0, -140], [1, -90], [0, -44]], 15) + [-1, 1].map((e) => m([[e * 62, -76], [e * 38, -72], [e * 18, -58]], 13) + m([[e * 72, -42], [e * 44, -40], [e * 20, -26]], 14)).join(''), KF);
  r += anel(T([[10, -4], [34, 8], [40, 44], [26, 84], [34, 112], [58, 116]]), 19 * s, [.3, .42, .58, .7, .84], KC);
  for (const e of [-1, 1]) r += shape(k([[e * 8, -172, 1], [e * 22, -196], [e * 38, -212, 1], [e * 43, -188], [e * 40, -152, 1]]), KF);
  r += shape(k([[0, -186], [-26, -182], [-43, -162], [-45, -140], [-30, -120], [0, -113], [30, -120], [45, -140], [43, -162], [26, -182]]), KF);
  return r + m([[0, -187], [0, -168], [1, -146]], 12) + [-1, 1].map((e) => m([[e * 18, -184], [e * 17, -168], [e * 13, -152]], 10)).join('');
}
/** A trepar um escadote, de costas, a olhar para trás. */
function gatoTrepa(x, y, q, s) {
  const { T, k, m } = pose(x, y, q, s); let r = '';
  // braços
  r += shape(k([[-34, -90], [-50, -130], [-58, -180], [-62, -226], [-64, -246], [-52, -260], [-34, -258], [-28, -244], [-32, -222], [-28, -170], [-8, -124]]), KF) + dedos2(T, [[[-52, -258, 1], [-51, -250], [-52, -244, 1]], [[-41, -259, 1], [-41, -251], [-41, -245, 1]]]);
  r += shape(k([[10, -100], [36, -116], [46, -150], [44, -178], [54, -192], [72, -190], [78, -176], [74, -150], [64, -112], [36, -74]]), KF) + dedos2(T, [[[55, -190, 1], [56, -182], [55, -176, 1]], [[66, -190, 1], [66, -182], [65, -176, 1]]]);
  // cauda
  r += anel(T([[4, 0], [16, 34], [44, 62], [50, 96], [28, 118], [6, 106]]), 20 * s, [.28, .4, .56, .68, .82], KC);
  // pernas
  r += shape(k([[-40, -28], [-56, 6], [-54, 42], [-46, 70], [-50, 88], [-36, 97], [-14, 94], [-10, 80], [-16, 56], [-6, 6]]), KF) + dedos2(T, [[[-37, 95, 1], [-36, 87], [-37, 82, 1]], [[-25, 96, 1], [-25, 88], [-26, 82, 1]]]);
  r += shape(k([[8, -10], [18, 6], [26, 10], [24, 20], [34, 28], [54, 26], [60, 14], [56, -4], [50, -30], [30, -40]]), KF) + dedos2(T, [[[36, 26, 1], [37, 19], [36, 15, 1]], [[47, 26, 1], [47, 19], [46, 15, 1]]]);
  const corpo = k([[-26, -130], [-42, -100], [-46, -60], [-52, -24], [-38, 6], [0, 14], [38, 4], [50, -26], [44, -62], [42, -96], [28, -128], [0, -138]]);
  r += inside(corpo, m([[0, -120], [2, -70], [0, -20]], 14) + [-1, 1].map((e) => m([[e * 58, -84], [e * 34, -80], [e * 14, -66]], 13) + m([[e * 62, -48], [e * 36, -46], [e * 14, -32]], 14) + m([[e * 62, -14], [e * 38, -14], [e * 16, -2]], 12)).join(''), KF);
  const [hx, hy] = T([0, -148]);
  return r + cara(hx, hy, 8 * q, .43 * s, { C: KC, sw: 2, vira: 14 * q, simples: true, riscas: false, bigL: .8 });
}
/** Deitado em pão, a dormir, com a cauda a pender. */
function gatoPao(x, y, q, s, o = {}) {
  const { T, k, m } = pose(x, y, q, s); let r = '';
  if (o.cauda !== false) r += anel(T(o.cauda ?? [[74, -14], [98, 4], [98, 40], [84, 72], [94, 96]]), 19 * s, [.3, .45, .6, .75, .88], KC);
  const corpo = k([[-86, 2], [-96, -30], [-78, -62], [-34, -80], [20, -86], [66, -74], [94, -42], [97, -14], [84, 1], [40, 4], [-40, 4]]);
  r += inside(corpo, o.liso ? line(spline(T([[24, -8], [22, -40], [48, -58], [80, -50]])), 2.6) : [[-6, 15], [18, 15], [42, 15], [66, 14]].map(([a, w]) => m([[a + 6, -96], [a + 2, -70], [a - 8, -46]], w)).join('') + line(spline(T([[36, 4], [26, -20], [40, -40], [64, -44]])), 2.6), KF);
  r += shape(k([[-30, 2], [-34, -8], [-20, -14], [4, -12], [10, -2], [4, 4], [-20, 5]]), KF) + shape(k([[-84, 4], [-88, -6], [-72, -12], [-48, -10], [-42, 0], [-52, 5]]), KF);
  const [hx, hy] = T([-52, -46]);
  return r + cara(hx, hy, -6 * q, .42 * s, { C: KC, sw: 2, vira: -10 * q, baixa: 8, sono: o.sono !== false, simples: true, riscas: !o.liso, bigL: .8, cria: o.cria, tufos: o.cria ? false : undefined });
}
/** Enroscado a dormir. */
function gatoNovelo(x, y, q, s) {
  const { T, k, m } = pose(x, y, q, s); let r = '';
  const corpo = k([[-92, -20], [-88, -56], [-52, -88], [4, -98], [60, -88], [98, -54], [102, -18], [76, 2], [0, 8], [-66, 4]]);
  r += inside(corpo, [-22, 6, 34].map((a) => m([[a + 8, -110], [a + 6, -84], [a - 6, -58]], 17)).join('') + m([[112, -52], [86, -54], [60, -46]], 16) + m([[70, -100], [58, -80], [40, -64]], 16) + line(spline(T([[104, -2], [60, -4], [26, -20], [24, -46], [52, -60], [84, -52]])), 2.6), KF);
  r += anel(T([[98, -22], [84, 2], [40, 12], [-10, 12], [-44, 4]]), 25 * s, [.2, .34, .5, .64, .8], KC);
  const [hx, hy] = T([-54, -34]);
  return r + cara(hx, hy, -14 * q, .44 * s, { C: KC, sw: 2, vira: 8 * q, baixa: 6, sono: true, simples: true, riscas: true, bigL: .8 });
}
/** A espreguiçar-se: peito no chão, garupa no ar. */
function gatoEstica(x, y, q, s) {
  const { T, k, m } = pose(x, y, q, s); let r = '';
  r += anel(T([[128, -122], [156, -146], [166, -184], [148, -216], [118, -220], [112, -200]]), 19 * s, [.24, .38, .52, .66, .8], KC);
  // pernas do lado de lá
  r += shape(k([[96, -84], [84, -50], [92, -24], [76, -12], [72, 0], [90, 3], [112, 0], [116, -26], [120, -70]]), KF);
  r += shape(k([[-40, -40], [-100, -34], [-158, -30], [-182, -24], [-184, -12], [-160, -8], [-60, -6]]), KF);
  const corpo = k([[-86, -84], [-40, -88], [10, -98], [58, -122], [100, -144], [134, -138], [150, -110], [148, -78], [130, -52], [138, -30], [146, -12], [140, 2], [112, 4], [98, 0], [102, -12], [110, -22], [100, -46], [84, -66], [56, -66], [22, -46], [-12, -18], [-44, -2], [-80, -8], [-104, -36]]);
  r += inside(corpo, [[-18, 15], [12, 15], [42, 16], [72, 16]].map(([a, w], i) => m([[a + 4, -100 - i * 13], [a + 8, -80 - i * 10], [a + 2, -58 - i * 7]], w)).join('') + m([[160, -108], [136, -106], [112, -96]], 15) + m([[162, -78], [138, -78], [116, -70]], 14), KF);
  r += shape(k([[-20, -58], [-14, -30], [-24, -8], [-60, 2], [-140, 6], [-172, 6], [-180, -4], [-172, -14], [-140, -14], [-84, -20], [-62, -38], [-52, -60]]), KF);
  r += dedos2(T, [[[-179, -2, 1], [-170, -4], [-166, -3, 1]], [[-176, 4, 1], [-168, 2], [-164, 2, 1]], [[118, 3, 1], [119, -4], [118, -8, 1]], [[129, 3, 1], [130, -4], [129, -8, 1]]]);
  const [hx, hy] = T([-88, -76]);
  return r + cara(hx, hy, -4 * q, .46 * s, { C: KC, sw: 2.1, vira: -16 * q, simples: true, riscas: true, bigL: .85 });
}
/** A espreitar por cima de uma borda (y = borda): cabeça e duas patas. */
function espreita(x, y, s, o = {}) {
  let r = cara(x, y - 34 * s / .42, o.rot ?? 0, s, { C: KC, sw: 2, simples: true, bigL: .8, ...o });
  if (o.patas !== false) for (const q of [-1, 1]) { const u = x + q * 60 * s / .42 * .62; r += shape(cs([[u - 14, y - 8], [u, y - 15], [u + 14, y - 8], [u + 13, y + 9], [u, y + 13], [u - 13, y + 9]]), KF) + line(`M${f(u - 4.5)} ${f(y + 3)}v8M${f(u + 4.5)} ${f(y + 3)}v8`, 2); }
  return r;
}
function globo(x, y, R, sw = 2) {
  let r = shape(cs([[x - 8, y + R, 1], [x - 5, y + R + 40], [x - 9, y + R + 74, 1], [x + 9, y + R + 74, 1], [x + 5, y + R + 40], [x + 8, y + R, 1]])) + ellipse(x, y + R + 40, 12, 7) + shape(cs([[x - 46, y + R + 90, 1], [x - 30, y + R + 78], [x, y + R + 72], [x + 30, y + R + 78], [x + 46, y + R + 90, 1]]));
  r += shape(`M${f(x + R * .68)} ${f(y - R * 1.04)}A${R * 1.24} ${R * 1.24} 0 1 1 ${f(x - R * .68)} ${f(y + R * 1.04)}L${f(x - R * .54)} ${f(y + R * .9)}A${R * 1.1} ${R * 1.1} 0 1 0 ${f(x + R * .54)} ${f(y - R * .9)}Z`);
  const T = X(x, y, 24, R / 100), k = (l) => shape(cs(T(l)), { sw });
  r += inside(cs(T([[0, -100], [71, -71], [100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71]])), k([[-70, -76], [-20, -80], [-8, -46], [-34, -30], [-30, -6], [-52, 4], [-80, -20], [-96, -50]]) + k([[-40, 14], [-10, 18], [2, 42], [-14, 78], [-34, 60], [-44, 36]]) + k([[18, -66], [60, -74], [92, -30], [78, -6], [52, -14], [58, 20], [34, 50], [16, 18], [6, -10], [22, -34]]) + k([[62, 40], [84, 36], [80, 62], [60, 66]]), { sw: KC });
  return r;
}
function bule(x, y, s) { // base em y
  const T = X(x, y, 0, s), k = (l, z = true) => cs(T(l), z); let r = '';
  r += shape(k([[34, -60, 1], [66, -66], [76, -40], [58, -18], [36, -14, 1], [38, -24, 1], [54, -30], [62, -44], [54, -54], [36, -48, 1]]));
  r += shape(k([[-34, -18, 1], [-58, -28], [-64, -56], [-82, -66, 1], [-66, -76, 1], [-46, -62], [-34, -44, 1]]));
  r += inside(k([[-30, 0, 1], [-44, -24], [-40, -54], [-22, -70, 1], [22, -70, 1], [40, -54], [44, -24], [30, 0, 1]]), place(flower([[5, 21 * s, 22 * s]], 7.5 * s), ...T([0, -36])) + line(spline(T([[-60, -58], [0, -54], [60, -58]])), 2) + line(spline(T([[-60, -14], [0, -10], [60, -14]])), 2), { sw: 3 });
  return r + shape(k([[-25, -70, 1], [-14, -84], [0, -88], [14, -84], [25, -70, 1]])) + circle(...T([0, -94]), 7 * s);
}

PAG.livraria = () => {
  const SW = 2.4, r = rng(77); let b = '';
  // ---------- parede, chão ----------
  for (let i = 0; i < 9; i++) b += line(`M${412 + i * 32} 30V480`, 2);
  b += shape('M20 700H980V980H20Z');
  for (const [a, z] of [[60, -160], [160, 0], [260, 160], [360, 320], [460, 460], [540, 560], [640, 700], [740, 850], [840, 1010], [930, 1150]]) b += line(`M${a} 700L${z} 980`);
  // ---------- estantes ----------
  const estante = (x, w, vagas = {}) => {
    let s = shape(`M${x} 78H${x + w}V712H${x}Z`, { sw: 3.2 });
    for (let j = 0; j < 5; j++) { const y0 = 92 + j * 122, y1 = y0 + 108; s += shape(`M${x + 14} ${y0}H${x + w - 14}V${y1}H${x + 14}Z`) + prateleira(x + 14, x + w - 14, y1, 104, r, vagas[j] ?? []); }
    return s + shape(rr(x - 8, 60, w + 16, 20, 4), { sw: 3.2 }) + shape(rr(x - 4, 700, w + 8, 16, 3), { sw: 3.2 });
  };
  b += estante(44, 352, { 1: [[300, 382]], 2: [[336, 382]] });
  b += estante(666, 294, { 0: [[684, 720]], 1: [[700, 776], [790, 886]], 3: [[860, 950]] });
  // objetos nas prateleiras
  b += ampulheta(342, 322, .92) + espreita(838, 322, .46, { vira: -8 });
  b += vela(702, 200) + ratinho(360, 444, .92, -1);
  // um gato metido de cabeça na prateleira: só se vê a garupa
  { const T = X(738, 322, 0, 1), k = (l) => cs(T(l));
    b += inside(k([[-34, 0, 1], [-36, -36], [-24, -66], [0, -78], [24, -66], [36, -36], [34, 0, 1]]), [-1, 1].map((e) => risca(T([[e * 44, -50], [e * 26, -50], [e * 12, -42]]), 13, { sw: 2 }) + risca(T([[e * 48, -26], [e * 30, -28], [e * 16, -20]]), 13, { sw: 2 })).join(''), KF);
    for (const e of [-1, 1]) b += shape(k([[e * 8, -2], [e * 9, -13], [e * 21, -18], [e * 33, -13], [e * 34, -2], [e * 21, 5]]), KF) + line(`M${738 + e * 17} 317v7M${738 + e * 25} 317v7`, 2);
    b += anel(T([[0, -56], [2, -20], [-4, 18], [-10, 48], [4, 74], [24, 70]]), 17, [.26, .42, .58, .72, .85], KC); }
  // ---------- janela com banco ----------
  const jan = 'M424 440V230A108 108 0 0 1 640 230V440Z';
  let v = circle(580, 190, 30) + estrela(486, 172, 14, 6) + estrela(478, 238, 13, 20);
  v += casa(430, 460, 60, 110, 44, { jan: [[.5, .14]], jw: 16, jh: 20, ch: null }) + casa(560, 460, 74, 120, 50, { jan: [[.32, .14], [.72, .14]], jw: 15, jh: 20, ch: .8 }) + casa(486, 460, 80, 70, 26, { tipo: 1, jan: [], ch: .3, telhas: 2 });
  b += shape('M410 452V230A122 122 0 0 1 654 230V452Z', { sw: 3.2 }) + inside(jan, v, { sw: 3 }) + line('M532 122V440M424 300H640', 5);
  b += shape(rr(404, 440, 256, 18, 4), { sw: 3.2 });
  b += shape('M412 520H654V712H412Z', { sw: 3 });
  for (let i = 0; i < 2; i++) { const x = 424 + i * 112; b += shape(rr(x, 548, 106, 150, 5)) + shape(rr(x + 13, 561, 80, 124, 4), { sw: 2 }) + circle(x + (i ? 6 : 100), 622, 0.1); }
  b += shape(rr(406, 494, 254, 34, 14), { sw: 3 }) + [452, 490, 576, 614].map((x) => line(`M${x} 494v34`, 2)).join('');
  // planta na janela
  for (const [a, L] of [[-150, 44], [-30, 44], [-122, 54], [-58, 54], [-90, 60]]) b += fo(446, 456, a, L, 19, { mid: .8, bend: a < -90 ? .1 : -.1, vsw: 2 });
  b += vaso(446, 496, 46, 46);
  b += gatoCostas(546, 498, 1, .98);
  // ---------- escadote e gato que trepa ----------
  const pe = [[176, 770], [204, 80]], pd = [[304, 770], [276, 80]], P = (l, t) => [lerp(l[0][0], l[1][0], t), lerp(l[0][1], l[1][1], t)];
  for (let i = 0; i < 9; i++) { const t = (770 - (726 - i * 76)) / 690, [a, y] = P(pe, t), [z] = P(pd, t); b += shape(`M${f(a)} ${f(y - 6)}H${f(z)}V${f(y + 6)}H${f(a)}Z`); }
  for (const l of [pe, pd]) b += shape(poly([[l[0][0] - 8, l[0][1]], [l[1][0] - 7, l[1][1]], [l[1][0] + 7, l[1][1]], [l[0][0] + 8, l[0][1]]]), { sw: 3 });
  b += gatoTrepa(238, 390, 1, 1.02);
  // gato a dormir no topo da prateleira
  // ---------- tapete ----------
  const tx = 520, ty = 862, E = (R, a) => [tx + Math.cos(a) * R, ty + Math.sin(a) * R * .27], el = (R) => cs(Array.from({ length: 24 }, (_, i) => E(R, i / 24 * TAU2)));
  b += shape(el(440), { sw: 3.2 });
  const Nt = 44; for (let i = 0; i < Nt; i++) { const a = i / Nt * TAU2, d = TAU2 / Nt; b += line(poly([E(440, a), E(396, a + d / 2), E(440, a + d)], false), 2); }
  b += shape(el(396)) + shape(el(372));
  for (let i = 0; i < 22; i++) { const a = i / 22 * TAU2, d = TAU2 / 44; b += shape(cs([[...E(328, a - d * .92), 1], E(356, a), [...E(328, a + d * .92), 1], E(300, a)]), { sw: 2 }); }
  b += shape(el(284));
  // ---------- globo, mesa de chá ----------
  b += globo(372, 640, 48);
  b += shape(cs([[522, 690, 1], [518, 740], [510, 770], [486, 790, 1], [574, 790, 1], [550, 770], [542, 740], [538, 690, 1]]), { sw: 3 });
  const toalha = [[446, 664, 1], [448, 704, 1]]; for (let i = 0; i < 7; i++) { const x = 448 + i * 23.5; toalha.push([x + 11.7, 722 - Math.abs(3 - i) * 2], [x + 23.5, 706, 1]); }
  b += shape(cs([...toalha, [614, 664, 1]]), { sw: 3 }) + shape('M446 662A84 17 0 0 0 614 662A84 17 0 0 0 446 662Z', { sw: 3 });
  for (let i = 0; i < 6; i++) b += circle(471 + i * 23.5, 700, 5.4, { sw: 2 });
  b += bule(498, 668, .8);
  b += shape(cs([[566, 646, 1], [568, 664], [582, 672], [596, 664], [598, 646, 1]])) + shape(cs([[598, 650, 1], [612, 650], [610, 662], [595, 665, 1], [603, 658], [598, 655, 1]]));
  // ---------- candeeiro e poltrona ----------
  b += shape('M652 470H660V800H652Z') + shape(cs([[630, 812, 1], [640, 800], [672, 800], [682, 812, 1]])) + inside(cs([[632, 396, 1], [680, 396, 1], [712, 474, 1], [656, 482], [600, 474, 1]]), [614, 634, 678, 698].map((x, i) => line(`M${lerp(656, x, .45)} 390L${x} 484`, 2)).join(''), { sw: 3 });
  for (let i = 0; i < 7; i++) b += circle(608 + i * 16, 484 + Math.sin(i / 6 * Math.PI) * 5, 5.4, { sw: 2 });
  b += poltrona();
  b += gatoNovelo(806, 770, 1, 1.02);
  // ---------- primeiro plano ----------
  b += pilha(154, 948, [[0, 190, 27, 1], [6, 170, 24, -1], [-6, 176, 26, 1], [4, 150, 22, -1], [-4, 160, 24, 1]]);
  b += gatoPao(152, 826, -1, 1.02, { cauda: [[74, -12], [92, 6], [92, 40], [80, 70], [92, 92]] });
  b += gatoEstica(480, 928, 1, 1.02);
  b += cesto(840, 948) + ratinho(712, 944, 1.05, -1);
  return page(inside(rr(30, 30, 940, 940, 46), b, { sw: 3.4 }), SW);
};
const TAU2 = Math.PI * 2;
function ampulheta(x, y, s) { const T = X(x, y, 0, s), k = (l) => cs(T(l)); return shape(k([[-22, -84, 1], [-22, -64], [-5, -46], [-22, -28], [-22, -8, 1], [22, -8, 1], [22, -28], [5, -46], [22, -64], [22, -84, 1]])) + line(spline(T([[-20, -66], [0, -62], [20, -66]])), 2) + line(spline(T([[-21, -20], [0, -30], [21, -20]])), 2) + shape(k([[-30, -8, 1], [30, -8, 1], [30, 0, 1], [-30, 0, 1]])) + shape(k([[-30, -92, 1], [30, -92, 1], [30, -84, 1], [-30, -84, 1]])); }
function vela(x, y) { return shape(`M${x - 8} ${y - 12}V${y - 52}H${x + 8}V${y - 12}Z`) + shape(cs([[x, y - 82, 1], [x + 8, y - 64], [x, y - 55], [x - 8, y - 64]])) + shape(cs([[x - 17, y - 14, 1], [x + 17, y - 14, 1], [x + 10, y, 1], [x - 10, y, 1]])); }
function poltrona() {
  const C = { sw: 3.4 }; let r = '';
  for (const x of [690, 912]) r += shape(cs([[x - 12, 850, 1], [x - 7, 884, 1], [x + 7, 884, 1], [x + 12, 850, 1]]), C);
  // costas com capitoné
  const costas = cs([[676, 780, 1], [672, 640], [682, 560], [720, 512], [802, 500], [884, 512], [922, 560], [932, 640], [928, 780, 1]]);
  let q = ''; const vx = (i, j) => [802 + (i - 3) * 42 + (j % 2) * 21, 540 + j * 34];
  for (let j = -1; j < 7; j++) for (let i = -1; i < 8; i++) { const a = vx(i, j), d1 = vx(i + (j % 2 ? 1 : 0), j + 1), d2 = vx(i + (j % 2 ? 0 : -1), j + 1); if (j % 2 === -1) continue; q += line(poly([a, d1], false), 2) + line(poly([a, d2], false), 2); }
  r += shape(costas, C) + inside(cs([[700, 780, 1], [696, 640], [706, 576], [736, 536], [802, 526], [868, 536], [898, 576], [908, 640], [904, 780, 1]]), q, { sw: 2.6 });
  // assento e frente
  r += shape('M690 800H914V860H690Z', C) + shape(rr(704, 752, 196, 52, 20), C) + line('M716 832H888', 2);
  // braços
  for (const e of [-1, 1]) { const g = (l) => l.map(([a, y, c]) => [802 + e * a, y, c]); r += shape(cs(g([[92, 860, 1], [94, 760], [84, 730], [86, 694], [112, 676], [142, 690], [150, 722], [142, 760], [142, 860, 1]])), C) + shape(cs(g([[116, 696], [134, 710], [132, 734], [116, 744], [100, 734], [98, 710]])), { sw: 2 }) + circle(802 + e * 116, 720, 9, { sw: 2 }); }
  return r;
}
function cesto(x, y) {
  const c = cs([[x - 66, y - 66, 1], [x - 54, y - 8], [x - 40, y, 1], [x + 40, y, 1], [x + 54, y - 8], [x + 66, y - 66, 1]]); let q = '';
  for (let j = 0; j < 3; j++) for (let i = -4; i <= 4; i++) { const w = 17, X0 = x + (i + (j % 2) * .5) * w, Y0 = y - 58 + j * 20; q += shape(rr(X0 - w / 2, Y0, w, 20, 6), { sw: 2 }); }
  const cesta = inside(c, q, { sw: 3.2 }) + shape(rr(x - 72, y - 78, 144, 17, 8), { sw: 3.2 });
  return espreita(x, y - 92, .44, { cria: true, tufos: false, vira: -8, patas: false }) + cesta + [-1, 1].map((e) => { const u = x + e * 36, v = y - 74; return shape(cs([[u - 14, v - 8], [u, v - 15], [u + 14, v - 8], [u + 13, v + 9], [u, v + 13], [u - 13, v + 9]]), KF) + line(`M${u - 4.5} ${v + 3}v8M${u + 4.5} ${v + 3}v8`, 2); }).join('');
}

/** Ratinho sentado a ler um livro, virado para q. */
function ratinho(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z), F = { sw: 2.6 };
  let r = line(k([[-16, -4, 1], [-30, -2], [-34, -14], [-26, -20, 1]], false), 2.6);
  r += shape(k([[-4, -40], [-18, -24], [-20, -6], [-8, 0], [14, 0], [18, -14], [12, -34]]), F);
  r += shape(k([[-10, -56], [-22, -64], [-22, -48], [-10, -42]]), F);
  r += shape(k([[-12, -44], [-6, -58], [10, -58], [26, -44, 1], [14, -36], [-4, -34]]), F) + shape(k([[-2, -52], [-10, -66], [4, -72], [12, -60], [6, -51]]), F);
  const [a, b] = T([13, -49]), [c, d] = T([26, -44]); r += circle(a, b, 2.3 * s, { fill: '#000', sw: .5 }) + circle(c, d, 2.8 * s, { fill: '#000', sw: .5 });
  r += shape(k([[6, -26, 1], [30, -32, 1], [34, -8, 1], [10, -3, 1]]), F) + line(k([[12, -20, 1], [28, -24, 1]], false), 2);
  return r + shape(k([[-4, 2], [0, -6], [16, -5], [20, 1], [8, 4]]), F);
}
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
  save('gatos-' + k, svg.replace('</g></svg>', brilhos + '</g></svg>')); // brilho dos olhos por cima da tinta
}
await nav.close();
