// Tema CÃES: caes-cachorro (nível 1), caes-teckel (nível 2), caes-retrato (nível 3) e caes-parque (nível 4).
// Uso: node ferramentas/paginas/caes.mjs [cachorro|teckel|retrato|parque]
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
let brilhos = '';
const PAG = {};
const E = (l, q) => l.map((p) => [p[0] * q, ...p.slice(1)]);
/** Olho de cão: íris pintável, pupila preta, brilho e pálpebra carregada. T = transformação local, s = escala. */
function olho(T, x, y, R, q, s, o = {}) {
  const k = (l, z = true) => cs(T(l.map(([a, b, c]) => [x + a * R * q, y + b * R, c])), z), [ox, oy] = o.olhar ?? [0, 0];
  const forma = o.forma ?? [[-1.15, .42, 1], [-.92, -.42], [-.1, -.98], [.8, -.6], [1.2, .2, 1], [.7, .78], [-.2, .95]];
  let r = shape(k(forma), { sw: o.sw });
  const [cx, cy] = T([x + ox * R, y + oy * R]), id = `o${Math.round(cx * 10)}_${Math.round(cy * 10)}`;
  r += `<clipPath id="${id}"><path d="${k(forma)}"/></clipPath><g clip-path="url(#${id})">` + circle(cx, cy, R * s * .86, { sw: o.sw }) + circle(cx, cy, R * s * (o.pupila ?? .56), { fill: '#000', sw: 1 }) + '</g>';
  brilhos += circle(cx - R * s * .24, cy - R * s * .3, Math.max(2.4, R * s * .23), { sw: .2 });
  return r + ink(T(forma.slice(0, 5).map(([a, b]) => [x + a * R * q * 1.03, y + b * R * 1.05])), (o.lid ?? .38) * R * s, { start: .35, end: .3 });
}
/** Flor aberta: pétalas alternadas (umas atrás, outras à frente), nervura curta e miolo. o: { w, rot, prega, anel, bico } */
function flo(x, y, R, n = 6, o = {}) {
  const w = (o.w ?? 1) * Math.PI / n * 1.25, ord = [...Array(n).keys()].filter((i) => i % 2 === 0).concat([...Array(n).keys()].filter((i) => i % 2)), t = o.bico ?? .06;
  let r = '';
  for (const i of ord) {
    const g = X(x, y, i * 360 / n + (o.rot ?? 0), R);
    r += shape(cs(g([[.1, 0, 1], [.42, -w * .42], [.76, -w * .62], [.95, -w * .36], [1 + t, 0, ...(o.ponta ? [1] : [])], [.95, w * .36], [.76, w * .62], [.42, w * .42]])), { sw: o.sw });
    if (o.prega !== 0) r += line(cs(g([[.42, 0, 1], [.58, .02], [.74, 0, 1]]), false), o.vsw ?? o.sw);
  }
  r += circle(x, y, R * (o.c ?? .27), { sw: o.sw });
  return r + (o.anel ? circle(x, y, R * (o.c ?? .27) * .5, { sw: o.sw }) : '');
}

// ================= CACHORRO (nível 1) =================
PAG.cachorro = () => {
  const SW = 5.4, C = 7;
  let b = '';
  // cenário calmo: sol, nuvem e duas colinas
  b += circle(806, 180, 84);
  b += shape(cs([[640, 268, 1], [650, 226], [700, 218], [726, 180], [786, 184], [806, 222], [858, 224], [872, 268, 1], [760, 272]]));
  b += shape(cs([[-20, 640, 1], [150, 560], [420, 590], [700, 540], [1020, 600, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  const caule = (pts) => shape(ribbon(pts, () => 15), { sw: SW });
  // flores altas atrás
  b += caule([[116, 860], [100, 700], [132, 520]]) + fo(106, 742, -28, 130, 62, { bend: -.12, mid: .8 }) + fo(108, 700, -150, 90, 50, { bend: .1, mid: .6 }) + flo(150, 468, 104, 7, { rot: 14 });
  b += caule([[870, 900], [886, 740], [846, 560]]) + fo(884, 760, -146, 110, 56, { bend: .12, mid: .6 }) + flo(844, 466, 104, 8, { rot: 0, w: 1.05 });
  b += shape(cs([[-20, 800, 1], [240, 776], [560, 800], [800, 770], [1020, 780, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // cauda
  b += inside(ribbon([[700, 800], [764, 800], [812, 744], [812, 666], [764, 606]], (t) => lerp(62, 40, t) * (1 - t ** 6) + 1, 8), line(cs([[766, 700, 1], [788, 684], [804, 698], [820, 680], [850, 690, 1]], false)), { sw: C });
  // corpo: dorso em rampa, peito cheio
  const corpo = cs([[330, 470], [320, 560], [350, 640], [400, 740], [440, 830], [600, 880], [700, 862], [742, 790], [730, 690], [680, 590], [600, 500], [500, 440]]);
  b += inside(corpo, shape(cs([[470, 400, 1], [500, 520], [566, 606], [650, 640], [780, 690, 1], [800, 400, 1]])), { sw: C });
  // coxa e pé
  b += line(cs([[726, 690, 1], [676, 662], [612, 668], [556, 710], [532, 780], [554, 850, 1]], false), C);
  b += shape(cs([[496, 872], [506, 844], [548, 830], [620, 838], [690, 846], [716, 866], [690, 888], [600, 898], [522, 899]]), { sw: C });
  b += line('M528 859Q520 875 526 893M556 855Q548 875 556 895');
  // braço esticado (lado de cá)
  b += shape(cs([[398, 560], [386, 660], [392, 760], [390, 826], [372, 862], [384, 896], [430, 906], [476, 894], [486, 858], [472, 822], [478, 740], [500, 650], [496, 560], [450, 520]]), { sw: C });
  b += line('M414 870Q406 886 414 900M446 870Q440 888 448 900');
  // bola e pata em cima dela
  const bx = 226, by = 800, R = 104;
  b += inside(`M${bx - R} ${by}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0Z`, line(`M${bx - 120} ${by + 26}Q${bx} ${by - 46} ${bx + 120} ${by + 10}M${bx - 120} ${by + 62}Q${bx} ${by - 4} ${bx + 120} ${by + 48}`), { sw: C });
  b += shape(cs([[330, 548], [300, 610], [262, 656], [216, 670], [184, 694], [186, 726], [218, 742], [262, 736], [316, 716], [370, 680], [410, 610], [400, 550]]), { sw: C });
  b += line('M206 700Q196 714 202 732M236 698Q228 716 236 736');
  // coleira e medalha
  const h = X(404, 336, -9, 1.32), H = (l, z = true) => cs(h(l), z);
  b += shape(H([[-96, 80, 1], [-60, 116], [0, 136], [60, 120], [100, 70, 1], [124, 116, 1], [66, 188], [0, 206], [-68, 186], [-112, 116, 1]]), { sw: C });
  b += line(H([[-107, 98, 1], [-64, 152], [0, 171], [62, 154], [114, 96, 1]], false), SW);
  const [mx, my] = h([[-4, 216]])[0]; b += circle(mx, my, 28, { sw: SW });
  // cabeça
  b += shape(H([[0, 158], [36, 150], [50, 116], [0, 90], [-50, 116], [-36, 150]]), { sw: C });
  b += shape(H([[-24, 116, 1], [-23, 146], [0, 164], [23, 146], [24, 116, 1]]), { sw: SW }) + line(H([[0, 120, 1], [1, 148, 1]], false));
  b += shape(H(mir([[0, -128], [62, -120], [112, -88], [136, -36], [138, 20], [122, 72], [84, 108], [40, 118], [0, 116]])), { sw: C });
  b += shape(H(mir([[0, -128], [14, -127, 1], [11, -70], [18, -18], [44, 16], [82, 46], [94, 86], [74, 118], [34, 124], [0, 104, 1]])), { sw: SW });
  for (const q of [-1, 1]) b += olho(h, 62 * q, -12, 27, q, 1.8, { olhar: [-.04, .06], pupila: .62, lid: .25, sw: 4.5, forma: [[-1.12, .34, 1], [-.92, -.5], [-.08, -1], [.82, -.62], [1.16, .22, 1], [.72, .82], [-.2, 1]] });
  for (const q of [-1, 1]) b += ink(h(E([[34, -62], [56, -74], [80, -66]], q)), 11);
  b += shape(H(mir([[0, 30], [26, 32], [38, 46], [24, 66], [0, 76]])), { fill: '#000' }); brilhos += ellipse(...h([[-12, 43]])[0], 11, 6, -14, { sw: .3 });
  b += line(H([[0, 74, 1], [0, 104, 1]], false), SW);
  for (const q of [-1, 1]) for (const [a, c] of [[46, 72], [62, 82], [48, 92]]) b += circle(...h([[a * q, c]])[0], 3.4, { fill: '#000', sw: 1 });
  for (const q of [-1, 1]) b += shape(H(E([[70, -112, 1], [118, -122], [164, -92], [194, -26], [208, 52], [194, 118], [160, 142], [130, 116], [118, 58], [122, 2], [106, -52]], q)), { sw: C });
  // primeiro plano: flor grande, folhas e borboleta
  b += fo(840, 950, -150, 130, 60, { mid: false }) + fo(850, 950, -24, 120, 56, { bend: -.1, mid: false }) + flo(846, 888, 86, 6, { rot: 20 });
  const B = X(150, 150, 24, 1.1);
  for (const q of [-1, 1]) b += shape(cs(B(E([[4, -4, 1], [24, -54], [70, -66], [80, -28], [44, 2, 1]], q)))) + shape(cs(B(E([[4, 2, 1], [44, 2], [60, 30], [36, 54], [10, 34]], q))));
  b += shape(cs(B([[0, -34], [7, -10], [5, 34], [0, 48], [-5, 34], [-7, -10]])), { fill: '#000' }) + line(cs(B([[1, -34, 1], [10, -58], [26, -66]]), false), 4) + line(cs(B([[-1, -34, 1], [-10, -58], [-26, -66]]), false), 4);
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

/** Ponto numa rede entre duas curvas: u ao longo, v de cima (0) para baixo (1). */
const rede = (cima, baixo) => {
  const a = sample(cima, 24), b = sample(baixo, 24), em = (l, u) => { const k = Math.max(0, Math.min(1, u)) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(k)); return [lerp(l[i][0], l[i + 1][0], k - i), lerp(l[i][1], l[i + 1][1], k - i)]; };
  return (u, v) => { const p = em(a, u), q = em(b, u); return [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; };
};
/** Madeixa em S, larga na raiz e em bico na ponta. */
const mecha = (x, y, a, len, w, bend = .16, o = {}) => fo(x, y, a, len, w, { bend, mid: false, ...o });
/**
 * Franja de pelo: lado de cima liso ao longo de pts, lado de baixo em madeixas pontiagudas curvas.
 * lado = +1 (à direita da direção de marcha) ou -1. h(t) = comprimento. n madeixas. Devolve um desenho com madeixas fechadas.
 */
function franja(pts, n, h, o = {}) {
  const s = sample(pts, 24), N = s.length - 1, q = o.lado ?? 1, lean = o.lean ?? .5, H = typeof h === 'function' ? h : () => h;
  const em = (t) => s[Math.round(Math.max(0, Math.min(1, t)) * N)];
  const off = (t, d, av) => { const [x, y, a] = em(t); return [x - Math.sin(a) * d * q + Math.cos(a) * av, y + Math.cos(a) * d * q + Math.sin(a) * av]; };
  let d = '', L = '';
  const P = (p) => `${f(p[0])} ${f(p[1])}`, k = o.nota ?? .34;
  const nota = (i) => { const t = i / n; return off(t, i === 0 || i === n ? 0 : H(t) * k, 0); };
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, v = 1 + ((i * 7) % 3 - 1) * .1, hh = H(t) * v, tip = off((i + .7) / n, hh, hh * lean), a = nota(i), b = nota(i + 1);
    const c1 = off((i + .1) / n, hh * .85, hh * lean * .1), c2 = off((i + .86) / n, hh * .42, hh * lean * .2);
    d += `Q${P(c1)} ${P(tip)}Q${P(c2)} ${P(b)}`;
    if (i) { const z = off((i - .25) / n, 0, 0), m = off((i - .02) / n, H(t) * k * .4, 0); L += line(`M${P(a)}Q${P(m)} ${P(z)}`, o.vsw ?? o.sw); }
  }
  const topo = s.filter((_, i) => i % 6 === 0 || i === N);
  return shape(`${spline(topo.slice().reverse())}${d}Z`, { sw: o.C }) + (o.soltas === false ? '' : L);
}
/** Dedaleira: campânulas em cacho ao longo de uma haste. */
function dedaleira(x, y0, y1, n, s, o = {}) {
  let r = '';
  for (let i = 0; i < 3; i++) r += fo(x, y1 - 8 + i * 6, [-90, -125, -55][i], 26 * s, 17 * s, { mid: false, sw: o.sw });
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = lerp(y1 + 26 * s, y0, t), k = s * lerp(.55, 1.12, t), px = x + (o.curva ?? 14) * .5 * Math.sin(Math.PI * (y - y1) / (y0 - y1));
    for (const q of [-1, 1]) { const g = X(px + q * 3, y + q * 6 * s, 0, k * q, k);
      r += shape(cs(g([[0, -8, 1], [22, -14], [40, 2], [54, 26, 1], [40, 40], [22, 38, 1], [10, 16]])), { sw: o.sw }) + shape(cs(g([[22, 38, 1], [30, 24], [54, 26, 1], [42, 42]])), { sw: o.sw }); }
  }
  return r;
}
function tulipa(x, y, s, rot = 0, o = {}) {
  const g = X(x, y, rot, s), k = (l) => shape(cs(g(l)), { sw: o.sw });
  return k([[-12, 0], [-38, -40], [-30, -92, 1], [0, -60], [30, -92, 1], [38, -40], [12, 0]]) + k([[0, 4], [-28, -4], [-44, -44], [-46, -84, 1], [-18, -60], [0, -20]]) + k([[0, 4], [28, -4], [44, -44], [46, -84, 1], [18, -60], [0, -20]]) + k([[0, 6], [-22, -14], [-20, -52], [0, -86, 1], [20, -52], [22, -14]]);
}
const fita = (pts, w, o = {}) => shape(ribbon(pts, typeof w === 'function' ? w : () => w), o);
function borboleta(x, y, rot, s, o = {}) {
  const B = X(x, y, rot, s), w = { sw: o.sw }; let r = '';
  for (const q of [-1, 1]) { r += shape(cs(B(E([[4, -4, 1], [24, -54], [70, -66], [80, -28], [44, 2, 1]], q))), w) + shape(cs(B(E([[4, 2, 1], [44, 2], [60, 30], [36, 54], [10, 34]], q))), w);
    if (o.det !== 0) r += shape(cs(B(E([[26, -22, 1], [40, -46], [62, -50], [64, -30], [44, -14]], q))), w) + circle(...B([34 * q, 25]), 9 * s, w); }
  return r + shape(cs(B([[0, -34], [6, -10], [5, 34], [0, 48], [-5, 34], [-6, -10]])), { fill: '#000', sw: 1 }) + line(cs(B([[1, -34, 1], [10, -58], [26, -66]]), false), o.vsw ?? o.sw) + line(cs(B([[-1, -34, 1], [-10, -58], [-26, -66]]), false), o.vsw ?? o.sw);
}

// ================= TECKEL DE CAMISOLA (nível 2) =================
PAG.teckel = () => {
  const SW = 4, C = 5.4, fino = 3.2, r = rng(5);
  let b = '';
  // ---------- jardim atrás ----------
  b += circle(780, 150, 72);
  b += shape(cs([[560, 224, 1], [570, 190], [612, 182], [636, 146], [694, 150], [714, 186], [762, 190], [774, 224, 1], [670, 228]]));
  b += shape(cs([[-20, 560, 1], [160, 500], [400, 540], [640, 500], [860, 470], [1020, 510, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(cs([[430, 116, 1], [436, 92], [466, 88], [484, 60], [530, 62], [546, 90], [582, 92], [590, 116, 1], [510, 120]]));
  // plantas altas
  b += fita([[330, 700], [340, 480], [338, 260], [332, 96]], (t) => lerp(12, 6, t)) + dedaleira(332, 430, 100, 5, 1.2, { curva: 12 });
  b += fita([[150, 760], [130, 540], [160, 330]], 13) + fo(134, 560, -36, 110, 52, { veins: 0, mid: .7, reach: .7, vsw: fino }) + fo(138, 480, -150, 88, 46, { veins: 2, reach: .7, bend: .1, vsw: fino }) + flo(160, 240, 104, 12, { w: 1.15, c: .36, prega: 0, ponta: 1, bico: .1 });
  b += fita([[498, 700], [510, 520], [486, 340]], 12) + fo(506, 540, -128, 150, 40, { bend: -.12 }) + fo(506, 560, -54, 150, 40, { bend: .12 }) + tulipa(486, 344, 1.25, -4);
  b += fita([[596, 700], [600, 560], [584, 450]], 11) + tulipa(584, 452, .92, 6);
  b += fo(408, 640, -100, 250, 64, { veins: 3, reach: .7, bend: .08, vsw: fino }) + fo(230, 640, -74, 190, 60, { veins: 3, reach: .7, bend: -.08, vsw: fino });
  // caminho
  b += shape(cs([[-20, 742, 1], [240, 724], [560, 734], [800, 716], [1020, 726, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(cs([[-20, 790, 1], [300, 776], [660, 782], [1020, 768, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  // lajes em perspetiva suave
  const L1 = [[-20, 790], [300, 776], [660, 782], [1020, 768]], L2 = [[-20, 900], [300, 892], [660, 898], [1020, 884]], P = rede(L1, L2);
  b += line(spline(Array.from({ length: 12 }, (_, i) => P(i / 11, .47)))) + line(spline(L2));
  for (const u of [.13, .43, .8]) b += line(poly([P(u, 0), P(u - .012, .47)], false));
  for (const u of [.24, .62, .84]) b += line(poly([P(u, .47), P(u - .014, 1)], false));

  // ---------- teckel ----------
  const S = { sw: C };
  // cauda em pluma
  const fora = b, luz = brilhos; b = ''; brilhos = '';
  const tl = [[256, 552], [196, 556], [146, 520], [120, 456], [132, 380]];
  b += franja(tl, 6, (t) => 22 + 56 * Math.sin(Math.PI * Math.min(1, t * .85 + .08)), { lado: -1, lean: 1, nota: .42, C, sw: SW }) + fita(tl, (t) => lerp(42, 14, t) * (1 - t ** 8) + 2, S);
  // pernas do lado de lá
  const pe = (d) => line(d, fino);
  b += shape(cs([[318, 640, 1], [338, 700], [330, 740], [338, 776], [352, 798], [398, 800], [410, 784], [396, 766], [384, 744], [394, 700], [410, 640, 1]]), S) + pe('M380 774Q374 786 378 798M396 772Q392 784 396 796');
  b += shape(cs([[676, 620, 1], [716, 690], [744, 724], [764, 746], [784, 766], [824, 764], [834, 746], [816, 732], [796, 716], [776, 684], [756, 620, 1]]), S) + pe('M806 736Q804 750 810 762M820 740Q820 750 824 758');
  // quartos traseiros e ventre
  b += shape(cs([[250, 516], [206, 550], [196, 610], [220, 670], [300, 700], [400, 690], [430, 600], [400, 510], [320, 500]]), S);
  b += franja([[640, 700], [520, 712], [400, 700], [300, 676]], 5, 48, { lado: -1, lean: .5, C, sw: SW });
  b += franja([[232, 566], [200, 620], [202, 680], [214, 730]], 4, 40, { lado: 1, lean: .9, C, sw: SW });
  // perna de trás, em passada: coxa, curvilhão e pata
  b += shape(cs([[236, 560], [262, 526], [322, 528], [360, 580], [352, 640], [312, 682], [270, 706], [244, 736], [236, 764], [250, 786], [240, 804], [196, 806], [176, 796], [184, 778], [196, 762], [196, 730], [200, 700], [196, 650], [206, 600]]), S);
  b += pe('M196 780Q190 792 194 804M212 782Q208 792 212 804');
  b += line(cs([[262, 584, 1], [254, 632], [272, 668, 1]], false), fino) + line(cs([[298, 570, 1], [288, 622], [302, 656, 1]], false), fino) + line(cs([[332, 584, 1], [324, 612], [328, 640, 1]], false), fino);
  // pescoço e peito com pelo comprido
  b += shape(cs([[652, 430, 1], [664, 390], [690, 330], [780, 350], [800, 440], [780, 510], [730, 560], [690, 600], [640, 600], [600, 500, 1]]), S);
  b += franja([[806, 540], [796, 610], [752, 676], [670, 712]], 5, 50, { lado: -1, lean: .5, C, sw: SW });
  // camisola
  const cima = [[336, 508], [420, 500], [520, 498], [610, 482], [672, 432]], baixo = [[366, 706], [440, 716], [560, 722], [700, 704], [800, 580]];
  const R = rede(cima, baixo), bord = (u, a = 0, z = 1) => Array.from({ length: 9 }, (_, i) => { const v = lerp(a, z, i / 8), p = R(u, v); return [p[0] + Math.sin(v * Math.PI) * 16, p[1]]; });
  const cam = cs([...cima.map((p, i) => i % 4 ? p : [...p, 1]), ...bord(1).slice(1, -1), ...baixo.slice().reverse().map((p, i) => i % 4 ? p : [...p, 1]), ...bord(0).slice(1, -1).reverse()]);
  const RR = (u, v) => { const p = R(u, v); return [p[0] + Math.sin(v * Math.PI) * 16, p[1]]; };
  let m = '';
  const us = [.075, .2, .325, .45, .575, .7];
  for (const u of us) m += line(spline(bord(u, -.05, 1.05)));
  for (let i = 1; i < 5; i++) m += line(poly([RR(-.02, i / 5), RR(.075, i / 5)], false), fino);
  const zig = (u0, u1, n) => { const l = []; for (let i = 0; i <= n; i++) l.push(RR(i % 2 ? u0 : u1, lerp(-.02, 1.02, i / n))); return line(poly(l, false)); };
  m += line(spline(bord(.1375, -.05, 1.05)));
  const mot = (u, n, fn) => { for (let i = 0; i < n; i++) { const v = (i + .5) / n, p = RR(u, v); m += fn(p[0], p[1], i); } };
  mot(.2625, 4, (x, y) => shape(cs(X(x, y, -84, .76)([[0, 22, 1], [-24, 0], [-20, -20], [-4, -18], [0, -8, 1], [4, -18], [20, -20], [24, 0]]))));
  m += zig(.335, .44, 8);
  mot(.5125, 3, (x, y, i) => shape(poly(X(x, y, 0, 1)([[0, -22], [19, 0], [0, 22], [-19, 0]]))));
  m += line(spline(bord(.6375, -.05, 1.05)));
  b += inside(cam, m, S);
  // braço de cá com manga
  b += shape(cs([[604, 716, 1], [604, 756], [598, 780], [584, 794], [590, 810], [650, 812], [664, 798], [654, 776], [654, 750], [662, 716, 1]]), S) + pe('M622 788Q616 800 620 812M640 788Q634 800 640 812');
  const manga = cs([[660, 440, 1], [622, 500], [598, 580], [590, 650], [596, 730, 1], [672, 730, 1], [680, 690], [698, 630], [704, 560], [716, 480, 1]]);
  b += inside(manga, line(spline([[560, 704], [636, 710], [720, 700]])) + [624, 648].map((x) => line(`M${x} 708L${x} 736`, fino)).join('') + line(spline([[560, 664], [640, 672], [730, 656]])) + line(spline([[560, 606], [640, 614], [740, 598]])) + [0, 1, 2].map((i) => shape(poly(X(618 + i * 32, 639 - i * 2, 0, .62)([[0, -26], [22, 0], [0, 26], [-22, 0]])))).join('') , S);
  // gola alta canelada
  const gola = cs([[636, 424, 1], [656, 392], [724, 408], [790, 470], [828, 556, 1], [822, 592], [784, 616, 1], [752, 548], [700, 492], [628, 464, 1]]);
  b += inside(gola, [[690, 390, 656, 484], [738, 414, 700, 502], [780, 456, 732, 532], [812, 510, 758, 572]].map(([a, c, d, e]) => line(`M${a} ${c}L${d} ${e}`, fino)).join(''), S);
  // ---------- cabeça de perfil ----------
  const T = X(776, 330, -6, 1.24), H = (l, z = true) => cs(T(l), z);
  b += shape(H([[-86, 60], [-104, 12], [-92, -28], [-56, -52], [-12, -54], [22, -42], [46, -26], [84, -17], [124, -12], [146, -8], [154, 8], [146, 24], [128, 32], [120, 46], [84, 52], [40, 58], [6, 72], [-24, 96], [-60, 96]]), S);
  b += shape(H([[128, -14], [146, -20], [160, -10], [162, 4], [152, 14], [138, 6]]), { fill: '#000', sw: 1 }); brilhos += ellipse(...T([148, -11]), 5, 3, -10, { sw: .2 });
  b += line(H([[150, 12, 1], [144, 24], [112, 28], [72, 28], [44, 34], [32, 26, 1]], false), SW);
  // máscara do focinho e sobrancelha
  b += line(H([[46, -26, 1], [34, -4], [26, 14], [8, 26], [-12, 48], [-20, 92, 1]], false), SW);
  b += ink(T([[2, -36], [16, -42], [32, -34]]), 6);
  for (const [x, y] of [[92, 8], [106, 14], [92, 18]]) b += circle(...T([x, y]), 2.4, { fill: '#000', sw: 1 });
  b += olho(T, 14, -12, 15, 1, 1.75, { olhar: [.1, .05], pupila: .5, lid: .22, sw: 3, forma: [[-1.25, .3, 1], [-.8, -.6], [0, -1], [.8, -.6], [1.3, .3, 1], [.6, .8], [-.4, .85]] });
  // orelha de franja comprida
  const O = X(...T([-14, 0]), -2, 1.24), Q = (l, z = true) => cs(O(l), z);
  const or = Q([[-50, -44, 1], [-20, -36], [-10, 0], [2, 50], [0, 80], [18, 112, 1], [-8, 108], [-12, 138, 1], [-38, 118], [-52, 146, 1], [-70, 114], [-96, 124, 1], [-98, 86], [-104, 44], [-92, -8], [-72, -36]]);
  b += inside(or, line(Q([[-40, -26, 1], [-40, 30], [-24, 70], [-8, 108, 1]], false)) + line(Q([[-60, -16, 1], [-66, 40], [-52, 80], [-38, 118, 1]], false)) + line(Q([[-80, 6, 1], [-86, 60], [-78, 88], [-70, 114, 1]], false)), S);
  brilhos = `<g transform="translate(36 78) scale(.9)">${brilhos}</g>` + luz;
  b = fora + `<g transform="translate(36 78) scale(.9)" stroke-width="${f(SW / .9)}">${b}</g>`;
  // ---------- frente ----------
  b += borboleta(890, 250, 30, .8, { sw: fino, det: 0 });
  // caracol no caminho
  { const T2 = X(480, 872, 0, .95), k = (l, z = true) => cs(T2(l), z);
    b += line(k([[44, -24, 1], [50, -44], [58, -54]], false)) + line(k([[38, -26, 1], [38, -46], [42, -56]], false)) + shape(k([[-56, 0, 1], [-34, -12], [16, -14], [30, -28], [46, -30], [56, -20], [50, -6], [30, 0, 1]])) + circle(...T2([-6, -32]), 36) + line(k([[24, -14, 1], [18, -44], [-4, -50], [-20, -36], [-14, -20], [2, -20], [4, -34, 1]], false), fino); }
  // canteiro de baixo
  const G = [[110, 906, 56, 8], [228, 936, 38, 6], [896, 908, 58, 8]];
  for (const [x, y, R0] of G) for (const [a, l] of [[-160, 1.9], [-20, 1.9]]) b += fo(x, y + 20, a, R0 * l, R0 * .85, { mid: .75, bend: a < -90 ? .1 : -.1, vsw: fino });
  for (const [a, l] of [[-164, 96], [-16, 96], [-122, 110], [-58, 110]]) b += fo(500, 1000, a, l, 40, { mid: .7, bend: a < -90 ? .1 : -.1, vsw: fino });
  b += flo(500, 948, 38, 6, { prega: 0, rot: 12 });
  for (const [x, y, R0, n] of G) b += flo(x, y, R0, n, { prega: R0 > 45 ? 1 : 0, vsw: fino, rot: x % 40 });
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

/** Madeixa em S com volume. c = curvatura (sinal = lado), veio: 0 nenhum, 1 aberto, 2 fechado (parte a madeixa em duas). */
function juba(x, y, a, len, w, c = .14, o = {}) {
  const g = X(x, y, a, len), ax = g([[0, 0], [.26, c * .95], [.54, c * .75], [.8, -c * .25], [1, -c * 1.15]]);
  const W = (t) => w * (t < .34 ? lerp(.16, 1, Math.sin(t / .34 * Math.PI / 2)) : Math.pow(Math.cos((t - .34) / .66 * Math.PI / 2), .8)) + .6;
  let r = shape(ribbon(ax, W, 5), { sw: o.C });
  if (o.veio) { const s = sample(ax, 8), N = s.length - 1, k = o.veio > 1 ? N : Math.round(N * .78); r += line(spline(s.slice(0, k + 1).filter((_, i) => i % 4 === 0 || i === k).map(([px, py, an], i, l) => { const h = W(i / (l.length - 1) * k / N) * .1 * Math.sign(c); return [px - Math.sin(an) * h, py + Math.cos(an) * h]; })), o.vsw); }
  return r;
}
/** Grinalda: haste com folhas de um lado e flores pequenas do outro. */
function grinalda(pts, n, s, o = {}) {
  const c = sample(pts, 20), N = c.length - 1; let r = line(spline(pts), o.sw), fl = '';
  for (let i = 0; i < n; i++) { const [x, y, a] = c[Math.round((i + .4) / n * N)], A = a * 180 / Math.PI, q = i % 2 ? 1 : -1;
    r += fo(x, y, A - q * 58, 50 * s, 26 * s, { mid: .7, bend: q * .1, sw: o.sw, vsw: o.vsw }) + fo(x, y, A - q * 20, 38 * s, 20 * s, { mid: false, bend: q * .1, sw: o.sw });
    fl += flo(x - Math.sin(a) * 15 * s * q, y + Math.cos(a) * 15 * s * q, lerp(27, 17, i / n) * s, 5, { prega: 0, rot: i * 31, sw: o.sw, c: .32 }); }
  const [x, y, a] = c[N]; return r + fo(x, y, a * 180 / Math.PI, 40 * s, 20 * s, { mid: false, sw: o.sw }) + fl;
}
const peonia = (x, y, R, rot = 0) => place(flower([[8, R, R * .8], [7, R * .76, R * .7], [5, R * .5, R * .58]], R * .17, { notch: .07, rot }), x, y);
const estrela = (x, y, R, rot = 0, o = {}, k = .42, n = 5) => shape(poly([...Array(n * 2)].map((_, i) => { const a = (i * 180 / n + rot - 90) * Math.PI / 180, q = i % 2 ? R * k : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })), o);

// ================= SERRA DA ESTRELA (nível 3) =================
PAG.retrato = () => {
  const SW = 3, C = 4.4, fino = 2.3, r = rng(12);
  let b = '';
  const D = Math.PI / 180;
  // ---------- céu de estrelas, lua e serra ----------
  b += circle(500, 330, 318) + circle(500, 330, 290);
  for (const [x, y, R, t] of [[106, 104, 34, 8], [232, 82, 17, -10], [78, 236, 18, 20], [176, 196, 22, 0], [896, 108, 28, -12], [782, 76, 18, 14], [922, 242, 21, 6], [836, 190, 15, 30]]) b += estrela(x, y, R, t);
  const serra = (l, o) => shape(poly([...l, [1020, 1020], [-20, 1020]]), o);
  b += serra([[-20, 560], [60, 470], [104, 500], [168, 416], [220, 474], [300, 430], [700, 440], [770, 474], [836, 404], [890, 462], [930, 434], [1020, 530]]);
  b += line(poly([[168, 416], [160, 470], [182, 492], [166, 540]], false)) + line(poly([[836, 404], [846, 456], [826, 484], [842, 530]], false)) + line(poly([[60, 470], [70, 520], [54, 550]], false));
  b += shape(cs([[-20, 650, 1], [70, 580], [180, 600], [300, 560], [700, 560], [820, 596], [930, 570], [1020, 640, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(cs([[-20, 800, 1], [90, 740], [200, 760], [500, 800], [800, 770], [920, 750], [1020, 800, 1], [1020, 1020, 1], [-20, 1020, 1]])) + shape(cs([[-20, 900, 1], [80, 868], [300, 900], [700, 900], [900, 850], [1020, 880, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  for (const [x, y, s] of [[70, 700, .8], [104, 724, .55], [938, 688, .6]]) b += shape(cs(X(x, y, 0, s)([[-40, 20, 1], [-44, -8], [-20, -32], [16, -30], [42, -4], [40, 20, 1]]))) + line(cs(X(x, y, 0, s)([[-12, -30, 1], [-4, -8], [-14, 8, 1]]), false), fino);
  // ---------- juba, de fora para dentro ----------
  const CX = 500, CY = 372;
  const anel = (rx, ry, a0, a1, n, L, W, o = {}) => {
    let q = ''; const l = [];
    for (let i = 0; i < n; i++) l.push(lerp(a0, a1, n > 1 ? i / (n - 1) : .5));
    // desenha do alto para baixo nos lados: as de cima caem sobre as de baixo
    l.sort((p, z) => Math.abs(p - 90) - Math.abs(z - 90));
    l.forEach((t, i) => { const lado = t < 90 ? 1 : -1, v = Math.abs(t - 90), x = CX + Math.cos(t * D) * rx, y = CY + Math.sin(t * D) * ry;
      const dir = 90 - lado * v * (o.abre ?? .62), k = r.range(.84, 1.14);
      q += juba(x, y, dir, L * k * (o.cresce ? lerp(1.12, .78, Math.max(0, v - 40) / 80) : 1), W * r.range(.92, 1.1), lado * (o.c ?? .13), { veio: (i + (o.f ?? 0)) % 3 === 0 ? 2 : 1, vsw: fino }); });
    return q;
  };
  b += anel(230, 440, 48, 132, 9, 230, 84, { c: .15, abre: .4, f: 1 });
  b += anel(262, 330, -26, 206, 20, 236, 80, { c: .19, abre: .36, cresce: 1 });
  b += anel(222, 256, -36, 216, 18, 220, 76, { c: .18, f: 1, abre: .38, cresce: 1 });
  b += anel(180, 180, -46, 226, 16, 200, 70, { c: .17, f: 2, abre: .4 });
  // ---------- coleira ----------
  const c1 = [[330, 588], [390, 652], [500, 684], [610, 652], [670, 588]], c2 = [[312, 640], [380, 716], [500, 752], [620, 716], [688, 640]];
  const K = rede(c1, c2), arco = (v, n = 14) => Array.from({ length: n }, (_, i) => K(i / (n - 1), v));
  let co = line(spline(arco(.2))) + line(spline(arco(.8)));
  for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, [x, y] = K(u, .5), z = K(u + .02, .5), an = Math.atan2(z[1] - y, z[0] - x) / D; if (i === 4 || i === 0 || i === 8) continue;
    co += i % 2 ? estrela(x, y, 17, an, { sw: fino }) : shape(poly(X(x, y, an)([[0, -20], [17, 0], [0, 20], [-17, 0]])), { sw: fino }) + circle(x, y, 6.5, { sw: fino }); }
  b += inside(cs([...c1.map((p, i) => i % 4 ? p : [...p, 1]), ...c2.slice().reverse().map((p, i) => i % 4 ? p : [...p, 1])]), co, { sw: C });
  for (const q of [-1, 1]) for (const [x, y, a, L, W] of [[176, 150, 70, 270, 70], [140, 160, 80, 262, 66]]) b += juba(CX + q * x, CY + y - 60, q > 0 ? a : 180 - a, L, W, q * .17, { veio: 2, vsw: fino });
  // chocalho com coração de filigrana
  b += circle(500, 758, 13);
  b += shape(cs([[500, 764], [462, 776], [448, 812], [444, 852], [430, 878, 1], [500, 892], [570, 878, 1], [556, 852], [552, 812], [538, 776]]), { sw: C }) + line(cs([[438, 862, 1], [500, 876], [562, 862, 1]], false)) + ellipse(500, 896, 13, 11);
  b += shape(cs([[500, 854, 1], [470, 826], [468, 802], [484, 792], [500, 806, 1], [516, 792], [532, 802], [530, 826]])) + circle(500, 822, 8, { sw: fino });

  // ---------- cabeça ----------
  const V = 10, h = (l) => !Array.isArray(l[0]) ? h([l])[0] : X(CX, CY - 20, 3, 1.04)(l.map(([a, y, c]) => [a + V * Math.max(0, 1 - (a / 150) ** 2) * (y > -60 ? 1 : .3), y, c]));
  const H = (l, z = true) => cs(Array.isArray(l[0]) ? h(l) : l, z), pt = (x, y) => h([[x, y]])[0].slice(0, 2);
  const fl = (x, y, a, L, W, c, o = {}) => { const p = pt(x, y); return juba(p[0], p[1], a + 3, L, W, c, { vsw: fino, veio: 1, ...o }); };
  // queixo e pescoço
  for (const [x, a] of [[-52, 100], [52, 80], [-24, 95], [24, 85], [0, 90]]) b += fl(x, 176, a, 104 - Math.abs(x) * .3, 42, x < 0 ? -.1 : .1);
  b += shape(H([[-44, 176], [-38, 220], [0, 236], [38, 220], [44, 176]]), { sw: C });
  // crânio
  b += shape(H(mir([[0, -160], [62, -152], [116, -122], [148, -70], [150, -10], [132, 50], [100, 110], [0, 150]])), { sw: C });
  for (const q of [-1, 1]) {
    const A = (a) => q > 0 ? a : 180 - a;
    for (const [x, y, a, L, W] of [[60, 130, 82, 128, 50], [82, 104, 74, 140, 54], [92, 70, 66, 150, 56], [98, 34, 58, 150, 58], [104, -4, 52, 140, 56], [108, -40, 46, 120, 50]]) b += fl(x * q, y, A(a), L, W, q * .13, { C: 3.4 });
  }
  b += shape(H([[0, -78], [44, -82], [90, -70], [118, -36], [118, 6], [102, 44], [88, 84], [76, 124, 1], [-76, 124, 1], [-88, 84], [-102, 44], [-118, 6], [-118, -36], [-90, -70], [-44, -82]]));
  // máscara escura: zona fechada à volta dos olhos e do focinho
  for (const q of [-1, 1]) {
    b += line(H(E([[25, -72, 1], [27, -20], [30, 20], [34, 56], [42, 92, 1]], q), false));
    b += line(H(E([[84, 0, 1], [70, 36], [60, 70], [70, 112, 1]], q), false));
  }
  // focinho
  b += shape(H(mir([[0, 84], [44, 86], [72, 106], [86, 142], [86, 176], [68, 200], [38, 204], [14, 196], [0, 180, 1]])), { sw: C });
  b += shape(H(mir([[0, 74], [30, 77], [46, 94], [40, 118], [18, 132], [0, 136]])), { fill: '#000' });
  brilhos += shape(H([[-28, 90], [-10, 84], [14, 84], [28, 90], [12, 95], [-12, 95]]), { sw: .3 });
  b += line(H([[0, 122, 1], [0, 181, 1]], false), 4);
  b += ink(h([[-85, 176], [-66, 200], [-34, 203], [0, 180]]), 7) + ink(h([[85, 176], [66, 200], [34, 203], [0, 180]]), 7);
  for (const q of [-1, 1]) for (const [x, y] of [[48, 146], [62, 156], [50, 166], [34, 156]]) b += circle(...pt(x * q, y), 2.6, { fill: '#000', sw: 1 });
  // olhos amendoados, serenos
  for (const q of [-1, 1]) b += olho(h, 64 * q, -18, 21, q, 1.72, { olhar: [.02, .1], pupila: .48, lid: .28, sw: 3, forma: [[-1.4, .55, 1], [-.9, -.35], [0, -.86], [.8, -.6], [1.35, .05, 1], [.7, .62], [-.3, .84]] });
  for (const q of [-1, 1]) b += shape(H(E([[30, -58, 1], [46, -84], [78, -88], [102, -62, 1], [78, -68], [52, -62]], q)));
  // diadema vegetal na testa
  const tf = (x, y, a, L, W, o = {}) => { const p = pt(x, y); return fo(p[0], p[1], a + 3, L, W, { mid: .7, vsw: fino, ...o }); };
  for (const q of [-1, 1]) for (const [a, L] of [[-22, 84], [-48, 78]]) b += tf(0, -86, q > 0 ? a : 180 - a, L, 30, { bend: q * .12 });
  b += tf(0, -86, -90, 66, 30) + tf(0, -76, 90, 44, 18, { mid: false });
  b += flo(...pt(0, -86), 24, 8, { sw: fino, prega: 0, ponta: 1, rot: 3 });
  // orelhas
  for (const q of [-1, 1]) {
    const or = H(E([[88, -136, 1], [130, -148], [176, -122], [206, -66], [212, -8], [198, 38], [180, 44], [156, 20], [136, -22], [122, -66], [106, -104]], q));
    b += inside(or, line(H(E([[118, -130, 1], [160, -84], [182, -28], [186, 30, 1]], q), false)) + line(H(E([[128, -96, 1], [152, -50], [160, -8, 1]], q), false), fino) + line(H(E([[156, -112, 1], [184, -70], [196, -24, 1]], q), false), fino), { sw: C });
  }
  // ---------- flores entrançadas ----------
  const ramo = (x, y, l, o = {}) => l.map(([a, L, W]) => fo(x, y, a, L, W, { veins: 2, reach: .8, vsw: fino, bend: a % 2 ? .1 : -.1, ...o })).join('');
  b += grinalda([[250, 690], [190, 620], [140, 540], [130, 440]], 5, 1.05, { vsw: fino }) + grinalda([[790, 780], [850, 730], [892, 650], [896, 550]], 5, 1.05, { vsw: fino });
  b += ramo(214, 740, [[200, 130, 50], [250, 130, 50], [160, 120, 48], [100, 120, 48], [310, 110, 46]]) + peonia(214, 740, 82, 10);
  b += ramo(116, 866, [[230, 110, 44], [290, 120, 44], [330, 120, 46]]) + flo(116, 866, 62, 12, { w: 1.1, c: .32, prega: 0, anel: 1 });
  b += ramo(300, 880, [[250, 100, 40], [340, 100, 40], [20, 90, 40]]) + flo(300, 880, 54, 6, { vsw: fino, anel: 1 });
  b += ramo(706, 232, [[-60, 110, 44], [0, 110, 44], [40, 100, 42]]) + flo(700, 236, 54, 7, { vsw: fino, anel: 1 }) + flo(764, 300, 36, 10, { w: 1.1, c: .34, prega: 0 }) + flo(664, 172, 30, 5, { vsw: fino });
  b += ramo(800, 850, [[200, 120, 48], [250, 130, 48], [300, 120, 48], [350, 120, 48]]) + peonia(800, 856, 72, 30) + flo(900, 906, 48, 11, { w: 1.1, c: .34, prega: 0, anel: 1 }) + flo(690, 906, 42, 6, { vsw: fino });
  b += ramo(410, 944, [[210, 90, 38], [270, 90, 38], [330, 90, 38]]) + flo(410, 948, 42, 10, { w: 1.1, c: .34, prega: 0 });
  b += ramo(590, 950, [[215, 90, 38], [280, 90, 38], [335, 90, 38]]) + flo(590, 952, 40, 5, { vsw: fino });
  b += ramo(306, 256, [[190, 80, 34], [130, 80, 34]]) + flo(306, 250, 34, 6, { vsw: fino });
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ---------- raças pequenas para a cena do parque (coordenadas locais: chão em y = 0, a olhar para +x) ----------
const olhinho = (T, x, y, r, s, q = 1, o = {}) => {
  const [cx, cy] = T([x, y]); brilhos += circle(cx - r * s * .28, cy - r * s * .34, Math.max(1.5, r * s * .3), { sw: .2 });
  return ellipse(cx, cy, r * s, r * s * 1.08, 0, { fill: '#000', sw: 1 }) + ink(T([[x - 1.7 * r * q, y + .5 * r], [x - .9 * r * q, y - 1.05 * r], [x + .5 * r * q, y - 1.35 * r], [x + 1.75 * r * q, y - .1 * r]]), (o.lid ?? .55) * r * s, { start: .4, end: .3 });
};
/** Massa de caracóis: anéis de círculos sobrepostos, de fora para dentro. rs = raio dos caracóis. */
function caracois(T, cx, cy, rx, ry, rs, s, o = {}) {
  let fundo = '', r = ''; const aneis = Math.max(1, Math.round((Math.min(rx, ry) - rs * .4) / (rs * 1.1)));
  for (let k = 0; k <= aneis; k++) {
    const u = 1 - k / aneis, a = Math.max(0, (rx - rs) * u), b = Math.max(0, (ry - rs) * u), per = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))), n = u === 0 ? 1 : Math.max(5, Math.round(per / (rs * 1.3)));
    for (let i = 0; i < n; i++) { const t = (i + (k % 2) * .5) / n * TAU2 - 1.2, [x, y] = T([cx + Math.cos(t) * a, cy + Math.sin(t) * b]), R = rs * (1 + ((i * 5 + k) % 3 - 1) * .1);
      if (!k) fundo += circle(x, y, R * s, { sw: 5.6 });
      r += circle(x, y, R * s); if (n === 1 || R * s > 13 && (i + k) % 3 === 0) r += line(`M${f(x - R * s * .1)} ${f(y - R * s * .45)}A${f(R * s * .42)} ${f(R * s * .42)} 0 1 1 ${f(x - R * s * .3)} ${f(y + R * s * .3)}`, 1.7); }
  }
  return fundo + r;
}
const TAU2 = Math.PI * 2;
const G = (T) => (l, z = true) => cs(T(l), z);
const dedinhos = (T, x, y, h = 9) => line(cs(T([[x, y - h, 1], [x - 1.5, y - h * .4], [x, y, 1]]), false), 1.8) + line(cs(T([[x + 8, y - h * .9, 1], [x + 7, y - h * .4], [x + 9, y, 1]]), false), 1.8);

function caniche(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T), S = { sw: 3.2 }, c = (...a) => caracois(T, ...a, s);
  let r = '';
  // lado de lá
  r += shape(k([[-88, -150], [-96, -104], [-116, -80], [-108, -30], [-90, -30], [-92, -78], [-66, -110], [-56, -150]].map(([a, b]) => [a + 44, b])), S) + shape(k([[-66, -34], [-66, -10], [-68, 0], [-40, 1], [-36, -8], [-48, -16], [-48, -34]]), S) + c(-57, -44, 25, 24, 13);
  r += shape(k([[66, -150], [76, -100], [84, -60], [100, -62], [98, -110], [92, -150]]), S) + shape(k([[84, -34], [84, -10], [82, 0], [112, 1], [116, -8], [104, -16], [102, -34]]), S) + c(94, -46, 25, 24, 13);
  // cauda com pompom
  r += shape(k([[-104, -196], [-122, -232], [-132, -262], [-120, -266], [-108, -236], [-92, -208]]), S) + c(-132, -286, 34, 33, 16);
  // garupa tosquiada e perna
  r += shape(k([[10, -218], [-50, -216], [-96, -208], [-116, -184], [-112, -150], [-104, -118], [-116, -90], [-128, -70], [-122, -30], [-104, -30], [-104, -70], [-84, -96], [-62, -126], [-30, -138], [10, -140]]), S);
  r += shape(k([[-120, -34], [-120, -10], [-122, 0], [-92, 1], [-88, -8], [-100, -16], [-102, -34]]), S) + dedinhos(T, -106, 0) + c(-112, -46, 28, 26, 14);
  r += c(-82, -186, 36, 34, 17);
  // perna da frente e pescoço
  r += shape(k([[36, -150], [44, -100], [44, -34], [62, -34], [66, -100], [72, -150]]), S) + shape(k([[44, -34], [44, -10], [42, 0], [72, 1], [76, -8], [64, -16], [62, -34]]), S) + dedinhos(T, 58, 0) + c(53, -46, 28, 26, 14);
  // manto do peito
  r += c(36, -188, 76, 68, 20) + c(60, -246, 40, 38, 18);
  // cabeça
  r += shape(k([[66, -322], [106, -326], [124, -314], [152, -306], [186, -300], [194, -290], [186, -280], [154, -274], [124, -270], [100, -258], [74, -266]]), S);
  r += shape(k([[180, -302], [192, -304], [200, -294], [192, -285], [182, -288]]), { fill: '#000', sw: 1 }) + line(k([[190, -284, 1], [172, -284], [150, -288], [140, -294, 1]], false)) + olhinho(T, 124, -304, 5.4, s);
  r += c(88, -344, 50, 42, 17) + c(74, -286, 27, 48, 15);
  // laço
  const L = X(...T([84, -384]), -8, s * q, s), l = G(L);
  return r + shape(l([[0, 0, 1], [-14, -18], [-32, -16], [-30, 12], [-12, 12]])) + shape(l([[0, 0, 1], [14, -18], [32, -16], [30, 12], [12, 12]])) + circle(...L([0, -1]), 7 * s);
}

function buldogue(x, y, s) {
  const T = X(x, y, 0, s), k = G(T), S = { sw: 3.4 }; let r = '';
  // ancas e pés de trás
  for (const q of [-1, 1]) { r += shape(k(E([[50, -110], [96, -96], [122, -56], [116, -14], [92, -2], [50, -6]], q)), S) + shape(k(E([[62, -18], [86, -28], [118, -20], [130, -4], [112, 6], [74, 5]], q)), S) + line(k(E([[100, -20, 1], [103, -10], [101, 3, 1]], q), false), 1.8) + line(k(E([[114, -18, 1], [118, -8], [116, 2, 1]], q), false), 1.8); }
  // corpo e patas dianteiras arqueadas
  r += shape(k(mir([[0, -140], [60, -136], [92, -104], [84, -60], [60, -24], [0, -16]])), S);
  for (const q of [-1, 1]) r += shape(k(E([[46, -124], [90, -108], [98, -66], [84, -30], [82, -12], [66, 5], [36, 5], [26, -8], [34, -28], [44, -56], [38, -86]], q)), S) + line(k(E([[44, -12, 1], [42, -4], [44, 4, 1]], q), false), 1.8) + line(k(E([[60, -12, 1], [60, -4], [62, 4, 1]], q), false), 1.8);
  r += line(k([[-26, -84, 1], [-14, -66], [0, -62], [14, -66], [26, -84, 1]], false)) + line(k([[-18, -56, 1], [0, -44], [18, -56, 1]], false), 1.8);
  // coleira larga e laço de cerimónia
  r += shape(k([[-84, -116, 1], [-40, -90], [0, -82], [40, -90], [84, -116, 1], [82, -96, 1], [40, -70], [0, -62], [-40, -70], [-82, -96, 1]]), S);
  // orelhas em rosa
  for (const q of [-1, 1]) r += shape(k(E([[48, -238, 1], [66, -258], [92, -262], [118, -244, 1], [112, -226], [100, -208, 1], [84, -214]], q)), S) + line(k(E([[64, -238, 1], [88, -244], [114, -243, 1]], q), false));
  // cabeça larga
  r += shape(k(mir([[0, -238], [34, -244], [70, -234], [90, -206], [94, -172], [108, -140], [100, -104], [70, -86], [0, -80]])), S);
  r += line(k([[0, -236, 1], [-2, -222], [0, -208, 1]], false));
  for (const q of [-1, 1]) r += line(k(E([[86, -196, 1], [72, -210], [44, -212], [22, -198, 1]], q), false)) + line(k(E([[92, -164, 1], [82, -150], [80, -132, 1]], q), false), 1.8);
  // queixo saliente com dentes, bochechas e rugas do focinho
  r += shape(k(mir([[0, -140], [30, -128], [50, -104], [38, -82], [0, -74]])), S);
  r += shape(k([[-42, -104, 1], [-22, -130], [0, -140], [22, -130], [42, -104, 1], [0, -102]]), { fill: '#000', sw: 1 });
  for (const q of [-1, 1]) r += shape(k(E([[7, -103, 1], [12, -122], [19, -122], [27, -103, 1]], q)));
  r += line(k([[-42, -104, 1], [0, -102], [42, -104, 1]], false));
  for (const q of [-1, 1]) r += shape(k(E([[0, -150, 1], [18, -172], [50, -168], [76, -146], [86, -112], [74, -88], [54, -90], [40, -108], [22, -128], [0, -137, 1]], q)), S);
  r += shape(k(mir([[0, -196], [26, -190], [40, -172], [30, -160], [0, -158]])));
  r += shape(k(mir([[0, -184], [18, -182], [24, -170], [14, -158], [0, -154]])), { fill: '#000', sw: 1 }); brilhos += ellipse(...T([-6, -177]), 5 * s, 2.6 * s, 0, { sw: .3 });
  for (const q of [-1, 1]) { r += olhinho(T, 54 * q, -182, 9.5, s, q); for (const [a, b] of [[44, -140], [54, -128], [60, -142]]) r += circle(...T([a * q, b]), 1.6, { fill: '#000', sw: 1 }); }
  const L = X(...T([0, -58]), 0, s), l = G(L);
  for (const q of [-1, 1]) r += shape(l(E([[0, 0, 1], [18, -18], [46, -22, 1], [42, 0], [46, 22, 1], [18, 16]], q)), S) + circle(...L([22 * q, -7]), 4.4 * s) + circle(...L([34 * q, 5]), 4.4 * s);
  return r + shape(l([[-8, -9], [8, -9], [9, 9], [-9, 9]]), S);
}

function galgo(x, y, s, rot = 0) {
  const T = X(x, y, rot, s), k = G(T), S = { sw: 3.4 }; let r = '';
  const tras = (dx, dy) => k([[-86, -40], [-60, 0], [-84, 26], [-124, 40], [-160, 50], [-196, 74], [-236, 92], [-270, 112], [-296, 116], [-302, 104], [-284, 96], [-250, 74], [-214, 52], [-184, 28], [-164, 4], [-158, -26], [-130, -46]].map(([a, b]) => [a + dx, b + dy]));
  const fr = (dx, dy) => k([[60, -10], [84, 34], [112, 44], [150, 32], [204, 26], [250, 24], [280, 22], [296, 12], [286, 2], [262, 4], [206, 10], [150, 12], [124, 12], [116, -14]].map(([a, b]) => [a + dx, b + dy]));
  r += shape(tras(22, -14), S) + shape(fr(6, -30), S);
  r += shape(ribbon(T([[-150, -26], [-210, -14], [-268, -30], [-306, -74]]), (t) => lerp(17, 5, t) * s, 6), S);
  // tronco: peito fundo, ventre muito subido, lombo arqueado
  const tr = k([[-154, -24], [-120, -50], [-70, -64], [-10, -62], [50, -52], [92, -60], [124, -92], [146, -120], [176, -110], [172, -88], [146, -50], [130, -14], [112, 26], [78, 50], [36, 46], [-6, 22], [-50, 4], [-96, 6]]);
  let m = '';
  for (const [a, b, an, L] of [[-52, -62, 100, 46], [-28, -64, 98, 56], [-4, -62, 96, 62], [20, -58, 94, 66], [44, -56, 92, 66], [-14, 24, -80, 30], [10, 40, -84, 34], [34, 48, -88, 34], [-40, 6, -76, 26]]) { const [p, z] = T([a, b]); m += fo(p, z, an + rot, L * s, 13 * s, { mid: false, bend: .1 }); }
  r += inside(tr, m, S) + shape(tras(0, 0), S) + shape(fr(0, 0), S);
  r += line(T([[-262, 92], [-256, 102]]).reduce((d, p, i) => d + (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1]), ''), 1.8);
  for (const [a, b, an, L] of [[-140, -36, 60, 44], [-116, -42, 70, 46], [-96, -40, 80, 38]]) { const [p, z] = T([a, b]); r += fo(p, z, an + rot, L * s, 13 * s, { mid: false, bend: .1 }); }
  r += line(k([[74, -44, 1], [62, -14], [74, 16, 1]], false));
  // lenço ao vento
  r += shape(k([[104, -80, 1], [78, -104], [40, -106], [14, -120, 1], [34, -92], [22, -74, 1], [60, -78], [96, -62, 1]]), S) + line(k([[92, -72, 1], [66, -90], [34, -92, 1]], false));
  r += shape(k([[104, -84, 1], [122, -52], [152, -34, 1], [164, -52, 1], [138, -72], [124, -102, 1]]), S); for (const [a, b] of [[122, -80], [138, -60]]) r += circle(...T([a, b]), 5 * s);
  // cabeça comprida e estreita
  r += shape(k([[122, -106], [132, -134], [156, -144], [178, -134], [208, -122], [240, -112], [248, -102], [242, -92], [214, -90], [182, -88], [160, -86], [140, -92]]), S);
  r += shape(k([[234, -115], [246, -116], [253, -106], [246, -99], [236, -102]]), { fill: '#000', sw: 1 }) + line(k([[244, -98, 1], [220, -101], [194, -104], [184, -110, 1]], false)) + olhinho(T, 171, -126, 5.4, s);
  r += shape(k([[148, -140, 1], [130, -152], [104, -150], [84, -138, 1], [104, -130], [126, -122], [144, -122, 1]]), S) + line(k([[140, -134, 1], [120, -142], [100, -140, 1]], false), 1.8);
  return r;
}

function dalmata(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T), S = { sw: 3.4 }; let r = '';
  const pinta = (l) => l.map(([a, b, R], i) => { const g = X(...T([a, b]), i * 47, R * s / 10); return shape(cs(g([[-10, -1], [-5, -9], [5, -8], [10, 0], [6, 9], [-5, 8]])), i % 4 === 3 && R > 8 ? {} : { fill: '#000', sw: 1 }); }).join('');
  r += shape(ribbon(T([[-88, -18], [-134, -14], [-172, -26], [-190, -58]]), (t) => lerp(22, 7, t) * s, 6), S) + pinta([[-128, -14, 5], [-156, -20, 4]]);
  r += shape(k([[60, -140], [74, -80], [76, -24], [78, -6], [90, 4], [116, 3], [120, -8], [106, -18], [98, -30], [96, -80], [98, -140]]), S);
  const corpo = k([[24, -266], [8, -222], [-24, -178], [-62, -124], [-92, -66], [-102, -20], [-80, 2], [0, 4], [50, -40], [80, -100], [98, -150], [96, -200], [84, -240]]);
  r += inside(corpo, pinta([[20, -224, 7], [2, -188, 9], [34, -196, 6], [60, -218, 8], [74, -184, 9], [-20, -156, 9], [10, -158, 7], [-44, -124, 8], [-22, -122, 6], [84, -150, 6], [44, -164, 9], [-66, -92, 7]]), S);
  // braço
  r += shape(k([[22, -156], [30, -100], [38, -56], [38, -22], [36, -6], [46, 5], [76, 5], [84, -6], [72, -18], [62, -30], [64, -70], [74, -110], [78, -150], [52, -180]]), S) + dedinhos(T, 60, 3) + pinta([[48, -140, 8], [58, -108, 6], [44, -88, 6], [52, -52, 5], [50, -26, 4]]);
  // coxa e pé
  r += shape(k([[-20, -16], [6, -20], [30, -12], [38, 0], [24, 6], [-30, 6]]), S) + dedinhos(T, 18, 4);
  r += shape(k([[-88, -60], [-62, -100], [-22, -108], [8, -84], [10, -48], [-6, -18], [-34, 2], [-80, 4], [-102, -14], [-100, -40]]), S) + pinta([[-60, -78, 9], [-32, -86, 6], [-10, -68, 9], [-40, -52, 9], [-74, -44, 7], [-20, -32, 7], [-54, -20, 8], [-84, -14, 6]]);
  // cabeça
  const H = X(...T([74, -284]), -4 * q, s * q * 1.06, s * 1.06), h = G(H);
  r += shape(h([[-54, 44], [-70, 4], [-58, -32], [-24, -50], [12, -46], [34, -28], [66, -20], [104, -16], [114, -2], [110, 22], [94, 36], [66, 38], [42, 44], [16, 58], [-14, 74], [-44, 72]]), S);
  r += shape(h([[98, -20], [112, -22], [120, -10], [114, 1], [100, -4]]), { fill: '#000', sw: 1 }) + line(h([[110, 2, 1], [106, 16], [82, 20], [56, 20], [40, 12, 1]], false)) + olhinho(H, 20, -16, 7, s);
  for (const [a, b] of [[74, 0], [84, 6], [72, 10]]) r += circle(...H([a, b]), 1.5, { fill: '#000', sw: 1 });
  { const g = [[-4, -38, 4], [40, -10, 4], [6, 20, 6], [30, 32, 5], [-8, 44, 6], [2, -4, 3.6], [58, -8, 3]]; r += g.map(([a, b, R], i) => ellipse(...H([a, b]), R * s, R * s * .85, i * 30, { fill: '#000', sw: 1 })).join(''); }
  r += shape(h([[-46, -40, 1], [-18, -36], [-12, -8], [-14, 28], [-28, 58], [-46, 62], [-60, 38], [-66, 2], [-62, -26]]), S) + line(h([[-34, -26, 1], [-34, 8], [-42, 40, 1]], false), 1.8);
  // coleira
  r += shape(k([[8, -226, 1], [40, -196], [92, -196, 1], [96, -178, 1], [38, -178], [0, -208, 1]]), S); for (const [a, b] of [[34, -194], [54, -188], [74, -187]]) r += circle(...T([a, b]), 4.4 * s);
  return r + circle(...T([62, -166]), 11 * s) + line(poly(T([[57, -166], [67, -166]]), false), 1.8);
}

function corgi(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T), S = { sw: 3.4 }; let r = '';
  const perna = (dx, dy = 0) => shape(k([[-18, -66], [-16, -30], [-18, -8], [-10, 4], [18, 4], [24, -6], [14, -14], [14, -66]].map(([a, b]) => [a + dx, b + dy])), S) + dedinhos(T, dx + 4, 3 + dy);
  r += perna(-74, -8) + perna(74, -8);
  const corpo = k([[-136, -112], [-120, -140], [-70, -148], [0, -146], [60, -160], [100, -130], [102, -80], [70, -46], [0, -36], [-70, -40], [-120, -48], [-142, -78]]);
  let m = shape(k([[-160, -60, 1], [-110, -84], [-60, -62], [0, -70], [40, -92], [60, -170, 1], [140, -170, 1], [140, 0, 1], [-160, 0, 1]]));
  r += inside(corpo, m, S);
  // calções fofos e tufo da cauda
  r += franja(T([[-134, -130], [-148, -96], [-140, -60], [-116, -36]]), 4, 26 * s, { lado: q, lean: .8, C: 3, vsw: 2 });
  r += shape(k([[-130, -134], [-92, -132], [-62, -102], [-68, -64], [-84, -44], [-86, -16], [-74, -6], [-80, 4], [-112, 4], [-122, -8], [-122, -40], [-146, -86]]), S) + dedinhos(T, -96, 3) + perna(52);
  r += franja(T([[108, -100], [104, -62], [70, -46], [36, -58], [26, -96]]), 6, 32 * s, { lado: -q, lean: .15, C: 3, vsw: 2 }) + shape(k([[14, -130, 1], [22, -96], [33, -57], [70, -41], [107, -59], [113, -100], [120, -130, 1]]), { sw: 2.6 }) + line(k([[44, -112, 1], [52, -88], [48, -72, 1]], false), 1.8) + line(k([[88, -112, 1], [86, -90], [92, -76, 1]], false), 1.8);
  // cabeça de frente, orelhas enormes
  const H = X(...T([70, -166]), 5 * q, s * 1.02), h = G(H);
  r += shape(h([[-22, 40], [-16, 62], [0, 70], [16, 62], [22, 40]]), S) + shape(h([[-11, 42, 1], [-12, 60], [0, 72], [12, 60], [11, 42, 1]])) + line(h([[0, 46, 1], [0, 60, 1]], false), 1.8);
  for (const v of [-1, 1]) r += shape(h(E([[10, -48, 1], [24, -84], [52, -114], [72, -112], [80, -74], [68, -16, 1]], v)), S) + shape(h(E([[28, -52, 1], [40, -80], [60, -98], [66, -72], [60, -40, 1]], v)));
  r += shape(h(mir([[0, -52], [34, -48], [58, -28], [66, 0], [72, 18, 1], [58, 26], [50, 40, 1], [34, 40], [0, 44]])), S);
  r += line(h([[-6, -52, 1], [-7, -24], [-16, -2], [-36, 12], [-50, 38, 1]], false)) + line(h([[6, -52, 1], [7, -24], [16, -2], [36, 12], [50, 38, 1]], false));
  for (const v of [-1, 1]) r += olhinho(H, 30 * v, -8, 6.6, s, v) + ink(H(E([[22, -30], [32, -36], [42, -30]], v)), 3.4) + line(h(E([[0, 34, 1], [12, 44], [26, 40], [32, 30, 1]], v), false), 2.8);
  r += shape(h(mir([[0, 12], [11, 13], [14, 20], [6, 29], [0, 31]])), { fill: '#000', sw: 1 }); brilhos += ellipse(...H([-4, 16.5]), 3.4 * s, 1.8 * s, 0, { sw: .2 });
  return r + line(h([[0, 29, 1], [0, 36, 1]], false));
}

function cocker(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T), S = { sw: 3.4 }, ang = (a) => q > 0 ? a : 180 - a; let r = '';
  const lock = (a, b, an, L, W, c = .15, o = {}) => { const p = T([a, b]); return juba(p[0], p[1], ang(an), L * s, W * s, c * q, { veio: 1, vsw: 1.8, C: 2.4, ...o }); };
  // cauda a abanar e pernas de trás em pé
  r += lock(-104, -140, -136, 62, 26, .15) + lock(-104, -138, -112, 66, 26, -.12);
  const tras = (dx) => { const g = (l) => l.map(([a, b]) => [a + dx, b]); let t = ''; for (const [a, b, an, L] of [[-112, -66, 126, 46], [-112, -44, 116, 40]]) t += lock(a + dx, b, an, L, 24); return t + shape(k(g([[-112, dx ? -100 : -130], [-124, -90], [-108, -56], [-112, -26], [-114, -6], [-104, 5], [-74, 5], [-70, -6], [-84, -16], [-82, -40], [-62, -66], [-46, -100], [-60, dx ? -108 : -140]])), S) + dedinhos(T, -92 + dx, 4); };
  r += tras(28);
  // antebraço do lado de lá
  r += shape(k([[40, -40], [92, -26], [140, -22], [160, -12], [152, 0], [100, -2], [40, -8]]), S);
  // tronco inclinado
  r += franja(T([[36, -14], [6, -28], [-30, -58], [-56, -74]]), 4, 34 * s, { lado: -q, lean: .5, C: 3, vsw: 2 });
  r += shape(k([[-118, -120], [-104, -146], [-70, -152], [-30, -134], [20, -108], [70, -92], [90, -50], [76, -16], [40, -8], [6, -26], [-30, -56], [-60, -74], [-104, -84]]), S) + tras(0);
  r += line(k([[-46, -136, 1], [-34, -108], [-44, -78, 1]], false)) + line(k([[4, -112, 1], [24, -84], [22, -50], [6, -26, 1]], false)) + line(k([[-20, -108, 1], [-10, -88], [-14, -66, 1]], false), 1.8);
  r += shape(k([[30, -62], [62, -40], [112, -18], [146, -14], [158, -4], [148, 7], [90, 8], [40, 6], [22, -14]]), S) + line(cs(T([[146, -5, 1], [138, -7], [130, -4, 1]]), false), 1.8) + line(cs(T([[147, 2, 1], [138, 1], [130, 2, 1]]), false), 1.8);
  for (const [a, b, an] of [[34, 0, 168], [50, 4, 172]]) r += lock(a, b - 4, an, 36, 20);
  // cabeça de frente, crânio redondo e orelhas compridas onduladas
  const H = X(...T([92, -104]), 8 * q, s * 1.1), h = G(H), hl = (a, b, an, L, W, c) => { const p = H([a, b]); return juba(p[0], p[1], an + 8 * q, L * s, W * s, c, { veio: 1, vsw: 1.8, C: 2.8 }); };
  r += shape(h([[-20, 36], [-15, 56], [0, 63], [15, 56], [20, 36]]), S) + shape(h([[-9, 40, 1], [-10, 56], [0, 66], [10, 56], [9, 40, 1]]));
  r += shape(h(mir([[0, -58], [30, -52], [48, -30], [50, 0], [38, 26], [20, 40], [0, 42]])), S);
  r += line(h([[-5, -56, 1], [-5, -28], [-12, -6], [-28, 8], [-34, 28, 1]], false)) + line(h([[5, -56, 1], [5, -28], [12, -6], [28, 8], [34, 28, 1]], false));
  r += shape(h(mir([[0, 6], [18, 8], [32, 20], [32, 36], [18, 44], [0, 36, 1]])));
  for (const v of [-1, 1]) r += olhinho(H, 24 * v, -10, 7, s, v);
  r += shape(h(mir([[0, 4], [12, 5], [15, 13], [6, 22], [0, 24]])), { fill: '#000', sw: 1 }) + line(h([[0, 22, 1], [0, 36, 1]], false)); brilhos += ellipse(...H([-4, 9]), 3.6 * s, 1.9 * s, 0, { sw: .2 });
  for (const v of [-1, 1]) { for (const [a, b, an, L, W, c] of [[62, 6, 84, 84, 26, .16], [42, 10, 98, 72, 24, -.14], [52, 0, 90, 92, 28, .15]]) r += hl(a * v, b, v > 0 ? an : 180 - an, L, W, c * v); r += shape(h(E([[32, -46, 1], [54, -44], [70, -20], [74, 8], [60, 22], [44, 16], [40, -10]], v)), S) + line(h(E([[48, -34, 1], [58, -12], [58, 12, 1]], v), false), 1.8); }
  // poupa na testa
  return r + hl(-6, -58, 130, 34, 16, .1) + hl(6, -58, 50, 34, 16, -.1);
}
// ================= CÃES NO PARQUE (nível 4) =================
/** Copa de árvore: folhas em anéis, de fora para dentro, a cair. */
function copa(cx, cy, rx, ry, L, W, r, o = {}) {
  let q = shape(cs(Array.from({ length: 14 }, (_, i) => [cx + Math.cos(i / 14 * TAU2) * rx, cy + Math.sin(i / 14 * TAU2) * ry])), { sw: 3 });
  const n0 = Math.round(Math.min(rx, ry) / (L * .52));
  for (let k = 0; k <= n0; k++) { const u = 1 - k / (n0 + .3), a = rx * u, b = ry * u, n = Math.max(3, Math.round(Math.PI * (a + b) / (W * 1.12)));
    for (let i = 0; i < n; i++) { const t = (i + (k % 2) * .5) / n * TAU2, x = cx + Math.cos(t) * a, y = cy + Math.sin(t) * b, an = t * 180 / Math.PI; q += fo(x - Math.cos(t) * L * .45, y - Math.sin(t) * L * .45, an + r.range(-14, 14), L * r.range(.9, 1.12), W, { mid: (i + k) % 2 ? .75 : true, vsw: 1.8, bend: r.range(-.12, .12) }); } }
  return q;
}
/** Sebe aparada: escamas de folha em filas. */
function sebe(cima, baixo, nu, nv, o = {}) {
  const R = rede(cima, baixo); let m = '';
  for (let j = nv; j >= 0; j--) for (let i = -1; i <= nu; i++) { const u = (i + (j % 2) * .5) / nu, p = R(u, j / nv), z = R(u + 1 / nu, j / nv), mx = (p[0] + z[0]) / 2, my = (p[1] + z[1]) / 2, h = (baixo[0][1] - cima[0][1]) / nv * 1.02;
    m += shape(cs([[p[0], p[1], 1], [p[0] + 3, my + h * .62], [mx, my + h * 1.08, 1], [z[0] - 3, my + h * .62], [z[0], z[1], 1], [mx, my - 6]])); if ((i + j) % 9 === 0) m += line(`M${f(mx)} ${f(my + h * .25)}V${f(my + h * .72)}`, 1.8); }
  return inside(cs([...cima.map((p, i, l) => i % (l.length - 1) ? p : [...p, 1]), ...baixo.slice().reverse().map((p, i, l) => i % (l.length - 1) ? p : [...p, 1])]), m, { sw: 3 });
}
function fonte(x, y, s) {
  const T = X(x, y, 0, s), k = G(T), S = { sw: 3 }; let r = '';
  // plinto e taças
  r += shape(k([[-26, -10, 1], [-20, -40], [-14, -80], [-20, -110, 1], [20, -110, 1], [14, -80], [20, -40], [26, -10, 1]]), S) + line(k([[-18, -52, 1], [0, -47], [18, -52, 1]], false)) + line(k([[-15, -84, 1], [0, -80], [15, -84, 1]], false));
  const taca = (yy, w, h) => { let t = shape(k([[-w, yy, 1], [-w * .8, yy + h * .55], [-w * .3, yy + h], [w * .3, yy + h], [w * .8, yy + h * .55], [w, yy, 1]]), S); for (const u of [-.6, -.36, -.12, .12, .36, .6]) t += line(k([[w * u * 1.12, yy + 6, 1], [w * u * .85, yy + h * .55], [w * u * .42, yy + h - 1, 1]], false), 1.9); return t + ellipse(...T([0, yy]), w * s, 11 * s, 0, S); };
  // cortinas de água da taça grande para o lago
  r += taca(-142, 112, 40);
  r += shape(k([[-12, -146, 1], [-9, -180], [-12, -204, 1], [12, -204, 1], [9, -180], [12, -146, 1]]), S) + taca(-226, 62, 28);
  // cão de pedra? pinha com repuxo
  r += shape(k([[-9, -228, 1], [-16, -246], [-10, -266], [0, -276, 1], [10, -266], [16, -246], [9, -228, 1]]), S) + line(k([[-14, -240, 1], [0, -252], [13, -260, 1]], false), 1.8) + line(k([[14, -240, 1], [0, -252], [-13, -260, 1]], false), 1.8);
  // jatos fechados: repuxo e quedas
  const j = (l, w) => shape(ribbon(T(l), (t) => (w * Math.sin(Math.PI * Math.min(1, .12 + t * .8)) + 1) * s, 6));
  for (const q of [-1, 1]) r += j(E([[2, -276], [22, -316], [48, -290], [54, -232]], q), 11) + j(E([[1, -278], [8, -334], [26, -346], [36, -322]], q), 9);
  for (const q of [-1, 1]) r += j(E([[60, -224], [84, -214], [96, -180], [98, -148]], q), 13) + j(E([[108, -140], [140, -128], [156, -76], [158, -18]], q), 16) + j(E([[96, -132], [116, -118], [126, -74], [126, -14]], q), 13);
  // lago
  const w = 206;
  r += shape(k([[-w, -14, 1], [-w * .98, 24], [-w * .6, 48], [0, 58], [w * .6, 48], [w * .98, 24], [w, -14, 1]]), S);
  for (let i = 1; i < 10; i++) { const u = -1 + i * .2, d = Math.sqrt(1 - u * u); r += line(poly(T([[w * u, -14 + 27 * d], [w * u * .985, 12 + 46 * d]]), false)); }
  let ag = shape(k(mir([[0, -36], [w * .5, -33], [w * .9, -24], [w * .93, -12], [w * .6, 3], [0, 8]])));
  r += ellipse(...T([0, -14]), w * s, 28 * s, 0, S) + ag;
  for (const [a, b, c] of [[-60, -10, 40], [58, -6, 36], [-124, -18, 24], [126, -20, 26], [0, -20, 30]]) r += ellipse(...T([a, b]), c * s, 6.5 * s);
  return r;
}
/** Patinho a nadar. */
const pato = (x, y, s, q = 1) => { const T = X(x, y, 0, s * q, s), k = G(T); return shape(k([[24, -34, 1], [40, -32], [40, -25], [24, -25, 1]])) + shape(k([[-34, -20, 1], [-14, -16], [4, -20], [6, -40], [20, -46], [30, -34], [24, -18], [26, -4], [10, 6], [-18, 5]]), { sw: 2.8 }) + shape(k([[-20, -6, 1], [-4, -14], [12, -8], [0, 1]])) + circle(...T([19, -34]), 2.6 * s, { fill: '#000', sw: 1 }); };
function banco(x, y, s) {
  const k = (l) => poly(l.map(([a, b]) => [x + a * s, y + b * s])), c = X(x, y, 0, s); let r = '';
  for (const a of [-96, 84]) r += shape(k([[a, -118], [a + 12, -118], [a + 12, 0], [a, 0]]));
  for (const [t, h] of [[-112, 20], [-88, 20], [-64, 18]]) r += shape(k([[-110, t], [110, t], [110, t + h - 3], [-110, t + h - 3]]), { sw: 2.8 });
  r += shape(k([[-116, -42], [116, -42], [124, -28], [-124, -28]]), { sw: 2.8 }) + shape(k([[-124, -28], [124, -28], [124, -18], [-124, -18]]), { sw: 2.8 });
  for (const a of [-1, 1]) r += shape(cs(c(E([[92, -18, 1], [104, -18, 1], [100, -6], [110, 8, 1], [94, 8, 1], [90, -4]], a))), { sw: 2.8 }) + shape(cs(c(E([[96, -44, 1], [96, -66], [120, -70], [126, -60, 1], [106, -58], [106, -42, 1]], a))), { sw: 2.8 });
  return r;
}
/** Gato enroscado a dormir. */
function gatoSesta(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T); let r = shape(k([[-50, 0], [-56, -22], [-36, -42], [0, -46], [34, -36], [48, -16], [44, 0], [0, 4]]), { sw: 3 });
  for (const [a, b] of [[-34, -40], [-16, -45], [2, -46]]) r += shape(k([[a - 5, b - 1, 1], [a - 2, b + 14], [a + 3, b + 24, 1], [a + 7, b + 12], [a + 6, b - 1, 1]]));
  r += shape(k([[18, -36, 1], [20, -56, 1], [34, -46], [46, -46], [58, -56, 1], [62, -36, 1], [64, -22], [52, -8], [30, -8], [16, -20]]), { sw: 3 });
  r += line(k([[26, -26, 1], [31, -22], [36, -26, 1]], false)) + line(k([[45, -26, 1], [50, -22], [55, -26, 1]], false)) + shape(k([[37, -21], [44, -21], [40.5, -16]]), { fill: '#000', sw: 1 });
  return r + shape(ribbon(T([[-48, -6], [-24, 4], [14, 2], [36, -4]]), (t) => lerp(17, 11, t) * s, 6), { sw: 2.8 });
}
function ratinho(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T); return line(k([[-26, -4, 1], [-46, -8], [-54, -24], [-68, -22, 1]], false), 2.6) + shape(k([[-28, 0], [-32, -18], [-12, -34], [10, -32], [34, -14, 1], [26, -2], [0, 2]]), { sw: 2.8 }) + circle(...T([4, -34]), 10 * s) + circle(...T([18, -20]), 2.6 * s, { fill: '#000', sw: 1 }) + circle(...T([34, -14]), 3 * s, { fill: '#000', sw: 1 });
}
function caracol(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T); return line(k([[44, -24, 1], [50, -40], [58, -50]], false)) + line(k([[38, -26, 1], [38, -42], [42, -52]], false)) + shape(k([[-56, 0, 1], [-34, -12], [16, -14], [30, -28], [46, -30], [56, -20], [50, -6], [30, 0, 1]])) + circle(...T([-6, -32]), 30 * s) + line(k([[20, -16, 1], [16, -42], [-4, -48], [-20, -36], [-14, -20], [2, -20], [4, -34, 1]], false), 2);
}
const osso = (x, y, rot, s) => shape(cs(X(x, y, rot, s)([[-22, -7, 1], [22, -7, 1], [28, -18], [42, -14], [40, 0, 1], [42, 14], [28, 18], [22, 7, 1], [-22, 7, 1], [-28, 18], [-42, 14], [-40, 0, 1], [-42, -14], [-28, -18]])), { sw: 2.8 });
function passaro(x, y, s, q = 1) {
  const T = X(x, y, 0, s * q, s), k = G(T), w = {};
  let r = line(k([[2, 22, 1], [4, 36]], false)) + line(k([[14, 20, 1], [17, 35]], false)) + shape(k([[-34, 0, 1], [-84, 8, 1], [-86, 22, 1], [-36, 20, 1]]), w) + shape(k([[50, -34, 1], [68, -27, 1], [50, -20, 1]]), w);
  r += shape(k([[53, -28], [44, -46], [26, -52], [6, -44], [-14, -26], [-44, -4, 1], [-36, 18], [-8, 28], [22, 22], [44, 4], [52, -14]]), { sw: 2.8 }) + line(k([[50, -20, 1], [32, -16], [20, -2], [18, 22]], false)) + shape(k([[8, -20], [-12, -20], [-40, -4], [-62, 12, 1], [-38, 16], [-6, 14], [10, 0]]), w);
  return r + circle(...T([36, -34]), 4 * s, { fill: '#000', sw: 1 });
}
const cogu = (x, y, s) => { const g = X(x, y, 0, s); return shape(cs(g([[-13, -40], [-15, -10], [-20, 6], [0, 11], [20, 6], [15, -10], [12, -40]]))) + shape(cs(g([[-54, -42, 1], [-46, -72], [-22, -98], [6, -104], [32, -92], [50, -68], [54, -42, 1], [0, -36]]))) + ellipse(...g([-20, -70]), 10 * s, 9 * s) + ellipse(...g([14, -80]), 11 * s, 9 * s); };

PAG.parque = () => {
  const SW = 2.4, C = 3.4, r = rng(77);
  let b = '';
  // ---------- céu ----------
  b += circle(690, 118, 50); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU2, g = X(690, 118, i / 14 * 360); b += shape(cs(g([[58, -7, 1], [i % 2 ? 78 : 90, 0, 1], [58, 7, 1]]))); }
  const nuvem = (x, y, s) => shape(cs(X(x, y, 0, s)([[-100, 30, 1], [-104, 4], [-70, -8], [-62, -34], [-20, -46], [6, -26], [34, -44], [66, -28], [68, -6], [100, 0], [104, 28, 1], [0, 34]])));
  b += nuvem(296, 176, .56) + nuvem(806, 190, .66) + nuvem(560, 92, .5);
  // balão de ar quente
  { const g = X(368, 118, 5, 1), k = (l, z = true) => cs(g(l), z); let m = '';
    for (const q of [-1, 1]) m += line(k(E([[4, -60, 1], [20, -34], [23, -2], [9, 54, 1]], q), false)) + line(k(E([[4, -60, 1], [40, -34], [43, -2], [15, 54, 1]], q), false));
    m += line(k([[-60, -20, 1], [0, -8], [60, -20, 1]], false)) + line(k([[-60, 4, 1], [0, 16], [60, 4, 1]], false)) + line(poly(g([[-56, -12], [-32, 6], [-22, -3], [0, 12], [22, -3], [32, 6], [56, -12]]), false), 1.9);
    b += inside(k([[0, -62], [36, -50], [56, -14], [46, 20], [16, 54, 1], [-16, 54, 1], [-46, 20], [-56, -14], [-36, -50]]), m, { sw: 3 }) + line(poly(g([[-14, 54], [-11, 74]]), false)) + line(poly(g([[14, 54], [11, 74]]), false)) + shape(poly(g([[-14, 74], [14, 74], [11, 94], [-11, 94]])), { sw: 3 }) + line(poly(g([[-13, 81], [13, 81]]), false)); }
  // árvores ao fundo
  b += shape(cs([[-20, 360, 1], [160, 320], [420, 340], [700, 318], [1020, 340, 1], [1020, 520, 1], [-20, 520, 1]]));
  const cipreste = (x, y, h, w) => { let m = ''; for (let i = 0; i < 9; i++) m += line(cs([[x - w, y - h * (i / 9) + 14, 1], [x, y - h * (i / 9) - 6], [x + w, y - h * (i / 9) - 26, 1]], false)); return inside(cs([[x, y - h, 1], [x - w * .34, y - h * .6], [x - w * .5, y - h * .2], [x - w * .3, y], [x + w * .3, y], [x + w * .5, y - h * .2], [x + w * .34, y - h * .6]]), m, { sw: 3 }); };
  b += cipreste(272, 400, 210, 52) + cipreste(664, 400, 190, 50) + cipreste(728, 404, 140, 44);
  // sebe
  b += sebe([[-20, 368], [250, 362], [500, 366], [760, 360], [1020, 366]], [[-20, 440], [250, 436], [500, 440], [760, 436], [1020, 440]], 32, 4);
  // relvado
  b += shape(cs([[-20, 440, 1], [300, 430], [700, 432], [1020, 440, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  // árvore grande à esquerda, com casa de pássaros
  b += shape(cs([[62, 130, 1], [66, 260], [58, 380], [24, 450, 1], [160, 452, 1], [128, 380], [122, 260], [132, 130, 1]]), { sw: C });
  for (const [p, q2, z] of [[84, 90, 80], [104, 98, 108]]) b += line(cs([[p, 240, 1], [q2, 320], [z, 420, 1]], false)); b += ellipse(94, 300, 11, 16) + ellipse(94, 300, 5, 8, 0);
  b += copa(100, 128, 122, 104, 46, 27, r);
  // candeeiro e árvore pequena à direita
  b += shape(poly([[868, 436], [872, 190], [882, 190], [886, 436]]), { sw: 3 }) + shape(cs([[854, 442, 1], [860, 420], [894, 420], [900, 442, 1]]), { sw: 3 }) + shape(poly([[862, 192], [892, 192], [906, 128], [848, 128]]), { sw: 3 }) + line('M877 192V128') + shape(cs([[842, 128, 1], [862, 108], [877, 92, 1], [892, 108], [912, 128, 1]]), { sw: 3 }) + circle(877, 86, 6) + shape(poly([[858, 200], [896, 200], [896, 192], [858, 192]]));
  b += passaro(882, 65, .44, -1);
  // fonte
  b += fonte(480, 462, .96) + pato(378, 458, 1) + pato(440, 464, .68) + passaro(556, 296, .5, -1);
  // banco com gato, livro e cesto
  b += banco(826, 494, 1.02) + gatoSesta(868, 450, .8) + shape(poly([[766, 452], [802, 446], [820, 452], [784, 460]])) + shape(poly([[766, 452], [784, 460], [784, 466], [766, 458]])) + shape(poly([[784, 460], [820, 452], [820, 458], [784, 466]]));
  // canteiro à volta do lago
  const mini = (x, y, R, i) => fo(x, y + 4, -160, R * 2.3, R * 1.05, { mid: false }) + fo(x, y + 4, -20, R * 2.3, R * 1.05, { mid: false, bend: -.15 }) + flo(x, y, R, 5 + i % 3, { prega: 0, rot: i * 23, c: .35 });
  for (let i = 0; i < 9; i++) { if (i > 4 && i < 8) continue; const u = -1 + i / 4.5, x = 480 + u * 212, y = 474 + Math.sqrt(1 - u * u) * 42; b += mini(x, y, 18 + (i % 3) * 2, i); }
  // caminho de pedras irregulares
  for (const l of [[[-20, 520], [200, 540], [420, 530], [560, 540]], [[-20, 610], [200, 640], [400, 620], [560, 640]], [[-20, 730], [180, 742], [380, 716], [560, 720]], [[-20, 850], [200, 846], [400, 820], [560, 830]], [[620, 548], [780, 556], [1020, 534]], [[660, 640], [820, 640], [1020, 610]], [[640, 748], [820, 760], [1020, 720]], [[620, 850], [800, 850], [1020, 820]]]) b += line(spline(l));
  { const e = [[540, 512], [576, 580], [560, 660], [520, 740], [510, 830], [540, 980]], d = [[640, 506], [712, 580], [716, 660], [672, 740], [650, 830], [670, 980]], Q = rede(e, d), N = 14; let m = '';
    for (let i = 1; i < N; i++) { const u = i / N; m += line(spline([0, .25, .5, .75, 1].map((v) => { const p = Q(u, v); return [p[0], p[1] + Math.sin(v * Math.PI) * 5]; }))); }
    for (let i = 0; i < N; i++) for (const v of i % 2 ? [.33, .68] : [.2, .52, .82]) { const p = Q(i / N, v), z = Q((i + 1) / N, v), h = Math.sin(v * Math.PI) * 5; m += line(`M${f(p[0])} ${f(p[1] + h)}L${f(z[0])} ${f(z[1] + h)}`); }
    b += inside(cs([...e.map((p, i) => i ? p : [...p, 1]), [540, 1000, 1], [670, 1000, 1], ...d.slice().reverse().map((p, i) => i === 5 ? [...p, 1] : p)]), m, { sw: 3 }); }
  // tufos de erva fechados
  const tufo = (x, y, s) => fo(x, y, -118, 26 * s, 11 * s, { mid: false }) + fo(x, y, -62, 26 * s, 11 * s, { mid: false, bend: -.15 }) + fo(x, y, -90, 34 * s, 12 * s, { mid: false, bend: 0 });
  for (const [x, y, s] of [[54, 600, 1.7], [290, 612, 1.5], [760, 606, 1.6], [896, 566, 1.5], [748, 730, 1.7], [60, 780, 1.7]]) b += tufo(x, y, s);
  const marg = (x, y, i) => mini(x, y, 17, i);
  for (const [x, y] of [[300, 700], [48, 712]]) b += marg(x, y, x);
  for (const [x, y, s, a] of [[884, 596, .46, -8], [924, 572, .52, 2], [957, 604, .44, 8]]) b += line(`M${x} ${y}L${x - a * .3} ${y + 50}`) + tulipa(x, y, s, a) + fo(x, y + 54, -116, 44, 14, { mid: false }) + fo(x, y + 54, -62, 44, 14, { mid: false, bend: -.1 });
  // ---------- cães ----------
  b += caniche(186, 662, .92);
  b += galgo(500, 574, .74, -5);
  // disco no ar
  b += ellipse(718, 478, 36, 15, -18, { sw: 3 }) + ellipse(718, 475, 23, 8.5, -18);
  b += dalmata(858, 892, .96, -1);
  b += corgi(180, 886, .92);
  b += buldogue(424, 890, .84);
  b += cocker(666, 900, .84, -1);
  // ---------- pequenas descobertas e canteiro da frente ----------
  b += osso(474, 660, -14, .8) + caracol(926, 748, .55, -1) + borboleta(612, 524 - 330, 20, .32, { det: 0 }) + borboleta(228, 250, -20, .36, { det: 0 });
  const F = [[64, 950, 36, 8], [140, 958, 28, 5], [208, 948, 34, 10], [292, 960, 26, 6], [368, 950, 30, 7], [452, 958, 32, 12], [596, 952, 32, 6], [672, 960, 26, 5], [742, 950, 34, 9], [822, 958, 28, 6], [896, 946, 36, 11], [956, 960, 24, 5]];
  for (const [x, y, R] of F) for (const [a, l] of [[-150, 1.8], [-116, 1.7], [-64, 1.7], [-30, 1.8]]) b += fo(x, y + 12, a, R * l, R * .74, { mid: .75, vsw: 1.8, bend: a < -90 ? .1 : -.1 });
  b += cogu(520, 966, .46) + cogu(549, 968, .32) + ratinho(330, 928, .62);
  for (const [x, y, R, n] of F) b += n === 9 ? place(flower([[7, R, R * .9], [6, R * .66, R * .7]], R * .26, { notch: .08, rot: 12 }), x, y) : flo(x, y, R, n, { prega: n < 9 && R > 27 ? 1 : 0, vsw: 1.8, c: n > 9 ? .36 : .27, anel: n > 9, rot: x % 50, w: n > 9 ? 1.1 : 1 });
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
  const svg = await entintar(PAG[k](), nav, { cachorro: 700, teckel: 420 }[k] ?? 215);
  save('caes-' + k, svg.replace('</g></svg>', brilhos + '</g></svg>')); // brilho dos olhos por cima da tinta
}
await nav.close();
