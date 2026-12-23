// Tema ANIMAIS: animais-coelhos (1), animais-panda (2), animais-cavalo (3), animais-lobos (4).
// Uso: node ferramentas/paginas/animais.mjs [coelhos|panda|cavalo|lobos]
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

/** Campo de madeixas dentro de uma silhueta. dir(x, y) devolve o ângulo do pelo em graus. */
function pelagem(caixa, passo, L, W, dir, o = {}) {
  const [x0, y0, x1, y1] = caixa, l = [], am = (dir((x0 + x1) / 2, (y0 + y1) / 2)) * Math.PI / 180;
  for (let j = 0, y = y0; y <= y1; y += passo, j++) for (let x = x0 + (j % 2) * W * .5; x <= x1; x += W) l.push([x, y]);
  l.sort((a, b) => (b[0] * Math.cos(am) + b[1] * Math.sin(am)) - (a[0] * Math.cos(am) + a[1] * Math.sin(am)));
  return l.map(([x, y]) => { const a = dir(x, y); return fo(x - Math.cos(a * Math.PI / 180) * L * .4, y - Math.sin(a * Math.PI / 180) * L * .4, a, L, W * 1.36, { bend: o.bend ?? .1, mid: o.mid ?? .7, vsw: o.vsw }); }).join('');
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


/** Ponto numa rede entre duas curvas: u ao longo, v de cima (0) para baixo (1). */
const rede = (cima, baixo) => {
  const a = sample(cima, 24), b = sample(baixo, 24);
  return (u, v) => { const p = a[Math.round(Math.max(0, Math.min(1, u)) * (a.length - 1))], q = b[Math.round(Math.max(0, Math.min(1, u)) * (b.length - 1))]; return [lerp(p[0], q[0], v), lerp(p[1], q[1], v)]; };
};
let brilhos = '';
const PAG = {};
// ================= COELHOS NO TREVO (nível 1) =================
/** Trevo: três corações com nervura e faixa clara. */
function trevo(x, y, R, rot = 0, o = {}) {
  let r = '';
  for (const a of o.angs ?? [150, 30, -90]) {
    const g = X(x, y, a + rot, R / 100);
    const co = cs(g([[2, 0, 1], [24, -18], [50, -44], [82, -52], [106, -36], [108, -12], [94, 0, 1], [108, 12], [106, 36], [82, 52], [50, 44], [24, 18]]));
    r += inside(co, o.faixa === false ? line(poly(g([[14, 0], [62, 0]]), false)) : line(cs(g([[34, -60, 1], [48, -22], [66, 0, 1], [48, 22], [34, 60, 1]]), false)));
  }
  return r;
}
/** Membro que sai de um corpo: tapa o que está atrás, mas deixa aberta a linha entre o último e o primeiro ponto. */
const aba = (pts, sw) => shape(cs(pts), { extra: 'stroke="none"' }) + line(cs(pts, false), sw);
const caule = (pts, w = 16) => shape(ribbon(pts, (t) => lerp(w, w * .8, t)));
const margarida = (x, y, R, rot, n = 9) => place(flower([[n, R, R * .47]], R * .32, { rot }), x, y);
/** Cabeça de coelho de perfil, focinho para +x. g = transformação. */
function coelhoCabeca(g, s, o = {}) {
  const k = (l, z = true) => cs(g(l), z), C = o.C;
  const orelha = (bx, by, rot, L, W) => { const e = X(bx, by, rot); return [
    [[-W * .3, 6, 1], [-W * .56, -L * .32], [-W * .5, -L * .7], [-W * .12, -L * .98], [W * .1, -L], [W * .42, -L * .72], [W * .5, -L * .36], [W * .34, 10, 1]],
    [[-W * .04, -L * .07, 1], [-W * .28, -L * .36], [-W * .24, -L * .66], [0, -L * .87, 1], [W * .22, -L * .66], [W * .26, -L * .36]]].map((l) => l.map((p) => [...e(p.slice(0, 2)), p[2]])); };
  let r = '';
  const [a1, b1] = orelha(...o.longe); r += shape(k(a1), { sw: C }) + (o.longeDentro === false ? '' : shape(k(b1)));
  r += shape(k([[-74, -56], [-34, -80], [10, -78], [50, -58], [80, -40], [102, -20], [110, 4], [106, 26], [94, 48], [72, 62], [34, 70], [-6, 78], [-50, 78], [-88, 50], [-102, 6], [-96, -30]]), { sw: C });
  const [a2, b2] = orelha(...o.perto); r += aba(g(a2), C) + shape(k(b2));
  // bochecha, focinho e nariz
  r += line(k([[50, 66, 1], [34, 50], [34, 24], [52, 6, 1]], false));
  r += shape(k([[90, -20, 1], [104, -18], [110, -6], [106, 6], [94, 0]]), { fill: '#000', sw: 1 });
  r += line(k([[104, 4, 1], [96, 18], [88, 32], [72, 34, 1]], false));
  if (!o.semBigodes) for (const l of [[[110, 16, 1], [140, 20], [176, 12, 1]], [[108, 30, 1], [136, 42], [168, 44, 1]]]) r += line(k(l, false), 3);
  const [ex, ey] = g([6, -20]), [bx, by] = g([12, -30]);
  r += ellipse(ex, ey, 27 * s, 29 * s, 0) + ellipse(ex, ey, 18 * s, 21 * s, 0, { fill: '#000', sw: 1 });
  brilhos += circle(bx, by, 6.5 * s, { sw: .2 });
  return r;
}
PAG.coelhos = () => {
  const SW = 5, C = 6.4; let b = '';
  b += shape(cs([[-20, 560, 1], [160, 500], [420, 530], [700, 560], [1020, 480, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  // plantas altas por trás
  b += caule([[96, 890], [84, 760], [112, 580], [126, 420]], 20) + trevo(128, 410, 88, -8);
  b += caule([[600, 780], [604, 640], [650, 420], [716, 220]], 20) + margarida(724, 180, 118, 8, 8);
  b += caule([[880, 840], [930, 700], [920, 520], [866, 386]], 20) + trevo(862, 376, 88, 12, { faixa: false });

  // ---------- coelho de pé ----------
  const fundo = b; b = '';
  const c = (l, z = true) => cs(l, z);
  b += shape(c([[176, 752], [140, 736], [112, 756], [104, 790], [122, 822], [156, 832], [190, 812]]), { sw: C });
  // tronco
  b += shape(c([[262, 392], [226, 470], [186, 570], [158, 690], [164, 800], [230, 862], [340, 866], [424, 820], [450, 730], [452, 630], [446, 550], [424, 470], [400, 400], [330, 360]]), { sw: C });
  // tufo do peito
  b += aba([[316, 420, 1], [324, 462], [350, 500, 1], [364, 484], [372, 466, 1], [386, 500], [414, 524, 1], [416, 500], [410, 474, 1], [420, 484], [426, 488, 1]]);
  // braço de lá e de cá, patas caídas sobre o peito
  b += aba([[430, 524, 1], [464, 536], [494, 556], [506, 586], [494, 610], [474, 610], [452, 592, 1], [420, 570, 1]], C);
  
  b += aba([[368, 528, 1], [390, 556], [424, 572], [456, 592], [474, 622], [470, 652], [448, 664], [426, 650], [404, 628], [362, 624], [318, 596], [298, 548], [306, 490, 1]], C);
  b += line(c([[448, 666, 1], [446, 652], [450, 640, 1]], false), 4);
  // coxa e pé de cá
  b += aba([[196, 838, 1], [172, 780], [184, 706], [232, 652], [302, 638], [368, 664], [398, 716], [390, 776], [362, 826, 1]], C);
  b += shape(c([[196, 830], [250, 814], [330, 822], [388, 826], [412, 848], [402, 874], [352, 882], [260, 882], [200, 874], [182, 852]]), { sw: C });
  b += line(c([[384, 846, 1], [394, 852], [408, 850, 1]], false), 4) ;
  for (const l of [[[222, 560, 1], [208, 596], [206, 624, 1]], [[250, 560, 1], [240, 584], [238, 604, 1]]]) b += line(c(l, false), 4);
  b = fundo + place(b, 34, 0);
  b += coelhoCabeca(X(378, 330, -10, 1.12), 1.12, { C, longe: [-46, -60, 14, 200, 66], perto: [-74, -48, -16, 216, 74] });

  // borboleta que o coelho observa
  { const g = X(486, 176, 16, 1.08), k = (l, z = true) => cs(g(l), z);
    for (const q of [-1, 1]) { const m = (l) => l.map(([x, y, z]) => [x * q, y, z]);
      b += shape(k(m([[4, 4, 1], [30, 14], [52, 34], [44, 60], [22, 56], [4, 24, 1]]))) + shape(k(m([[4, 0, 1], [22, -40], [58, -62], [82, -46], [74, -8], [42, 12]]))) + shape(k(m([[24, -8, 1], [36, -34], [58, -40], [58, -18], [42, -4]])));
      b += line(k(m([[2, -22, 1], [10, -48], [22, -58, 1]]), false), 3.6); }
    b += shape(k([[-7, -18], [0, -26], [7, -18], [7, 20], [0, 40], [-7, 20]])); }

  // ---------- coelho a roer ----------
  { const G = (l) => l.map(([x, y, z]) => [618 + (x - 610) * .95, 884 + (y - 884) * .97, z]), S = (l) => shape(c(G(l)), { sw: C });
  b += S([[912, 734], [946, 712], [976, 734], [982, 770], [964, 804], [924, 806], [900, 786]]);
  b += S([[640, 560], [700, 516], [780, 502], [860, 536], [916, 610], [936, 710], [926, 800], [880, 860], [740, 880], [600, 876], [560, 800], [576, 660]]);
  b += aba(G([[930, 848, 1], [946, 780], [926, 704], [872, 650], [796, 640], [730, 674], [704, 734], [716, 794], [754, 836, 1]]), C);
  b += S([[934, 838], [870, 822], [780, 826], [710, 832], [688, 854], [700, 880], [760, 888], [880, 888], [942, 878], [956, 856]]);
  b += line(c(G([[720, 850, 1], [708, 858], [694, 856, 1]]), false), 4);
  b += aba(G([[632, 750, 1], [612, 796], [590, 832], [552, 846], [538, 868], [556, 886], [610, 886], [648, 872], [672, 830], [690, 780, 1]]), C);
  b += line(c(G([[566, 862, 1], [556, 870], [544, 868, 1]]), false), 4); }
  // trevo que está a comer
  b += caule([[520, 1000], [500, 900], [504, 812]], 19) + trevo(504, 812, 78, -6, { faixa: false });
  b += coelhoCabeca(X(628, 690, -24, -1.04, 1.04), 1.04, { C, longe: [-60, -58, -62, 190, 62], perto: [-80, -40, -92, 206, 70], semBigodes: true });

  // ---------- primeiro plano ----------
  b += margarida(112, 896, 78, 0, 8);
  for (const [x, y, q] of [[250, 940, 1], [640, 938, 1], [840, 934, -1]]) b += line(cs([[x - 22 * q, y - 22, 1], [x - 16 * q, y - 6], [x - 8 * q, y + 8, 1]], false)) + line(cs([[x + 4 * q, y - 40, 1], [x, y - 14], [x + 2 * q, y + 8, 1]], false)) + line(cs([[x + 34 * q, y - 26, 1], [x + 20 * q, y - 10], [x + 13 * q, y + 8, 1]], false));
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= PANDA-VERMELHO NO RAMO (nível 2) =================
/** Cana de bambu com nós; g(t) dá pontos ao longo do eixo. */
function bambu(pts, w, n, o = {}) {
  const s = sample(pts, 20), N = s.length - 1; let r = shape(ribbon(pts, () => w, 6), o);
  for (let i = 1; i <= n; i++) {
    const [x, y, a] = s[Math.round(N * (i - .5 + (o.fase ?? 0)) / n)], g = X(x, y, a * 180 / Math.PI), h = w / 2 + 4;
    r += shape(cs(g([[-6, -h], [6, -h], [9, 0], [6, h], [-6, h], [-3, 0]])), o);
  }
  return r;
}
/** Tufo de folhas de bambu: finas e pontiagudas, em leque. */
const folhasBambu = (x, y, ang, L, o = {}) => (o.v ?? [[-52, .78], [48, .74], [-24, .95], [22, .92], [0, 1.08]]).map(([d, k]) => fo(x, y, ang + d, L * k, L * .24, { bend: d / 420, mid: .82, ...o.f })).join('');
/** Pata com garras a apontar para +x. */
function pata(g, w, C, garras = 3) {
  let r = '';
  for (let i = 0; i < garras; i++) { const v = (i - (garras - 1) / 2) * w * .36; r += shape(cs(g([[-8, v - w * .13, 1], [w * .22, v - w * .1], [w * .44, v + w * .03, 1], [w * .2, v + w * .13], [-8, v + w * .13, 1]])), { sw: C * .75 }); }
  return r;
}
PAG.panda = () => {
  const SW = 3.8, C = 5; let b = ''; const c = (l, z = true) => cs(l, z), S = { sw: C };
  // ---------- cenário ----------
  b += circle(640, 300, 236);
  b += shape(c([[-20, 760, 1], [120, 730], [270, 770], [400, 800, 1], [470, 744], [560, 720], [640, 750], [760, 800], [1020, 720, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  b += shape(c([[-20, 880, 1], [160, 846], [380, 872], [620, 930], [840, 900], [1020, 850, 1], [1020, 1020, 1], [-20, 1020, 1]]));
  // nuvens
  for (const [x, y, q, z] of [[492, 172, 1, .9]]) if (z) b += shape(c(X(x, y, 0, q * z, z)([[-110, 0, 1], [-128, -22], [-104, -42], [-78, -34, 1], [-70, -66], [-28, -78], [2, -50, 1], [30, -68], [62, -52], [62, -28, 1], [92, -38], [116, -20], [104, 0, 1]])));
  b += bambu([[92, 1020], [100, 700], [84, 350], [96, -20]], 44, 5, { fase: .22 }) + bambu([[944, 1020], [930, 700], [946, 350], [926, -20]], 48, 5, { fase: .3 }) + bambu([[190, 1020], [204, 700], [196, 350], [214, -20]], 28, 6, { fase: .05 });
  b += folhasBambu(212, 92, 24, 150) + folhasBambu(928, 150, 196, 150);

  // ---------- ramo ----------
  const eixo = [[-20, 650], [180, 640], [420, 628], [660, 618], [860, 586], [1020, 520]];
  const casca = [-.24, .16].map((k) => line(spline(sample(eixo, 4).map(([x, y, a], i) => [x - Math.sin(a) * 84 * (k + .05 * Math.sin(i * 1.3 + k * 9)), y + Math.cos(a) * 84 * (k + .05 * Math.sin(i * 1.3 + k * 9))])), 3)).join('');
  // cauda atrás do ramo? não: nasce por cima e cai à frente
  b += inside(ribbon(eixo, (t) => 84 - t * 8), casca + ellipse(566, 634, 26, 15, -4) + ellipse(566, 634, 12, 6, -4), S);

  // ---------- corpo ----------
  // braço de lá, pousado no ramo
  b += shape(c([[262, 560], [210, 584], [158, 590], [124, 606], [112, 632], [126, 654], [170, 658], [232, 646], [300, 620]]), S);
  b += line(c([[122, 628, 1], [134, 636], [152, 634, 1]], false), 3.2) + line(c([[132, 610, 1], [146, 618], [164, 614, 1]], false), 3.2);
  const corpo = c([[360, 380], [430, 320], [520, 286], [620, 284], [720, 318], [796, 384], [836, 470], [838, 550], [800, 604], [700, 622], [540, 624], [420, 620], [340, 560]]);
  const P = rede([[340, 392], [430, 320], [520, 286], [620, 284], [720, 318], [796, 384], [850, 480]], [[330, 590], [430, 596], [530, 598], [620, 598], [700, 596], [770, 590], [860, 580]]);
  let pel = '';
  for (let i = 8; i >= 1; i--) for (let j = 0; j < 5; j++) { const u = .02 + (i + (j % 2) * .5) * .098, v = (j + .5) / 5, p = P(u, v), z = P(u + .06, v), a = Math.atan2(z[1] - p[1], z[0] - p[0]) * 180 / Math.PI; pel += fo(p[0], p[1], a + (v - .4) * 10, 92, 66 - v * 6, { mid: .7, bend: .06 }); }
  b += inside(corpo, pel, S);
  // cauda anelada
  const cauda = [[790, 500], [858, 556], [886, 656], [880, 776], [820, 876], [724, 916], [628, 890], [584, 838]];
  const lar = (t) => (70 + 62 * Math.sin(Math.PI * Math.min(1, t * .9 + .02))) * (1 - Math.pow(t, 5)) + 1, ax = sample(cauda, 24), NN = ax.length - 1;
  let an = '';
  for (let i = 1; i < 10; i++) { const t = i / 10.4, [x, y, a] = ax[Math.round(t * NN)], h = lar(t) * .62, g = X(x, y, a * 180 / Math.PI); an += line(cs(g([[-10, -h, 1], [8, -h * .55], [16, 0], [8, h * .55], [-10, h, 1]]), false)); if (i % 2 && i < 9) for (const v of [-.42, 0, .42]) an += line(poly(g([[20 - Math.abs(v) * 14, v * h], [36 - Math.abs(v) * 14, v * h]]), false), 3); }
  b += inside(ribbon(cauda, lar, 8), an, S);
  // perna de trás pendurada
  const pe = X(702, 812, 94); b += pata(pe, 74, C);
  b += aba([[640, 486, 1], [630, 550], [642, 620], [656, 700], [658, 770], [672, 806], [706, 818], [738, 800], [744, 750], [748, 690], [776, 630], [810, 560], [810, 484], [770, 430], [706, 418], [656, 450, 1]], C);
  // coxa: medalhão de folhas
  for (const [a, L, W] of [[-150, 60, 28], [-30, 60, 28], [-118, 78, 32], [-62, 78, 32], [-90, 92, 36]]) b += fo(716, 572, a, L, W, { mid: .7, bend: a < -90 ? .12 : -.12 });
  b += line(poly([[655, 716], [668, 698], [682, 726], [698, 700], [714, 726], [728, 700], [746, 714]], false));
  // braço de cá pendurado
  const ma = X(420, 798, 92); b += pata(ma, 70, C);
  b += aba([[366, 520, 1], [356, 590], [366, 660], [376, 730], [384, 780], [404, 804], [436, 800], [456, 772], [456, 710], [464, 640], [486, 570], [476, 490, 1]], C);
  b += line(poly([[374, 706], [386, 690], [400, 716], [414, 692], [428, 716], [442, 692], [457, 706]], false));

  // ---------- cabeça ----------
  const h = X(290, 440, -7, 1.16), H = (l, z = true) => cs(h(l), z), E = (l, q) => l.map((p) => [p[0] * q, ...p.slice(1)]);
  for (const q of [-1, 1]) {
    b += shape(H(E([[-46, -86, 1], [-74, -138], [-122, -174], [-168, -186, 1], [-184, -128], [-168, -72], [-134, -24, 1]], q)), S);
    b += shape(H(E([[-76, -86, 1], [-92, -122], [-120, -146], [-152, -156, 1], [-158, -118], [-144, -76], [-126, -50, 1]], q)));
  }
  b += shape(H(mir([[0, -104], [-46, -104], [-92, -88], [-130, -54], [-150, -14], [-172, 14], [-190, 26, 1], [-168, 34], [-158, 38, 1], [-164, 56], [-178, 72, 1], [-150, 74], [-136, 74, 1], [-134, 88], [-140, 102, 1], [-112, 98], [-76, 104], [-40, 118], [0, 122]])), S);
  for (const q of [-1, 1]) {
    // sobrancelha clara, face clara e lágrima escura
    b += shape(H(E([[-34, -34, 1], [-40, -62], [-62, -78], [-86, -66], [-92, -44], [-74, -40], [-54, -38]], q)));
    b += shape(H(E([[-100, -2], [-122, 8], [-154, 24, 1], [-138, 38, 1], [-146, 62, 1], [-122, 62, 1], [-116, 82, 1], [-90, 74], [-80, 52], [-90, 16]], q)));
    b += line(H(E([[-84, 18, 1], [-68, 44], [-60, 74], [-62, 106, 1]], q), false));
    // olho redondo e escuro
    const [ox, oy] = h([-58 * q, -4]);
    b += shape(H(E([[-32, 8, 1], [-40, -16], [-60, -26], [-80, -16], [-88, 4, 1], [-72, 14], [-52, 16]], q)), { sw: 3.2 }) + ellipse(ox, oy, 21, 22, 0, { fill: '#000', sw: 1 });
    b += ink(h(E([[-92, 6], [-82, -18], [-60, -29], [-39, -18], [-29, 10]], q)), 8, { start: .3, end: .3 });
    brilhos += circle(ox + 7, oy - 9, 6.5, { sw: .2 }) + circle(ox - 7, oy + 8, 2.6, { sw: .2 });
  }
  // focinho
  b += shape(H(mir([[0, 12], [-26, 16], [-46, 36], [-52, 62], [-38, 84], [-16, 90], [0, 88]])));
  b += line(H([[-20, 11, 1], [-18, -20], [-10, -60]], false), 3) + line(H([[20, 11, 1], [18, -20], [10, -60]], false), 3);
  b += shape(H(mir([[0, 24], [-20, 24], [-26, 36], [-14, 50], [0, 56]])), { fill: '#000', sw: 1 });
  b += line(poly(h([[0, 56], [0, 66]]), false)) + line(H([[-28, 64, 1], [-14, 74], [0, 66, 1], [14, 74], [28, 64, 1]], false));
  for (const q of [-1, 1]) for (const [x, y] of [[-34, 52], [-38, 64], [-28, 74]]) b += circle(...h([x * q, y]), 1.6, { fill: '#000', sw: 1 });

  // ---------- primeiro plano ----------
  b += folhasBambu(60, 960, -48, 170) + folhasBambu(500, 990, -88, 130) + folhasBambu(960, 970, -128, 160);
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= CAVALO LUSITANO (nível 3) =================
/** Madeixa de crina: fita em S que afila até à ponta, com n fios interiores que se juntam ao bordo antes da ponta. */
function crina(pts, W, n = 2, o = {}) {
  const m = o.max ?? .38, w = (t) => W * (t < m ? lerp(.3, 1, Math.sin(t / m * Math.PI / 2)) : Math.cos((t - m) / (1 - m) * Math.PI / 2) ** .8) + .5;
  const s = sample(pts, 12), N = s.length - 1; let r = '';
  for (let i = 1; i <= n; i++) {
    const k0 = i / (n + 1) - .5, l = [], fim = (o.fim ?? .62) + .22 * (1 - Math.abs(k0) * 1.4);
    s.forEach(([x, y, a], j) => { const t = j / N; if (t > fim) return; const u = t / fim, k = lerp(k0, (k0 <= 0 ? -.5 : .5), u ** 4), h = w(t) * k; if (j % 3 === 0 || u > .9) l.push([x - Math.sin(a) * h, y + Math.cos(a) * h]); });
    r += line(spline(l), o.vsw);
  }
  return inside(ribbon(pts, w, 6), r, { sw: o.sw ?? 3.6 });
}
/** Faixa entre duas linhas: correia. */
const correia = (pts, w, o = {}) => shape(ribbon(pts, () => w, 6), o);
PAG.cavalo = () => {
  const SW = 2.9, C = 4.2, fino = 2.2, S = { sw: C }; let b = ''; const c = (l, z = true) => cs(l, z);
  // ---------- azulejo por trás ----------
  const cx = 480, cy = 470;
  b += circle(cx, cy, 434) + circle(cx, cy, 414);
  for (let i = 0; i < 36; i++) { const a = i * 10 * Math.PI / 180, g = X(cx + Math.cos(a) * 364, cy + Math.sin(a) * 364, i * 10); b += shape(c(g([[-6, -30, 1], [20, -30], [44, 0], [20, 30], [-6, 30, 1]]))) + shape(c(g([[0, -13, 1], [14, -11], [24, 0], [14, 11], [0, 13, 1]]))); }
  b += circle(cx, cy, 364) + circle(cx, cy, 346);
  for (const [x, y, a] of [[30, 30, 45], [970, 30, 135], [30, 970, -45]]) { for (const d of [-32, 32, 0]) b += fo(x, y, a + d, d ? 118 : 150, d ? 52 : 58, { mid: .75, bend: d / 320 }); b += circle(x, y, 40) + circle(x, y, 22); }

  // ---------- cabeça: referência local, focinho para +x, testa para -y ----------
  const h = X(470, 250, 128, 1.15, -1.15), H = (l, z = true) => cs(h(l), z), pt = (x, y) => h([x, y]);
  // madeixas de trás
  const M = (pts, W, n, o) => { b += crina(pts, W, n, o); };
  M([[850, 650], [914, 730], [956, 836], [1030, 870]], 90, 2);
  M([[850, 610], [910, 640], [950, 730], [1030, 750]], 96, 3);
  M([[815, 510], [890, 520], [940, 606], [1030, 626]], 96, 2);
  M([[780, 410], [870, 410], [930, 496], [1010, 510], [1130, 470]], 100, 3);
  M([[730, 320], [840, 310], [910, 386], [1000, 386], [1130, 330]], 100, 3);
  M([[540, 215], [600, 130], [700, 84], [800, 110], [880, 80], [920, 10]], 76, 2);
  M([[600, 215], [700, 160], [810, 180], [900, 160], [960, 90], [950, 40]], 86, 3);
  M([[670, 250], [780, 226], [870, 286], [950, 270], [1010, 190]], 92, 3);

  // pescoço
  const pescoco = c([[440, 230, 1], [520, 190], [610, 196], [700, 260], [772, 370], [830, 510], [880, 680], [930, 860], [980, 1020, 1], [380, 1020, 1], [402, 900], [452, 790], [496, 690], [516, 590], [510, 500], [470, 400]]);
  const atras = b; b = '';
  b += line(c([[560, 470, 1], [592, 560], [590, 660], [556, 770], [520, 830, 1]], false), fino);
  // peitoral ornamentado
  const peit = [[425, 822], [520, 872], [650, 886], [790, 850], [900, 780]];
  b += correia(peit, 58, { sw: 3.4 }) + line(spline(sample(peit, 5).map(([x, y, a]) => [x - Math.sin(a) * 20, y + Math.cos(a) * 20])), fino) + line(spline(sample(peit, 5).map(([x, y, a]) => [x + Math.sin(a) * 20, y - Math.cos(a) * 20])), fino);
  { const q = sample(peit, 20); for (let i = 0; i < 9; i++) { const [x, y, a] = q[Math.round((.1 + i * .085) * (q.length - 1))]; b += i % 2 ? circle(x, y, 9) : shape(c(X(x, y, a * 180 / Math.PI)([[-19, 0, 1], [0, -13], [19, 0, 1], [0, 13]]))); } }

  b = atras + inside(pescoco, b, S);
  // orelha de lá
  b += shape(c([[402, 240, 1], [380, 190], [384, 128], [402, 84, 1], [436, 126], [452, 180], [450, 236, 1]]), S) + line(c([[414, 214, 1], [404, 170], [406, 122, 1]], false), fino);
  // cabeça
  const cab = H([[-14, -40], [30, -66], [80, -82], [130, -86], [200, -82], [280, -72], [340, -58], [390, -42], [424, -20], [438, 8], [432, 32], [418, 42, 1], [420, 58], [404, 76], [376, 78], [350, 62], [300, 62], [250, 74], [212, 98], [166, 120], [112, 124], [60, 106], [24, 70], [-4, 20]]);
  const antes = b; b = '';
  // boca, narina, olho, osso da face
  b += line(H([[418, 42, 1], [396, 42], [366, 34, 1]], false));
  b += shape(H([[378, -16, 1], [392, -24], [410, -12], [412, 6], [400, 14], [396, 0]]), { fill: '#000', sw: 1 }) + line(H([[366, -20, 1], [386, -36], [414, -24], [424, 2], [410, 22, 1]], false), fino);
  b += line(H([[158, -12, 1], [220, -14], [290, -4, 1]], false), fino) + line(H([[212, 98, 1], [222, 70], [206, 40, 1]], false), fino) + line(H([[404, 76, 1], [392, 62], [378, 58, 1]], false), fino);
  b += shape(H([[82, -32, 1], [92, -50], [112, -58], [132, -48], [146, -26, 1], [128, -20], [104, -20]])) + shape(H([[94, -34], [104, -50], [120, -50], [130, -36], [122, -23], [104, -23]]), { fill: '#000', sw: 1 });
  b += ink(h([[76, -26], [90, -52], [112, -62], [135, -51], [152, -22]]), 8, { start: .3, end: .3 }) + line(H([[74, -46, 1], [92, -68], [118, -74], [142, -62, 1]], false), fino) + line(H([[92, -12, 1], [116, -8], [140, -14, 1]], false), fino);
  { const [x, y] = pt(108, -44); brilhos += circle(x, y, 5, { sw: .2 }); }

  // ---------- cabeçada (recortada pela cabeça) ----------
  const T = (l, w, o) => { b += correia(h(l), w * 1.15, { sw: 3.4, ...o }); };
  const ros = (x, y, R) => { const [u, v] = pt(x, y); b += place(flower([[8, R, R * .62]], R * .42), u, v) + circle(u, v, R * .2); };
  T([[-6, -36], [22, 44], [56, 108]], 13);
  T([[-8, -34], [26, 0], [130, 18], [250, 26], [368, 44]], 19);
  // focinheira com losangos
  const foc = [[296, -62], [312, -30], [318, 10], [312, 40], [296, 66]];
  T(foc, 32);
  for (const [i, t] of [.14, .32, .68, .86].entries()) { const q = sample(h(foc), 20), [x, y, a] = q[Math.round(t * (q.length - 1))]; b += shape(c(X(x, y, a * 180 / Math.PI)([[-14, 0, 1], [0, -9], [14, 0, 1], [0, 9]]))); }
  // testeira com pérolas
  const tes = [[52, -78], [44, -52], [22, -22]];
  T(tes, 26);
  { const q = sample(h(tes), 20); for (const t of [.16, .4, .64]) { const [x, y] = q[Math.round(t * (q.length - 1))]; b += circle(x, y, 9.5) ; } }
  ros(20, -6, 24); ros(316, 22, 23);
  b = antes + inside(cab, b, S);
  // freio
  { const [x, y] = pt(376, 48), [u, v] = pt(394, 116); b += shape(ribbon([[x, y], [(x + u) / 2 - 8, (y + v) / 2], [u, v]], () => 12, 6)) + circle(u, v, 12) + circle(x, y, 24) + circle(x, y, 12);
    // rédea
    b += correia([[u, v], [u + 70, v + 74], [u + 210, v + 70], [u + 380, v + 6], [u + 560, v - 60]], 20, { sw: 3.4 }) + circle(u, v, 12); }

  // orelha de cá
  b += aba([[448, 256, 1], [424, 206], [432, 136], [462, 72, 1], [496, 124], [510, 190], [504, 246, 1]], C) + shape(c([[458, 240, 1], [441, 196], [447, 146], [463, 106, 1], [478, 150], [482, 196], [474, 240, 1]]));

  // ---------- crina da frente: das cernelhas para a nuca, cada madeixa tapa a raiz da anterior ----------
  M([[862, 600], [868, 740], [890, 880], [960, 940], [1030, 936]], 96, 3);
  M([[860, 570], [806, 690], [830, 800], [890, 890], [910, 1010]], 100, 3);
  M([[822, 470], [752, 590], [762, 710], [826, 810], [836, 920], [790, 990]], 100, 3);
  M([[776, 380], [694, 500], [696, 620], [760, 720], [770, 830], [716, 920]], 98, 3);
  M([[730, 300], [642, 410], [634, 530], [694, 640], [698, 740], [646, 826]], 94, 3);
  M([[676, 240], [596, 340], [584, 450], [636, 550], [640, 650], [586, 736]], 86, 3);
  M([[616, 200], [548, 290], [541, 380], [582, 470], [580, 556], [534, 626]], 76, 2);
  M([[552, 192], [506, 262], [508, 340], [540, 410], [524, 486]], 54, 1);
  // topete
  M([[478, 214], [410, 190], [340, 206], [296, 262], [232, 270]], 44, 1);
  M([[480, 226], [420, 216], [362, 240], [318, 296], [262, 326]], 42, 1);
  // fita de cetim entrelaçada
  const fita = (pts, w) => { b += shape(ribbon(pts, (t) => w * (.72 + .28 * Math.cos(t * Math.PI * (pts.length - 1))), 8), { sw: 3.2 }); };
  fita([[566, 214], [634, 296], [696, 284], [736, 370], [788, 424], [800, 520], [848, 592], [838, 690], [880, 770]], 30);

  // ---------- fitas e flores ----------
  const flor = (x, y, R, t, rot = 0) => place(t === 'p' ? flower([[8, R, R * .8], [7, R * .74, R * .66], [5, R * .46, R * .5]], R * .15, { notch: .08, rot }) : t === 'm' ? flower([[11, R, R * .46]], R * .32, { rot }) + circle(0, 0, R * .16) : flower([[5, R, R * 1.1]], R * .27, { notch: .12, rot }) , x, y);
  const lf = (x, y, L, ...as) => as.map((a) => fo(x, y, a, L, L * .46, { veins: 2, bend: .08, vsw: fino })).join('');
  b += [150, 62, 250].map((a) => fo(486, 224, a, 48, 22, { mid: false })).join('') + flor(486, 226, 27, 's', 20);
  b += lf(560, 210, 92, 200, 250, 300, 20, 80) + flor(566, 214, 56, 'p', 10);
  b += lf(690, 280, 78, 130, 200, 330) + flor(696, 284, 40, 'm');
  b += lf(786, 420, 84, 150, 210, 340, 40) + flor(788, 424, 50, 'p', 30);
  b += shape(c([[880, 770, 1], [834, 730], [794, 742], [799, 785], [840, 794]]), { sw: 3.2 }) + shape(c([[880, 770, 1], [906, 715], [948, 706], [957, 746], [920, 774]]), { sw: 3.2 }) + shape(c([[873, 774, 1], [843, 834], [856, 899], [830, 954, 1], [862, 945, 1], [882, 960, 1], [891, 890], [884, 834], [893, 779, 1]]), { sw: 3.2 }) + shape(c([[865, 755], [886, 750], [898, 766], [889, 788], [869, 787]]), { sw: 3.2 });
  b += lf(846, 590, 74, 120, 190, 330) + flor(848, 592, 38, 'm', 12);
  // primeiro plano: canteiro
  b += lf(120, 900, 130, 200, 250, 290, 330) + lf(300, 940, 120, 215, 260, 310, 345) + lf(520, 960, 110, 210, 250, 290, 330);
  b += flor(110, 900, 78, 'p', 0) + flor(232, 930, 50, 's', 20) + flor(340, 924, 66, 'p', 20) + flor(446, 952, 44, 'm', 5) + flor(540, 950, 54, 's', 40);
  return page(inside(rr(30, 30, 940, 940, 46), b), SW);
};

// ================= ALCATEIA AO LUAR (nível 4) =================
function pinheiro(x, y, h, w, n, o = {}) {
  let r = shape(`M${f(x - w * .07)} ${f(y - h * .1)}V${f(y)}H${f(x + w * .07)}V${f(y - h * .1)}Z`, o);
  for (let i = 0; i < n; i++) {
    const t = i / n, yb = y - h * .08 - h * .92 * t * .93, ww = w / 2 * (1 - t * .8), hh = h * .92 / n * 1.75, yt = Math.max(y - h, yb - hh);
    r += shape(cs([[x, yt, 1], [x - ww * .42, yb - hh * .3], [x - ww, yb, 1], [x - ww * .62, yb - hh * .02], [x - ww * .4, yb + hh * .06, 1], [x - ww * .18, yb], [x, yb + hh * .1, 1], [x + ww * .18, yb], [x + ww * .4, yb + hh * .06, 1], [x + ww * .62, yb - hh * .02], [x + ww, yb, 1], [x + ww * .42, yb - hh * .3]]), o);
  }
  return r;
}
/** Estrela de quatro pontas. */
const cintila = (x, y, R, o) => shape(poly([...Array(8)].map((_, i) => { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? R * .36 : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })), o);
/** Montanha com neve e facetas: cume (x, y), base em yb. */
function monte(x, y, e, d, yb, sw) {
  const h = yb - y, k = Math.min(.38, 70 / h);
  const P = (q, t) => [x + (q < 0 ? -e : d) * t, y + h * t];
  let r = shape(poly([[x, y], P(1, .3), [x + d * .52, y + h * .46], [x + d, yb], [x - e, yb], [x - e * .56, y + h * .5], P(-1, .28)]), { sw });
  r += shape(poly([[x, y], P(1, .3 * k / .3), [x + d * k * .62, y + h * k * .86], [x + d * k * .3, y + h * k * 1.3], [x + d * .03, y + h * k * .9], [x - e * k * .34, y + h * k * 1.35], [x - e * k * .6, y + h * k * .84], P(-1, k)]), { sw });
  return r + line(poly([[x + d * k * .3, y + h * k * 1.3], [x + d * .1, y + h * .62], [x + d * .26, y + h * .78], [x + d * .2, yb]], false), sw) + line(poly([[x - e * k * .34, y + h * k * 1.35], [x - e * .2, y + h * .7], [x - e * .3, yb]], false), sw);
}
/** Cabeça de lobo de perfil, focinho para +x, testa para -y. o: { C, sw, uiva, det } */
function cabecaLobo(g, s, o = {}) {
  const { C = 3.8, sw = 2.4, uiva = true, det = true } = o, k = (l, z = true) => cs(g(l), z); let r = '';
  // orelha de lá
  if (!uiva) r += shape(k([[8, -50, 1], [6, -104], [-12, -150, 1], [-42, -112], [-50, -50, 1]]), { sw: C });
  else r += shape(k([[-62, -52, 1], [-96, -92], [-128, -108, 1], [-122, -74], [-96, -34, 1]].map(([a, b, c]) => [a + 26, b - 10, c])), { sw: C });
  if (uiva) {
    // maxilar inferior, boca e língua
    r += shape(k([[8, 24, 1], [60, 24], [100, 36], [118, 40], [126, 50], [116, 62], [84, 68], [44, 78], [0, 96], [-30, 80, 1]]), { sw: C });
    r += shape(k([[14, 18, 1], [70, 10], [128, 4], [122, 38, 1], [96, 38], [56, 34]]), { fill: det ? '#fff' : '#000', sw });
    if (det) r += shape(k([[36, 24, 1], [70, 18], [104, 24], [110, 34, 1], [80, 36], [50, 33]]), { sw });
  } else r += shape(k([[8, 14, 1], [70, 12], [116, 6], [124, 16], [106, 28], [62, 38], [20, 58], [-20, 70, 1]]), { sw: C });
  // crânio, focinho e bochecha com madeixas
  r += shape(k([[-110, 20], [-112, -24], [-88, -52], [-48, -68], [-8, -66], [20, -54], [40, -38], [84, -32], [122, -30], [146, -26], [156, -12], [148, 2], [126, 8], [84, 14], [44, 22], [16, 32, 1], [14, 48], [22, 66, 1], [0, 58], [-10, 70], [-10, 92, 1], [-32, 76], [-46, 82], [-54, 104, 1], [-72, 78], [-100, 60]]), { sw: C });
  r += shape(k([[132, -30, 1], [148, -30], [159, -14], [150, 0], [138, -8]]), { fill: '#000', sw: 1 });
  if (det) {
    r += line(k([[126, -8, 1], [100, -6], [70, 2], [44, 22, 1]], false), sw) + line(k([[40, -38, 1], [54, -20], [90, -18, 1]], false), sw);
    r += ink(g([[12, -22], [26, -12], [46, -10], [60, -20]]), 7 * s, { start: .3, end: .3 }) + line(k([[4, -36, 1], [22, -42], [44, -30, 1]], false), sw);
    r += line(k([[8, -18, 1], [-10, 0], [-14, 26], [16, 32, 1]], false), sw) + line(k([[-24, -40, 1], [-40, -10], [-38, 30], [-10, 92, 1]], false), sw) + line(k([[-60, -30, 1], [-74, 10], [-68, 50], [-54, 104, 1]], false), sw);
  } else { const [x, y] = g([30, -20]); r += circle(x, y, 2.6, { fill: '#000', sw: 1 }) + line(k([[4, -30, 1], [-14, 6], [16, 32, 1]], false), sw); }
  // orelha de cá, deitada para trás a uivar e erguida em alerta
  const or = uiva ? [[-34, -58, 1], [-80, -104], [-142, -128, 1], [-136, -80], [-92, -26, 1]] : [[-20, -56, 1], [-26, -110], [-54, -156, 1], [-84, -112], [-86, -34, 1]];
  r += aba(g(or), C);
  const [cx, cy] = or.reduce(([a, b], [x, y]) => [a + x / 5, b + y / 5], [0, 0]);
  return r + (det ? line(k(or.map(([a, b, c]) => [lerp(a, cx, .36), lerp(b, cy, .36), c]), false), sw) : line(k([[lerp(or[0][0], or[4][0], .5), or[1][1] * .8, 1], [lerp(or[2][0], cx, .4), lerp(or[2][1], cy, .4), 1]], false), sw));
}
/** Lobo pequeno de pé, virado para +x, patas em y = 0. o: { uiva, cab: [x, y, rot] } */
function lobo(x, y, s, q = 1, o = {}) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z), S = { sw: 3 }, sw = 2.2;
  const perna = (l, d) => shape(k(l.map(([a, b, c]) => [a + d, b, c])), S);
  const tras = [[-104, -100], [-108, -70], [-114, -48], [-122, -36], [-114, -16], [-112, -3], [-98, 1], [-82, 0], [-80, -8], [-94, -16], [-98, -34], [-80, -50], [-58, -66], [-56, -100]];
  const frente = [[14, -100], [18, -56], [22, -30], [20, -8], [22, 1], [48, 1], [50, -7], [40, -14], [40, -34], [48, -60], [58, -100]];
  let r = perna(tras, 26) + perna(frente, 24);
  // cauda
  r += inside(ribbon(T([[-96, -108], [-126, -92], [-142, -58], [-138, -20]]), (t) => s * (18 + 30 * Math.sin(Math.PI * t ** .8)) * (1 - t ** 5) + .5, 6), line(k([[-160, -50, 1], [-146, -40], [-138, -52, 1], [-130, -40], [-116, -50, 1]], false), sw) + line(k([[-124, -96, 1], [-130, -72], [-140, -56, 1]], false), sw), S);
  r += shape(k([[-106, -104], [-96, -122], [-60, -128], [-20, -126], [10, -136], [32, -166], [66, -186], [100, -150], [84, -104, 1], [78, -112], [72, -86, 1], [62, -92], [52, -66, 1], [30, -62], [0, -62], [-40, -70], [-70, -62], [-100, -70]]), S);
  r += aba(T([[-60, -112, 1], [-52, -80], [-70, -58], [-94, -38], [-94, -18], [-80, -8], [-82, 0], [-98, 1], [-112, -3], [-114, -16], [-122, -36], [-114, -50], [-108, -76], [-106, -96, 1]]), 3) + aba(T([[52, -96, 1], [48, -60], [40, -34], [40, -14], [50, -7], [48, 1], [22, 1], [20, -8], [22, -30], [16, -58], [8, -84, 1]]), 3);
  // madeixas do dorso e do peito
  for (const [a, b, c, L] of [[-46, -108, 176, 40], [-32, -92, 172, 40], [-20, -108, 174, 40], [-6, -92, 168, 40], [6, -110, 160, 40]]) r += fo(...T([a + 16, b]), q > 0 ? c : 180 - c, L * s, 25 * s, { mid: false, bend: .1, sw });
  for (const [a, b, c, L] of [[20, -120, 116, 40], [40, -112, 100, 42], [60, -112, 88, 40], [32, -142, 124, 40], [56, -140, 100, 42], [78, -136, 84, 34]]) r += fo(...T([a, b]), q > 0 ? c : 180 - c, L * s, 23 * s, { mid: false, bend: 0, sw });
  const [cx, cy, rot] = o.cab ?? [72, -160, 8], [u, v] = T([cx, cy]);
  return r + cabecaLobo(X(u, v, q > 0 ? rot : 180 - rot, (o.uiva ? .4 : .345) * s, (q > 0 ? .42 : -.42) * s), .4 * s, { C: 3, sw, uiva: !!o.uiva, det: false });
}
/** Prolonga uma curva com um caracol na ponta: raio R, sentido q (1 = roda para a direita). */
function enrola(pts, R, q = 1, voltas = 1.25) {
  const s = sample(pts, 12), [x, y, a] = s[s.length - 1], cx = x - Math.sin(a) * R * q, cy = y + Math.cos(a) * R * q, a0 = Math.atan2(y - cy, x - cx), out = [];
  for (let i = 1; i <= voltas * 8; i++) { const u = i / (voltas * 8), rr0 = R * (1 - u * .62), t = a0 + q * i * Math.PI / 4; out.push([cx + Math.cos(t) * rr0, cy + Math.sin(t) * rr0]); }
  // pontos igualmente espaçados, para a largura afilar com o comprimento real
  const l = sample([...pts, ...out], 16), res = [l[0]]; let ac = 0;
  for (let i = 1; i < l.length; i++) { ac += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (ac >= 24) { res.push(l[i]); ac = 0; } }
  return res.map(([u, v]) => [u, v]);
}
/** Coruja pousada, de frente. */
function coruja(x, y, s, sw = 2.2) {
  const T = X(x, y, 0, s), k = (l, z = true) => cs(T(l), z); let r = '';
  r += shape(k([[-20, 44, 1], [-24, 84, 1], [0, 92, 1], [24, 84, 1], [20, 44, 1]]), { sw });
  const corpo = k(mir([[0, -72], [-26, -74], [-54, -92, 1], [-52, -50], [-50, -10], [-44, 30], [-24, 56], [0, 62]]));
  let q = ''; for (let j = 3; j >= 0; j--) for (let i = -3; i <= 3; i++) q += fo(...T([(i + (j % 2) * .5) * 19, -8 + j * 15]), 90, 24 * s, 22 * s, { mid: false, bend: 0, sw });
  r += inside(corpo, q, { sw: 3.2 });
  for (const v of [-1, 1]) {
    r += shape(k([[v * 50, -34, 1], [v * 62, 0], [v * 54, 40], [v * 30, 60, 1], [v * 25, 26], [v * 30, -6]]), { sw: 3 }) + line(k([[v * 56, 6, 1], [v * 46, 14], [v * 36, 12, 1]], false), sw) + line(k([[v * 54, 26, 1], [v * 44, 34], [v * 35, 32, 1]], false), sw);
    for (const d of [-7, 3, 13]) r += ellipse(...T([v * 15 + d - 3, 60]), 5 * s, 9 * s, 0, { sw });
  }
  r += shape(k(mir([[0, -58], [-22, -68], [-46, -56], [-50, -32], [-34, -12], [-12, -12], [0, -24]])), { sw });
  for (const v of [-1, 1]) { r += circle(...T([v * 23, -38]), 16 * s, { sw }) + circle(...T([v * 22, -38]), 9.5 * s, { fill: '#000', sw: 1 }); const [a, b] = T([v * 22 + 3.4, -42]); brilhos += circle(a, b, 3 * s, { sw: .2 }); }
  return r + shape(k([[-7, -34, 1], [0, -38], [7, -34, 1], [0, -14, 1]]), { sw });
}
/** Rato-do-campo sentado, virado para +x. */
function rato(x, y, s, q = 1, sw = 2.2) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z);
  let r = shape(ribbon(T([[-34, -8], [-70, -2], [-92, -20], [-84, -44], [-66, -40]]), (t) => s * lerp(13, 5, t), 6), { sw });
  r += shape(k([[-40, -6], [-46, -34], [-24, -62], [6, -66], [30, -44], [36, -14], [26, 0], [-24, 2]]), { sw: 3 });
  r += circle(...T([8, -84]), 15 * s, { sw });
  r += shape(k([[-4, -66], [6, -84], [28, -88], [48, -74], [66, -58], [62, -48], [40, -42], [12, -44]]), { sw: 3 }) + circle(...T([14, -88]), 17 * s, { sw }) + circle(...T([14, -88]), 9 * s, { sw });
  r += circle(...T([42, -70]), 4.4 * s, { fill: '#000', sw: 1 }) + circle(...T([66, -54]), 4.4 * s, { fill: '#000', sw: 1 });
  r += shape(k([[4, -40, 1], [22, -34], [42, -36], [44, -26], [26, -20], [2, -26, 1]]), { sw }) + line(k([[-20, 0, 1], [-34, -22], [-14, -38], [8, -24], [6, 0, 1]], false), sw);
  return r + shape(k([[-4, -4], [18, -8], [38, -4], [38, 4], [-2, 5]]), { sw });
}
/** Coelho pequeno agachado, virado para +x. */
function coelhinho(x, y, s, q = 1, sw = 2.2) {
  const T = X(x, y, 0, s * q, s), k = (l, z = true) => cs(T(l), z);
  let r = circle(...T([-86, -34]), 17 * s, { sw });
  r += shape(k([[34, -84], [0, -92], [-44, -84], [-80, -50], [-84, -14], [-60, 0], [40, 0], [58, -30]]), { sw: 3 });
  r += aba(T([[-64, 0, 1], [-72, -34], [-46, -60], [-14, -50], [-2, -22], [-12, 0, 1]]), sw) + shape(k([[-56, -8], [-20, -12], [10, -8], [12, 3], [-50, 4]]), { sw }) + shape(k([[30, -10], [58, -10], [64, 0], [54, 5], [28, 4]]), { sw });
  return r + coelhoCabeca(X(...T([58, -86]), 0, .46 * s * q, .46 * s), .46 * s, { C: 3, longe: [-50, -58, -26, 150, 56], perto: [-74, -44, -52, 160, 60], semBigodes: true });
}
/** Traça de asas abertas. */
function traca(x, y, rot, s, sw = 2.2) {
  const T = X(x, y, rot, s), k = (l, z = true) => cs(T(l), z); let r = '';
  for (const v of [-1, 1]) { const m = (l) => l.map(([a, b, c]) => [a * v, b, c]);
    r += line(k(m([[3, -20, 1], [12, -38], [26, -42, 1]]), false), sw) + shape(k(m([[4, 4, 1], [26, 10], [44, 30], [30, 46], [10, 34], [2, 16, 1]])), { sw }) + shape(k(m([[4, -12, 1], [30, -32], [66, -36, 1], [62, -8], [38, 14], [6, 8, 1]])), { sw }) + circle(...T([v * 40, -14]), 10 * s, { sw }); }
  return r + shape(k([[-6, -14], [0, -22], [6, -14], [6, 14], [0, 30], [-6, 14]]), { sw });
}
PAG.lobos = () => {
  const SW = 2.4, fino = 1.9, C = 3.8, S = { sw: C }, r = rng(17); let b = ''; const c = (l, z = true) => cs(l, z);
  // ---------- lua e céu ----------
  b += circle(384, 250, 212) + circle(384, 250, 190);
  for (const [x, y, u, v] of [[300, 190, 34, 28], [372, 140, 20, 16], [300, 300, 22, 19], [420, 330, 30, 23], [356, 236, 15, 13], [364, 384, 18, 13], [246, 252, 14, 13]]) b += ellipse(x, y, u, v, -14) + (u > 19 ? ellipse(x + 3, y + 3, u * .6, v * .58, -14) : '');
  for (const [x, y, R] of [[560, 70, 17], [640, 128, 13], [716, 74, 18], [840, 62, 14], [930, 110, 17], [780, 128, 11], [616, 60, 9], [126, 250, 9], [900, 60, 9], [196, 66, 11], [76, 74, 12], [130, 380, 12], [70, 440, 10]]) b += cintila(x, y, R * 1.25);

  // ---------- serra ao fundo ----------
  b += monte(150, 400, 170, 130, 640) + monte(330, 440, 130, 150, 660) + monte(236, 480, 100, 90, 660);
  for (const [x, y, h] of [[60, 640, 100], [104, 650, 80], [336, 650, 84], [378, 660, 112], [420, 668, 90], [296, 648, 64]]) b += pinheiro(x, y, h, h * .62, 4);

  // ---------- floresta à direita ----------
  b += shape(c([[640, 560, 1], [760, 520], [880, 440], [1020, 400, 1], [1020, 900, 1], [640, 900, 1]]));
  for (const [x, y, h] of [[900, 520, 150], [965, 560, 190], [860, 600, 150], [915, 660, 190], [966, 740, 200], [872, 740, 170], [924, 810, 170]]) b += pinheiro(x, y, h, h * .6, 5);

  // ---------- rochedo ----------
  b += shape(poly([[330, 1020], [352, 900], [392, 866], [404, 838], [470, 824], [560, 834], [640, 822], [760, 832], [850, 808], [930, 830], [1020, 800], [1020, 1020]]), S);
  for (const l of [[[392, 866], [450, 880], [520, 868], [560, 834]], [[450, 880], [440, 940], [470, 1000]], [[520, 868], [570, 910], [560, 1000]], [[570, 910], [660, 892], [640, 822]], [[660, 892], [720, 930], [800, 900], [760, 832]], [[720, 930], [710, 1000]], [[800, 900], [870, 910], [930, 830]], [[870, 910], [860, 1000]], [[352, 900], [400, 930], [440, 940]]]) b += line(poly(l, false));

  // ---------- pelo que o vento leva: madeixas da nuca a virar céu ----------
  const M = (pts, W, n, o) => { b += crina(pts, W, n, { sw: 3.2, ...o }); };
  M([[752, 540], [826, 476], [900, 500], [1040, 470]], 60, 2);
  M(enrola([[728, 480], [790, 414], [860, 394], [914, 410]], 44, 1, 1.35), 78, 2, { fim: .5, max: .22 });
  M([[706, 430], [790, 340], [890, 350], [1040, 330]], 82, 2);
  M(enrola([[676, 366], [740, 280], [820, 240], [896, 246]], 50, 1, 1.35), 88, 2, { fim: .5, max: .22 });
  M([[656, 330], [736, 220], [850, 200], [940, 170], [1040, 180]], 72, 2);
  M(enrola([[630, 306], [670, 210], [740, 150], [812, 136]], 42, 1, 1.35), 70, 2, { fim: .5, max: .22 });

  // ---------- lobo a uivar ----------
  // pata da frente de lá
  b += shape(c([[452, 560], [444, 640], [432, 720], [426, 780], [416, 806], [396, 818], [392, 834], [410, 842], [452, 840], [462, 820], [464, 780], [478, 700], [510, 620]]), S);
  const tronco = c([[500, 300], [470, 370], [440, 450], [430, 530], [446, 610], [500, 680], [540, 780], [600, 832], [760, 836], [826, 800], [838, 720], [808, 620], [764, 520], [716, 430], [664, 330], [590, 290]]);
  // interior: madeixas em cima, serra e pinhal em baixo
  let t = '';
  for (const [x, y, R] of [[622, 566, 9], [722, 566, 11], [600, 634, 10]]) t += cintila(x, y, R * 1.3);
  t += monte(610, 596, 90, 90, 800) + monte(700, 580, 90, 110, 800) + monte(548, 640, 60, 80, 800);
  for (const [x, y, h] of [[530, 780, 90], [574, 790, 104], [614, 800, 84], [650, 806, 96]]) t += pinheiro(x, y, h, h * .55, 4);
  t += pelagem([440, 330, 740, 548], 44, 86, 46, (x, y) => 112 - (x - 450) * .2 + (y - 330) * .02, { mid: .7, vsw: fino });
  b += inside(tronco, t, S);
  // coxa com pinhal
  const coxa = c([[700, 850, 1], [640, 834], [606, 796], [604, 746], [630, 690], [676, 640], [730, 604], [786, 612], [824, 664], [846, 736], [846, 800], [820, 850, 1]]);
  let q = shape(c([[772, 682, 1], [748, 690], [738, 712], [750, 732], [774, 736, 1], [764, 720], [760, 702]])) + shape(c([[600, 760, 1], [680, 736], [740, 760], [860, 730, 1], [860, 860, 1], [600, 860, 1]]));
  for (const [x, y, h] of [[654, 796, 74], [700, 800, 88], [806, 794, 88], [752, 806, 70]]) q += pinheiro(x, y, h, h * .58, 4);
  q += shape(c([[600, 806, 1], [700, 792], [860, 800, 1], [860, 860, 1], [600, 860, 1]]));
  // franja de madeixas no alto da anca
  for (const [x, y, a] of [[640, 676, 118], [812, 646, 64], [672, 646, 112], [786, 624, 72], [704, 624, 104], [758, 612, 82], [731, 612, 92]]) q += fo(x, y, a, 62, 40, { mid: .7, vsw: fino });
  b += shape(c([[690, 800], [640, 802], [590, 810], [560, 824], [556, 842], [590, 852], [700, 852]]), S) + line(c([[572, 832, 1], [584, 838], [598, 834, 1]], false)) + line(c([[586, 818, 1], [600, 824], [614, 820, 1]], false));
  b += inside(coxa, q, S);
  // pata da frente de cá
  b += aba([[486, 560, 1], [492, 640], [488, 720], [482, 780], [470, 808], [450, 822], [446, 838], [464, 848], [510, 846], [522, 828], [524, 784], [540, 700], [572, 620], [584, 560, 1]], C);
  for (const [x, y, a, L] of [[506, 640, 92, 56], [532, 636, 100, 56], [494, 596, 88, 66], [522, 592, 94, 70], [552, 592, 104, 70], [480, 556, 88, 70], [510, 548, 90, 74], [542, 546, 96, 76], [572, 548, 104, 70]]) b += fo(x, y, a, L, 38, { mid: .7, vsw: fino });
  b += line(poly([[490, 734], [498, 720], [506, 742], [514, 722], [522, 742], [530, 728]], false)) + line(c([[458, 834, 1], [470, 840], [482, 836, 1]], false)) + line(c([[472, 820, 1], [486, 828], [498, 822, 1]], false)) + line(c([[402, 830, 1], [412, 836], [424, 832, 1]], false));
  // cauda à volta das patas
  const cau = [[858, 800], [836, 856], [770, 884], [670, 898], [586, 898], [516, 880]], lc = (t) => (24 + 66 * Math.sin(Math.PI * t ** .7)) * (1 - t ** 6) + .5, ec = sample(cau, 20); let pc = '';
  for (let i = 8; i >= 0; i--) { const u = .06 + i * .085, [x, y, a] = ec[Math.round(u * (ec.length - 1))], n = 2 + (i + 1) % 2, W = lc(u + .05); for (let j = 0; j < n; j++) { const v = (j + .5) / n - .5; pc += fo(x - Math.sin(a) * v * W, y + Math.cos(a) * v * W, a * 180 / Math.PI + v * 14, 62, W / n * 1.4, { bend: .08, mid: .7, vsw: fino }); } }
  b += inside(ribbon(cau, lc, 8), pc, S);
  // pinheiros que nascem do dorso
  for (const [x, y, h] of [[782, 570, 88], [806, 624, 110], [836, 690, 116], [852, 764, 110]]) b += pinheiro(x, y, h, h * .58, 5);
  // gola e cabeça
  const gola = [[486, 396, 100], [520, 410, 92], [556, 414, 84], [592, 408, 74], [626, 392, 62], [500, 356, 104], [536, 368, 92], [574, 368, 80], [610, 356, 66], [640, 336, 50]];
  for (const [x, y, a] of gola) b += fo(x, y, a, 92, 46, { mid: .7, vsw: fino });
  b += cabecaLobo(X(556, 256, -122, 1.12, -1.12), 1.12, { C });

  // ---------- alcateia ----------
  b += shape(c([[-20, 610, 1], [70, 596], [200, 600], [330, 624], [420, 690], [410, 800, 1], [-20, 800, 1]]), { sw: 3.2 });
  b += lobo(286, 652, .74, -1, { uiva: true, cab: [70, -170, -52] }) + lobo(112, 640, .58, 1);
  for (const [x, y, h] of [[52, 700, 84], [384, 730, 84]]) b += pinheiro(x, y, h, h * .6, 4);
  b += shape(c([[-20, 730, 1], [80, 700], [200, 706], [320, 730], [396, 790], [386, 880], [350, 1020, 1], [-20, 1020, 1]]), S);
  b += lobo(180, 852, 1.02, 1);

  // ---------- ramo com coruja ----------
  const ram = [[-10, 300], [60, 286], [130, 290], [206, 262]];
  for (const [t, d, L] of [[.2, 60, 62], [.36, -58, 50], [.46, 62, 66], [.66, 58, 62], [.78, -54, 58], [.86, 50, 54], [1, 0, 62]]) { const q = sample(ram, 20), [x, y, a] = q[Math.round(t * (q.length - 1))]; b += fo(x, y, a * 180 / Math.PI + d, L, L * .5, { veins: 2, vsw: fino, bend: .08 }); }
  b += shape(ribbon(ram, (t) => lerp(24, 7, t), 6), { sw: 3 }) + coruja(102, 214, 1.02) + traca(238, 120, -24, .92);

  // ---------- primeiro plano: bosque com bichos escondidos ----------
  const feto = (pts, L, n) => { const q = sample(pts, 20), N = q.length - 1; let ls = ''; for (let i = n - 1; i >= 0; i--) { const t = (i + .6) / (n + .4), [x, y, a] = q[Math.round(t * N)], l = L * Math.min(1, .45 + t * 2.4) * (1 - t) ** .62 + 8, A = a * 180 / Math.PI; for (const v of [1, -1]) ls += fo(x, y, A + v * lerp(74, 48, t), l, Math.max(11, Math.min(l * .5, 18)), { bend: -v * .1, mid: false }); } const [x, y, a] = q[N]; return ls + line(spline(pts)) + fo(x, y, a * 180 / Math.PI, 26, 15, { mid: false, bend: 0 }); };
  const flor = (x, y, R, n, rot = 0) => place(flower([[n, R, R * (n > 6 ? .54 : 1.12)]], R * .32, { rot, notch: n > 6 ? 0 : .13 }) + (n > 6 ? '' : [...Array(n)].map((_, i) => { const a = (i * 360 / n + rot) * Math.PI / 180; return line(`M${f(Math.cos(a) * R * .42)} ${f(Math.sin(a) * R * .42)}L${f(Math.cos(a) * R * .66)} ${f(Math.sin(a) * R * .66)}`, fino); }).join('')), x, y);
  const lq = (x, y, L, ...as) => as.map((a) => fo(x, y, a, L, L * .42, { veins: 2, vsw: fino, bend: .08 })).join('');
  // toca na rocha, com dois olhos
  b += shape(c([[596, 990, 1], [590, 940], [612, 912], [650, 900], [688, 912], [708, 950], [704, 990, 1]]), { sw: 3.2 }) + shape(c([[614, 990, 1], [610, 946], [634, 922], [660, 916], [684, 934], [692, 962], [688, 990, 1]]));
  for (const x of [636, 666]) { b += ellipse(x, 954, 12, 13) + ellipse(x + 1, 955, 6, 8, 0, { fill: '#000', sw: 1 }); brilhos += circle(x + 3, 951, 2.2, { sw: .2 }); }
  b += caracol(498, 922, .74, 1);
  b += feto([[44, 1000], [50, 930], [80, 870], [60, 810]], 46, 8) + feto([[338, 1000], [330, 930], [350, 872], [336, 820]], 42, 8) + feto([[944, 1000], [936, 930], [946, 870], [926, 812]], 48, 8) + feto([[560, 1000], [556, 950], [570, 900]], 34, 5) + feto([[752, 1000], [756, 950], [740, 900]], 36, 5);
  b += coelhinho(196, 970, .74, -1) + rato(872, 950, .86, -1);
  b += cogumelo(284, 950, .66, { dots: 3 }) + cogumelo(318, 964, .44, { dots: 0, rot: 10 }) + cogumelo(724, 962, .5, { dots: 2, rot: 6 });
  b += ourico(440, 958, .8, 1);
  for (const [x, y, L, ...as] of [[70, 960, 66, 200, 250, 300, 345], [150, 975, 54, 200, 245, 300], [262, 976, 50, 220, 270, 320], [540, 966, 60, 200, 250, 300, 340], [774, 970, 58, 200, 250, 300, 345], [910, 966, 60, 200, 250, 300], [364, 974, 48, 210, 260, 320], [838, 978, 44, 220, 270, 320]]) b += lq(x, y, L, ...as);
  for (const [x, y, R, n, t] of [[72, 958, 34, 5, 10], [148, 968, 25, 10, 0], [262, 972, 24, 5, 30], [540, 960, 32, 10, 8], [774, 960, 32, 5, 40], [912, 958, 32, 10, 0], [364, 970, 22, 5, 12], [838, 972, 20, 10, 0]]) b += flor(x, y, R * 1.18, n, t);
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
  save('animais-' + k, svg.replace('</g></svg>', brilhos + '</g></svg>')); // brilho dos olhos por cima da tinta
}
await nav.close();
