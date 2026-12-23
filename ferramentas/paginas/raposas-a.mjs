// Tema RAPOSAS (a): cria sentada (1) e retrato outonal (3).
// Uso: node ferramentas/paginas/raposas-a.mjs [cria|retrato ...]
import { createRequire } from 'node:module';
import { rng, f, lerp, spline, poly, sample, shape, line, circle, ellipse, ink, inside, flower, place, page, save } from '../kit.mjs';

// ---------- Ajudas locais (cs, fo e entintar vêm de floresta.mjs) ----------
/** Transformação de pontos (não mexe na espessura do traço): X(x, y, rot°, sx, sy)([[x,y],...]). */
const X = (x, y, rot = 0, sx = 1, sy = sx) => {
  const c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180);
  const g = (p) => Array.isArray(p[0]) ? p.map(g) : [x + p[0] * sx * c - p[1] * sy * s, y + p[0] * sx * s + p[1] * sy * c, ...p.slice(2)];
  return g;
};
/** Curva suave com cantos: um ponto [x, y, 1] é um bico. */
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
/** Membro aberto: enche a forma mas só traça a linha dada, para se fundir com o corpo em cima. */
const membro = (pts, o = {}) => `<path d="${cs(pts, false)}Z" fill="#fff" stroke="none"/>` + line(cs(pts, false), o.sw);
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

const PAG = {};

/** Linha de tufos: cantos ligados por arcos; k = curvatura (sinal alterna para fazer chamas). */
const tufos = (pts, k = .2) => `M${f(pts[0][0])} ${f(pts[0][1])}` + pts.slice(1).map((q, i) => { const p = pts[i], s = i % 2 ? -.55 * k : k; return `Q${f((p[0] + q[0]) / 2 + (q[1] - p[1]) * s)} ${f((p[1] + q[1]) / 2 - (q[0] - p[0]) * s)} ${f(q[0])} ${f(q[1])}`; }).join('');
/** Flor de pétalas encostadas (sem sobreposição): n pétalas, raio R, miolo m; entalhe = ponta em coração. */
function margarida(x, y, n, R, m, rot = 0, entalhe = 0) {
  let r = '';
  const t = Math.PI / n, k = Math.tan(t), ri = R * .64 * Math.cos(t), z = entalhe ? .9 : 1;
  for (let i = 0; i < n; i++) {
    const p = X(x, y, rot + i * 360 / n)([[0, 0], [ri, -ri * k], [R * .86, -R * .9 * k], [R * (entalhe ? 1.1 : 1), -R * .72 * k], [R * z, 0], [R * (entalhe ? 1.1 : 1), R * .72 * k], [R * .86, R * .9 * k], [ri, ri * k]]).map((q) => `${f(q[0])} ${f(q[1])}`);
    r += shape(`M${p[0]}L${p[1]}C${p[2]} ${p[3]} ${p[4]}C${p[5]} ${p[6]} ${p[7]}Z`);
  }
  return r + circle(x, y, m);
}

// ================= CRIA (nível 1) =================
PAG.cria = () => {
  const SW = 5.5;
  let fundo = '', b = '', frente = '';
  // sol grande e colina
  fundo += circle(520, 480, 418);
  fundo += shape(cs([[-20, 770, 1], [140, 722], [330, 740], [560, 790], [800, 760], [1020, 700, 1], [1020, 1020, 1], [-20, 1020, 1]]));

  // --- cauda ---
  const cauda = cs([[680, 880], [780, 912], [876, 890], [930, 810], [944, 700], [930, 590], [890, 492], [838, 428], [764, 388, 1], [744, 452], [746, 530], [762, 610], [766, 680], [744, 740], [690, 812]]);
  b += inside(cauda, line(tufos([[730, 566], [776, 536], [796, 606], [826, 548], [852, 612], [876, 536], [950, 560]])));
  b += line(cs([[826, 836, 1], [870, 776], [882, 700]], false));
  // --- tronco ---
  const tronco = cs([[380, 470], [340, 560], [338, 640], [385, 760], [430, 860], [560, 892], [690, 884], [742, 820], [738, 730], [702, 630], [640, 540], [570, 470]]);
  b += shape(tronco);
  // coxa e pé de trás
  b += shape(cs([[720, 870], [640, 856], [580, 858], [548, 876], [548, 902], [584, 914], [690, 914], [738, 896]]));
  b += membro([[738, 730], [742, 815], [716, 874], [650, 878], [586, 846], [556, 780], [576, 700], [640, 656], [700, 668]]);
  b += line(cs([[576, 880, 1], [584, 894], [580, 913, 1]], false));
  // pata da frente mais afastada e mais próxima, com meias escuras
  const longe = [[436, 744], [420, 780], [422, 850], [420, 886], [336, 890], [298, 876], [308, 846], [340, 824], [347, 740], [336, 640], [337, 600]];
  const perto = [[556, 660], [540, 740], [524, 810], [522, 850], [530, 884], [500, 908], [440, 908], [400, 894], [410, 862], [440, 838], [444, 790], [434, 748]];
  const meia = (p, z) => { const id = 'm' + p[0][0]; return membro(p) + `<clipPath id="${id}"><path d="${cs(p, false)}Z"/></clipPath><g clip-path="url(#${id})">${line(tufos(z, .12))}</g>`; };
  b += meia(longe, [[330, 772], [362, 750], [378, 790], [396, 752], [430, 772]]);
  b += meia(perto, [[430, 790], [464, 760], [484, 806], [506, 764], [545, 784]]);
  for (const [x, y] of [[334, 868], [362, 870], [438, 886], [468, 888]]) b += line(cs([[x, y, 1], [x - 6, y + 10], [x - 3, y + 20, 1]], false));
  // peitilho
  b += `<clipPath id="tr"><path d="${tronco}"/></clipPath><g clip-path="url(#tr)">${shape(tufos([[300, 480], [310, 600], [372, 632], [384, 604], [420, 694], [438, 640], [474, 722], [494, 640], [548, 672], [556, 560], [570, 470]], .12) + 'Z')}</g>` + `<clipPath id="tl"><path d="M300 480H420V626H300ZM600 480H800V770H600Z"/></clipPath><g clip-path="url(#tl)">${line(tronco)}</g>`;

  // --- cabeça ---
  const h = X(450, 352, 13, 1.02), H = (l, c = true) => cs(h(l), c);
  b += shape(H([[-4, -112], [-54, -122, 1], [-94, -196], [-164, -262, 1], [-196, -160], [-190, -76], [-202, -10], [-222, 32], [-254, 66, 1], [-228, 68], [-206, 76, 1], [-214, 100], [-236, 126, 1], [-202, 116], [-176, 100, 1], [-176, 122], [-190, 148, 1], [-148, 136], [-110, 136], [-78, 160], [-58, 184], [-32, 192], [-4, 184], [22, 160], [60, 140], [108, 142], [160, 160, 1], [160, 138], [168, 120, 1], [196, 126], [226, 130, 1], [212, 106], [210, 82, 1], [234, 78], [262, 76, 1], [226, 36], [208, -10], [200, -72], [210, -160], [182, -260, 1], [106, -196], [56, -120, 1]]));
  // orelhas
  for (const l of [[[-86, -124], [-154, -218], [-168, -92], [-142, -122], [-126, -90], [-108, -116]], [[90, -122], [170, -216], [176, -88], [150, -118], [130, -66], [112, -112]]]) {
    const [a, t, c, d, e, g] = h(l), q = l[0][0] < 0 ? -1 : 1;
    const Q = (p, z, k) => `Q${f((p[0] + z[0]) / 2 + (z[1] - p[1]) * k)} ${f((p[1] + z[1]) / 2 - (z[0] - p[0]) * k)} ${f(z[0])} ${f(z[1])}`;
    b += shape(`M${f(a[0])} ${f(a[1])}` + Q(a, t, .1 * q) + Q(t, c, .14 * q) + Q(c, d, -.15 * q) + Q(d, e, .12 * q) + Q(e, g, .12 * q) + Q(g, a, -.15 * q) + 'Z');
  }
  // máscara branca
  b += line(H([[-219, 28, 1], [-166, 26], [-116, 46], [-84, 84], [-62, 126, 1]], false)) + line(H([[223, 32, 1], [160, 28], [88, 44], [30, 84], [-4, 126, 1]], false));
  // olhos
  for (const [cx, w, q] of [[-106, .88, -1], [70, 1, 1]]) {
    const e = (l) => h(l.map((p) => [cx + p[0] * w * q, -6 + p[1], ...p.slice(2)]));
    const olho = cs(e([[-46, 34, 1], [-40, -6], [-14, -36], [20, -38], [46, -20], [50, 4], [30, 32], [-6, 40]]));
    const [jx, jy] = h([[cx - 4, 0]])[0], g = X(jx, jy, 13), [ax, ay] = g([-8, -13]), [bx, by] = g([9, 14]);
    b += inside(olho, ellipse(jx, jy, 27, 31, 13, { fill: '#000' }) + circle(ax, ay, 9, { sw: .5 }) + circle(bx, by, 4, { sw: .5 }), { sw: 7 });
    b += ink(e([[-54, 48], [-46, 14], [-32, -22], [-2, -41], [28, -40], [58, -24]]), 13, { start: .15, end: .15, peak: .6 });
    b += ink(e([[-8, -64], [12, -74], [32, -70]]), 9, { start: .3, end: .3 });
  }
  // nariz e boca
  b += shape(H([[-68, 128], [-36, 117], [-2, 126], [-6, 144], [-36, 160], [-62, 146]]), { fill: '#000' });
  b += line(H([[-35, 158, 1], [-35, 170, 1]], false)) + line(H([[-56, 168, 1], [-46, 175], [-35, 170, 1], [-22, 175], [-10, 166, 1]], false), 4.5);

  // --- borboleta ---
  const B = X(190, 566, 26, .92), Bz = (l) => cs(B(l));
  for (const q of [-1, 1]) {
    const m = (l) => Bz(l.map((p) => [p[0] * q, ...p.slice(1)]));
    b += shape(m([[0, 6], [30, 14], [62, 30], [64, 66], [34, 84], [10, 52]]));
    b += shape(m([[0, 4], [18, -40], [62, -78], [102, -72], [98, -22], [60, 14], [24, 18]]));
    const [sx, sy] = B([66 * q, -32]); b += circle(sx, sy, 16);
    b += line(cs(B([[0, -30, 1], [8 * q, -54], [26 * q, -72]]), false));
  }
  b += shape(Bz([[0, -32], [-9, -18], [-7, 20], [0, 48], [7, 20], [9, -18]]));

  // --- flores ---
  const caule = (p) => line(cs(p, false));
  frente += caule([[142, 1000], [148, 900], [130, 780]]) + fo(147, 936, -164, 96, 56, { bend: .14 });
  frente += margarida(130, 756, 8, 92, 28, 8);
  frente += fo(268, 944, 4, 128, 48, { bend: -.12 }) + margarida(238, 888, 5, 80, 21, -18, 1);
  frente += fo(840, 940, 176, 140, 50, { bend: .12 }) + margarida(862, 864, 7, 94, 28, 10);
  return page(inside(rr(30, 30, 940, 940, 46), fundo + b + frente), SW);
};

/** Fita de largura variável ao longo de uma curva, com bico na ponta. w(t) = largura total. */
function fita(pts, w, per = 5) {
  const s = sample(pts, per), n = s.length - 1, a = [], b = [];
  s.forEach(([x, y, t], i) => { if (i === n) return; const h = w(i / n) / 2; a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]); });
  a[0][2] = 1; b[b.length - 1][2] = 1;
  return cs([...a, [s[n][0], s[n][1], 1], ...b]);
}
/** Madeixa em chama: base larga, curva para o lado de bend e bico que vira ao contrário. fios = linhas de fluxo [desvio, início, fim]. */
function mecha(x, y, ang, L, W, bend, o = {}) {
  const c = X(x, y, ang)([[0, 0], [L * .34, bend * L * .3], [L * .7, bend * L * .74], [L, bend * L * (o.vira ?? .72)]]);
  const w = (t) => W * (.8 + 1.15 * t) * Math.pow(1 - t, .95);
  let r = shape(fita(c, w), { sw: o.sw });
  const s = sample(c, 6), n = s.length - 1;
  (o.fios ?? []).forEach(([k, a, z]) => { const p = []; for (let i = Math.round(a * n); i <= Math.round(z * n); i++) { const [X0, Y0, t] = s[i], h = w(i / n) * k; p.push([X0 - Math.sin(t) * h, Y0 + Math.cos(t) * h]); } r += line(spline(p), o.vsw); });
  return r;
}
/** Folha de carvalho com lóbulos redondos e nervuras. */
function carvalho(x, y, ang, s, o = {}) {
  const g = X(x, y, ang, s, s * (o.flip ? -1 : 1));
  const up = [[0, 0, 1], [16, -7], [30, -22], [46, -26], [52, -12, 1], [58, -32], [78, -44], [92, -32], [88, -15, 1], [102, -36], [124, -40], [134, -26], [126, -13, 1], [142, -24], [160, -20], [172, 0]];
  let r = shape(cs(g([...up, ...up.slice(1, -1).reverse().map(([a, b, c]) => [a - 4, -b * .94, c])])), o) + line(spline(g([[-(o.pe ?? 18), 4], [0, 0], [60, 3], [120, 1], [152, 0]])), o.sw);
  for (const [a, m, c] of [[34, 66, 20], [68, 100, 19]]) for (const q of [1, -1]) r += line(spline(g([[a, 2], [(a + m) / 2 + 3, q * c * .5], [m - 14, q * c * 1.25]])), F);
  return r;
}
/** Folha de bordo: pecíolo em 0,0, ponta para +x. */
function bordo(x, y, ang, s, o = {}) {
  const g = X(x, y, ang, s);
  const m = [[104, 0, 1], [86, -9], [78, -22, 1], [68, -13], [52, -14, 1], [60, -30], [74, -44, 1], [62, -48], [60, -74, 1], [46, -60], [30, -62, 1], [28, -46], [16, -32, 1], [2, -42], [-18, -54, 1], [-14, -34], [-20, -18, 1], [-8, -10]];
  let r = line(cs(g([[-34, 7, 1], [-14, 4], [0, 0, 1]]), false), 4.4) + shape(cs(g([...m, [0, 0, 1], ...m.slice(1).reverse().map(([a, b, c]) => [a, -b, c])])), o);
  for (const [a, c] of [[86, 0], [50, -60], [50, 60], [-10, -42], [-10, 42]]) r += line(poly(g([[0, 0], [a, c]]), false), F);
  return r;
}
const F = 2.3;
/** Raminho de bagas ao longo de uma curva. */
function bagas(pts, n, R, o = {}) {
  const s = sample(pts, 14), N = s.length - 1; let a = line(spline(pts)), b = '';
  for (let i = 0; i < n; i++) {
    const [x, y, t] = s[Math.round(N * lerp(o.de ?? .25, 1, i / (n - 1)))], q = i % 2 ? 1 : -1, k = i === n - 1 ? 0 : q * 1.0, d = i === n - 1 ? R : R * 1.75;
    const X0 = x + Math.cos(t + k) * d, Y0 = y + Math.sin(t + k) * d;
    a += line(`M${f(x)} ${f(y)}L${f(X0)} ${f(Y0)}`); b += circle(X0, Y0, R) + circle(X0 + Math.cos(t + k) * R * .45, Y0 + Math.sin(t + k) * R * .45, 1.4, { fill: '#000', sw: 1 });
  }
  return a + b;
}
/** Feto: folíolos fechados aos pares. */
function feto(pts, L, n, W = 20) {
  const s = sample(pts, 20), N = s.length - 1; let r = line(spline(pts)), l = '';
  for (let i = n - 1; i >= 0; i--) { const t = (i + .7) / (n + .4), [x, y, a] = s[Math.round(t * N)], c = L * Math.min(1, .5 + t * 2) * Math.pow(1 - t, .6) + 8, A = a * 180 / Math.PI; for (const q of [1, -1]) l += fo(x, y, A + q * lerp(72, 46, t), c, Math.max(11, Math.min(c * .5, W)), { bend: -q * .1, mid: false }); }
  const [x, y, a] = s[N]; return l + r + fo(x, y, a * 180 / Math.PI, 28, 15, { mid: false, bend: 0 });
}
const peonia = (x, y, R, rot = 0) => place(flower([[8, R, R * .82], [7, R * .72, R * .66], [5, R * .45, R * .5]], R * .15, { notch: .07, rot }), x, y);
const estames = (x, y, R, rot = 0) => margarida(x, y, 5, R, R * .28, rot, 1) + [...Array(5)].map((_, i) => { const g = X(x, y, rot + i * 72, R); return line(poly(g([[.4, 0], [.62, 0]]), false), F); }).join('');
const dalia = (x, y, R, rot = 0) => margarida(x, y, 12, R, R * .4, rot) + circle(x, y, R * .2);

// ================= RETRATO (nível 3) =================
PAG.retrato = () => {
  const SW = 3, r = rng(31);
  let b = '', atras = '', gola = '', cara = '', coroa = '';

  // --- orelhas ---
  const orelha = (fora, dentro, pelos) => shape(cs(fora), { sw: 4 }) + inside(cs(dentro), pelos.map((p) => mecha(...p, { fios: [[0, .1, .72]], vsw: F })).join(''));
  cara += orelha([[420, 300, 1], [402, 220], [348, 118, 1], [318, 200], [312, 290], [330, 360, 1]],
    [[402, 296, 1], [386, 226], [350, 156, 1], [334, 216], [330, 290], [340, 340, 1]],
    [[394, 226, 226, 60, 24, -.14], [406, 256, 218, 78, 30, -.14], [410, 292, 222, 90, 32, -.12], [386, 320, 240, 84, 30, -.1]]);
  cara += orelha([[530, 300, 1], [580, 200], [690, 88, 1], [738, 190], [756, 290], [738, 380, 1]],
    [[566, 300, 1], [610, 212], [682, 136, 1], [712, 210], [726, 296], [712, 366, 1]],
    [[612, 196, -46, 84, 30, .16], [588, 226, -38, 118, 38, .16], [572, 262, -36, 142, 42, .14], [580, 300, -42, 140, 42, .12], [618, 318, -56, 130, 40, .1], [664, 330, -74, 112, 36, .06]]);

  // --- anel de bases à volta da face, com a direção do pelo em cada ponto ---
  const anel = [[748, 330, 34], [784, 420, 46], [770, 520, 56], [705, 602, 66], [610, 655, 78], [505, 680, 89], [405, 676, 100], [345, 636, 114], [318, 565, 128], [335, 470, 142]];
  const em = (t, d = 0) => { const u = Math.min(8.999, t * 9), i = Math.floor(u), k = u - i, p = (m) => { const at = (j) => anel[Math.max(0, Math.min(9, j))][m]; return .5 * (2 * at(i) + (at(i + 1) - at(i - 1)) * k + (2 * at(i - 1) - 5 * at(i) + 4 * at(i + 1) - at(i + 2)) * k * k + (3 * at(i) - at(i - 1) - 3 * at(i + 1) + at(i + 2)) * k ** 3); }; const a = p(2), q = a * Math.PI / 180; return [p(0) + Math.cos(q) * d, p(1) + Math.sin(q) * d, a]; };
  // --- cabeça: crânio, bochecha de trás com dois tufos, bochecha da frente em chamas ---
  const nT = 9, dt = .56 / nT; let chamas = '', fluxo = '', mascara;
  for (let i = 0; i < nT; i++) {
    const t = .01 + i * dt, a = em(t, -14), z = em(t + dt, -14), p = em(t + dt * 1.15 + .012, 74 + (i % 2) * 16 - (i === nT - 1 ? 26 : 0)), m = em(t + dt * .3, 52), v = em(t + dt * 1.1, 22);
    if (!i) chamas += `L${f(a[0])} ${f(a[1])}`;
    chamas += `Q${f(m[0])} ${f(m[1])} ${f(p[0])} ${f(p[1])}Q${f(v[0])} ${f(v[1])} ${f(z[0])} ${f(z[1])}`;
    if (i === 4) mascara = z;
    else if (i < nT - 1) { const q = Math.atan2(z[1] - v[1], z[0] - v[0]), L = 44 + (i * 37) % 30; fluxo += ink([[z[0], z[1]], [z[0] + Math.cos(q - .12) * L * .5, z[1] + Math.sin(q - .12) * L * .5], [z[0] + Math.cos(q - .3) * L, z[1] + Math.sin(q - .3) * L]], 4.5, { start: .9, end: .1, peak: .1 }); }
  }
  const tras = cs([[742, 350], [660, 290], [570, 264], [480, 262], [400, 288], [340, 334], [322, 384], [330, 430], [324, 480], [296, 528], [246, 570, 1], [288, 568], [312, 556, 1], [304, 590], [274, 624, 1], [330, 616], [400, 640], [470, 668]], false);
  const cab = tras + `L${f(em(.57, -14)[0])} ${f(em(.57, -14)[1])}`;
  // o contorno da frente percorre-se ao contrário: junta-se em dois traços com um só enchimento
  const frenteD = 'M742 350' + chamas;
  cara += `<path d="${frenteD}L470 668L400 640L345 590L345 384L350 334L480 262Z" fill="#fff" stroke="none"/><path d="${tras}Z" fill="#fff" stroke="none"/>` + line(tras, 4) + line(frenteD, 4);
  // focinho por cima da bochecha de trás
  const foc = [[388, 440], [366, 486], [364, 530], [350, 570], [336, 596], [340, 622], [346, 640], [354, 660], [376, 674], [416, 674], [464, 668], [494, 663]];
  cara += membro([...foc], { sw: 4 });
  // máscara branca: contorno por baixo do olho até à bochecha
  cara += line(cs([[402, 594, 1], [432, 548], [486, 516], [556, 504], [630, 512], [694, 540], [mascara[0], mascara[1], 1]], false));
  // risca escura do canto do olho ao focinho
  cara += shape(cs([[472, 496, 1], [462, 524], [436, 548], [408, 580, 1], [418, 540], [440, 508]]));
  cara += line(cs([[396, 486, 1], [384, 530], [362, 582, 1]], false));
  // olhos
  const olho = (p, ix, iy, rx, ry, px, tinta) => inside(cs(p), ellipse(ix, iy, rx, ry, 0, { sw: F }) + ellipse(ix, iy, px, ry * .74, 4, { fill: '#000' }) + circle(ix - px * .95, iy - ry * .2, 7.5, { sw: .5 }), { sw: 4.5 }) + ink(tinta, 11, { start: .12, end: .1, peak: .55 });
  cara += olho([[474, 492, 1], [492, 452], [530, 421], [572, 414], [606, 412, 1], [592, 446], [558, 478], [514, 489]], 543, 448, 38, 42, 11, [[464, 508], [488, 454], [528, 418], [574, 411], [616, 405]]);
  cara += olho([[406, 490, 1], [398, 452], [378, 428], [358, 420], [342, 422, 1], [346, 452], [360, 479], [384, 488]], 371, 451, 24, 40, 7, [[410, 500], [398, 450], [378, 424], [356, 416], [334, 414]]);
  // nariz e boca
  cara += shape(cs([[336, 592], [348, 580], [376, 577], [400, 584], [404, 596], [390, 612], [370, 624], [352, 618], [340, 606]]), { fill: '#000' });
  cara += line(cs([[368, 630, 1], [366, 648, 1]], false)) + line(cs([[346, 646, 1], [354, 652], [366, 648, 1], [400, 658], [450, 648], [500, 620, 1]], false));


  // --- gola ---
  const curva = (a) => (a < 92 ? 1 : -1);
  const fila = (n, d, fn, de = 0, ate = 1) => { const l = [...Array(n)].map((_, i) => i).sort((p, q) => Math.abs(q - n * .5) - Math.abs(p - n * .5)); return l.map((i) => { const [x, y, a] = em(lerp(de, ate, i / (n - 1)), d); return fn(x, y, a, i); }).join(''); };
  // de trás para a frente: folhas de outono, madeixas que já têm nervuras, madeixas de pelo
  const fundoG = (a) => Math.max(0, 1 - Math.abs(a - 86) / 46); // 1 por baixo do queixo, 0 dos lados
  const mais = (n, d, e, fn, de, ate) => fila(n, 0, (x, y, a, i) => { const q = a * Math.PI / 180, D = d + e * fundoG(a); return fn(x + Math.cos(q) * D, y + Math.sin(q) * D, a, i); }, de, ate);
  gola += bagas([[330, 820], [220, 900], [140, 950], [96, 1024]], 8, 14, { de: .42 }) + bagas([[800, 760], [890, 850], [960, 890], [1004, 964]], 8, 14, { de: .42 });
  gola += mais(13, 186, 34, (x, y, a, i) => [() => carvalho(x, y, a + 8 * curva(a), 1.1, { flip: a > 92 }), () => bordo(x, y, a, 1.3), () => fo(x, y, a, 170, 96, { veins: 4, vsw: F, bend: .1 * curva(a) })][i % 3](), .02, .98);
  gola += mais(11, 82, 26, (x, y, a, i) => fo(x, y, a - 6 * curva(a), 205 + r.range(-12, 12), 98, { veins: 4, vsw: F, bend: .14 * curva(a) }));
  // bagas e flores presas entre as folhas e o pelo
  gola += dalia(292, 858, 52) + estames(664, 930, 60, 8) + peonia(936, 640, 58) + dalia(574, 978, 44) + estames(196, 706, 44, 30);
  gola += mais(12, -46, 0, (x, y, a, i) => mecha(x, y, a - 10 * curva(a), 243 + 30 * fundoG(a) + r.range(-20, 20), 82, .2 * curva(a), { fios: [[-.16, .3, .86], [.2, .3, .7]], vsw: F }));

  // --- coroa ---
  atras += feto([[436, 280], [414, 200], [432, 120], [462, 62]], 80, 6, 26) + feto([[536, 280], [572, 200], [566, 124], [540, 62]], 80, 6, 26);
  atras += carvalho(490, 250, -91, 1.18);
  const L = (x, y, as, l, w) => as.map((a) => fo(x, y, a, l, w, { veins: 2, vsw: F, bend: .1 })).join('');
  coroa += L(390, 280, [150, 105, 65], 80, 44) + L(480, 264, [128, 92, 55, 20], 98, 52) + L(590, 274, [100, 60, 20, -20], 88, 48) + L(690, 312, [130, 85, 200], 76, 42);
  coroa += L(752, 366, [-60, -15, 40, 100, 140], 100, 52);
  coroa += estames(340, 322, 36, 10) + dalia(396, 274, 46) + estames(578, 266, 53, 20) + dalia(660, 294, 39) + peonia(486, 254, 70, 10) + peonia(748, 366, 54, 0) + estames(706, 322, 30, 0);
  // marca da testa e pelo atrás do olho
  cara += fo(452, 432, -52, 58, 22, { mid: false, bend: .12 }) + fo(434, 432, -118, 52, 20, { mid: false, bend: -.12 }) + fo(443, 446, -88, 92, 27, { mid: false, bend: 0 });
  for (const p of [[[640, 428], [676, 440], [704, 464]], [[634, 458], [668, 470], [694, 492]], [[606, 480], [640, 488], [664, 502]]]) cara += ink(p, 5, { start: .15, end: .1, peak: .35 });

  const g = `<g transform="translate(2 8) scale(.88)" stroke-width="3.4">${atras + gola + cara + fluxo + coroa}</g>`;
  b += circle(500, 470, 410) + circle(500, 470, 386) + g;
  b += bordo(106, 128, 58, .95) + fo(872, 90, 58, 118, 62, { veins: 3, vsw: F }) + fo(826, 900, 8, 108, 54, { veins: 3, vsw: F });
  return page(inside(rr(30, 30, 940, 940, 40), b), SW);
};

/** Passagem final de tinta: enche a preto as lascas impossíveis de pintar, com as mesmas regras da app. */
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
for (const k of Object.keys(PAG)) if (!quer.length || quer.includes(k)) save('raposas-' + k, await entintar(PAG[k](), nav));
await nav.close();
