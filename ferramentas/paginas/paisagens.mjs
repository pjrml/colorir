// Tema PAISAGENS: montanha (1), farol (2), Douro (3), Lisboa (4).
// Uso: node ferramentas/paginas/paisagens.mjs [montanha|farol|douro|lisboa ...]   (sem argumentos gera todas)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TAU, f, lerp, rng, spline, poly, sample, shape, line, circle, ellipse, place, inside, page, save } from '../kit.mjs';

// ---------- Utilitários comuns ----------
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** Silhueta única a partir de várias formas sobrepostas (contorno só por fora). */
const union = (ds, sw) => ds.map((d) => `<path d="${d}" fill="#000" stroke-width="${sw * 2}"/>`).join('') + ds.map((d) => `<path d="${d}" fill="#fff" stroke="none"/>`).join('');
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
/** Linha poligonal com quebras naturais entre pontos-chave (deslocamento do ponto médio). */
function rough(pts, r, amt = .12, depth = 2) {
  let p = pts;
  for (let k = 0; k < depth; k++) {
    const o = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 26) { const t = r.range(.38, .62), h = r.range(-amt, amt) * L; o.push([lerp(a[0], b[0], t) - (b[1] - a[1]) / L * h, lerp(a[1], b[1], t) + (b[0] - a[0]) / L * h]); }
      o.push(b);
    }
    p = o;
  }
  return p;
}
/** Reamostra uma curva em n+1 pontos igualmente espaçados pelo comprimento. */
function resample(pts, n, closed = false) {
  const s = sample(pts, 24, closed), L = [0];
  for (let i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  const out = []; let j = 0;
  for (let i = 0; i <= n; i++) {
    const t = L[L.length - 1] * i / n;
    while (j < L.length - 2 && L[j + 1] < t) j++;
    const u = (t - L[j]) / Math.max(1e-6, L[j + 1] - L[j]);
    out.push([lerp(s[j][0], s[j + 1][0], u), lerp(s[j][1], s[j + 1][1], u)]);
  }
  return out;
}
/** Como place(), mas mantém a espessura do traço sw depois da escala. */
const put = (body, x, y, k, sw, rot = 0, m = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k * 100) / 100 * m} ${f(k * 100) / 100})" stroke-width="${f(sw / k)}">${body}</g>`;
const mix = (A, B, t) => A.map((a, i) => [lerp(a[0], B[i][0], t), lerp(a[1], B[i][1], t)]);

// ---------- Pinheiro: andares de ramos descaídos, desenhados de baixo para cima ----------
/** Cada andar é uma saia de ramos com pontas convexas; o.lobes = ramos no andar de baixo; o.marks = espessura das nervuras. */
function pine(x, y, H, W, n, r, o = {}) {
  const tw = W * .06, lean = o.lean ?? 0;
  let s = shape(`M${f(x - tw)} ${f(y - H * .16)}C${f(x - tw)} ${f(y - H * .04)} ${f(x - tw * 1.3)} ${f(y - 4)} ${f(x - tw * 2.1)} ${f(y + 3)}Q${f(x - tw * .8)} ${f(y - 2)} ${f(x - tw * .2)} ${f(y + 8)}Q${f(x + tw * .9)} ${f(y - 1)} ${f(x + tw * 2)} ${f(y + 5)}C${f(x + tw * 1.2)} ${f(y - 6)} ${f(x + tw)} ${f(y - H * .05)} ${f(x + tw)} ${f(y - H * .16)}Z`);
  const y0 = y - H * .085, top = y - H;
  // alturas dos andares: mais apertados em cima
  const ys = Array.from({ length: n + 1 }, (_, i) => lerp(y0, top, 1 - Math.pow(1 - i / n, 1.18)));
  for (let i = 0; i < n; i++) {
    const t = i / n, yb = ys[i], ya = i >= n - 1 ? top : lerp(ys[i + 1], ys[Math.min(n, i + 2)], .55), h = yb - ya;
    const w = W / 2 * (Math.pow(1 - t, .9) * r.range(.95, 1.05) + .07), cx = x + lean * t;
    const wl = w * r.range(.92, 1.08), wr = w * r.range(.92, 1.08), k = Math.max(3, Math.round((o.lobes ?? 6) * (1 - t * .62)));
    // pontas dos ramos ao longo de um arco descaído
    const tips = [], notch = [];
    for (let j = 0; j <= k; j++) {
      const u = j / k, e = j > 0 && j < k ? r.range(-.22, .22) / k : 0, X = lerp(cx - wl, cx + wr, u + e), sag = Math.sin(u * Math.PI);
      tips.push([X, yb - h * .12 + sag * h * .2 + (j > 0 && j < k ? r.range(-.05, .06) * h : 0)]);
      if (j < k) { const v = (j + .5) / k; notch.push([lerp(cx - wl, cx + wr, v + (0.5 - v) * .12), yb - h * .24 + Math.sin(v * Math.PI) * h * .17]); }
    }
    let d = `M${f(cx)} ${f(ya)}C${f(cx - w * .1)} ${f(ya + h * .38)} ${f(cx - w * .42)} ${f(yb - h * .42)} ${f(tips[0][0])} ${f(tips[0][1])}`;
    for (let j = 0; j < k; j++) {
      const A = tips[j], N = notch[j], B = tips[j + 1], dir = (u) => (u - cx) / w;
      d += `Q${f(lerp(A[0], N[0], .62))} ${f(A[1] + h * .035)} ${f(N[0])} ${f(N[1])}Q${f(lerp(N[0], B[0], .3))} ${f(B[1] + h * .035)} ${f(B[0])} ${f(B[1])}`;
    }
    d += `C${f(cx + w * .42)} ${f(yb - h * .42)} ${f(cx + w * .1)} ${f(ya + h * .38)} ${f(cx)} ${f(ya)}Z`;
    s += shape(d);
    if (o.marks) for (let j = 1; j < k; j++) if (i < n - 1 && (k < 5 || j % 2)) { // nervuras curtas a apontar para as pontas
      const T = tips[j], a = [lerp(cx, T[0], .5), lerp(ya, T[1], .62)], b = [lerp(cx, T[0], .8), lerp(ya, T[1], .82)];
      s += line(`M${f(a[0])} ${f(a[1])}Q${f(lerp(a[0], b[0], .5) - (T[0] - cx) * .05)} ${f(lerp(a[1], b[1], .5) + 2)} ${f(b[0])} ${f(b[1])}`, o.marks);
    }
  }
  return s;
}

/** Nuvem: lóbulos numa base quase plana, com enrolamentos interiores opcionais. */
function cloud(x, y, w, h, lobes, sw, o = {}) {
  const a = lobes[0], b = lobes[lobes.length - 1]; // os lóbulos das pontas assentam na base
  const ds = lobes.map((l) => disc(x + l[0] * w, y - Math.max(l[1], l[2] + .04) * h - (l === a || l === b ? -.04 * h : 0), l[2] * h));
  ds.push(poly([...lobes.map((l) => [x + l[0] * w, y - Math.max(l[1], l[2]) * h - h * .13]), [x + b[0] * w, y], [x + a[0] * w, y]]));
  let s = union(ds, sw);
  for (const [u, v, r, a0, a1] of o.arcs ?? []) {
    const X = x + u * w, Y = y - v * h, R = r * h;
    s += line(`M${f(X + Math.cos(a0) * R)} ${f(Y + Math.sin(a0) * R)}A${f(R)} ${f(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(X + Math.cos(a1) * R)} ${f(Y + Math.sin(a1) * R)}`, sw * .75);
  }
  return s;
}

// =====================================================================================
// 1. MONTANHA
// =====================================================================================
function montanha() {
  const r = rng(12), SW = 5.5, WL = 600; // linha de água
  let bg = '';
  bg += circle(400, 208, 98) + circle(400, 208, 62);
  bg += cloud(806, 176, 200, 84, [[-.42, 0, .32], [-.14, .5, .46], [.16, .36, .5], [.45, 0, .27]], SW);
  bg += cloud(470, 366, 250, 74, [[-.46, 0, .3], [-.2, .42, .46], [.1, .5, .52], [.44, 0, .3]], SW);

  // sil = silhueta; ridges = arestas (abertas ou até à base); snow = limite da neve
  const mts = [
    { sil: [[610, WL], [690, 498], [752, 436], [790, 372], [826, 330], [852, 366], [905, 396], [945, 462], [1010, 520], [1010, WL]],
      ridges: [[[826, 330], [838, 388], [818, 428], [846, 486], [836, 540], [862, WL]]],
      snow: [[748, 440], [768, 436], [780, 466], [798, 430], [816, 444], [834, 484], [856, 436], [874, 458], [890, 424], [922, 420]] },
    { sil: [[40, WL], [130, 540], [205, 486], [262, 398], [300, 356], [330, 392], [372, 414], [420, 486], [486, 548], [540, WL]],
      ridges: [[[300, 356], [292, 412], [316, 462], [298, 516], [320, WL]]],
      snow: [[236, 432], [256, 430], [270, 462], [288, 428], [306, 446], [322, 478], [342, 432], [360, 446], [384, 432]] },
    { sil: [[372, WL], [424, 530], [462, 470], [492, 392], [534, 340], [560, 268], [604, 186], [634, 232], [656, 296], [700, 336], [724, 408], [770, 470], [800, 536], [862, WL]],
      ridges: [[[604, 186], [596, 250], [622, 306], [600, 372], [634, 442], [618, 512], [644, WL]], [[492, 392], [506, 446], [490, 498], [516, 552], [508, WL]], [[634, 442], [676, 490], [690, 540], [724, WL]]],
      snow: [[488, 402], [506, 390], [520, 436], [544, 380], [560, 392], [576, 452], [602, 396], [622, 412], [640, 462], [662, 392], [682, 408], [696, 442], [712, 372], [730, 380]] },
  ];
  for (const m of mts) {
    m.sil = rough(m.sil, r, .07, 1);
    bg += inside(poly(m.sil), m.ridges.map((e) => line(spline(e, false, .45))).join('') + shape(spline(m.snow, false, .55) + `L${m.snow.at(-1)[0] + 60} 60L${m.snow[0][0] - 60} 60Z`) + line(spline(m.ridges[0].slice(0, 3), false, .45)));
  }

  // lago e reflexos: silhueta espelhada, com margens em dedos horizontais
  let lake = `<rect x="0" y="${WL}" width="1000" height="420" fill="#fff"/>`;
  const refl = (pts, k, step, amp) => {
    const apex = pts.reduce((a, p, i) => p[1] < pts[a][1] ? i : a, 0), at = (side, y) => { for (let i = 1; i < side.length; i++) { const a = side[i - 1], b = side[i]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); } return side.at(-1)[0]; };
    const Lf = pts.slice(0, apex + 1), Rt = pts.slice(apex), H = (WL - pts[apex][1]) * k, l = [], q = [];
    for (let j = 0, d = 6; d < H - step * .5; j++, d += step * r.range(.85, 1.15)) { const a = amp * (j % 2 ? 1 : -1) * Math.min(1, .35 + j * .16); l.push([at(Lf, WL - d / k) - a, WL + d]); q.push([at(Rt, WL - d / k) + a * .9, WL + d + 3]); }
    return `M${f(pts[0][0])} ${WL}L` + spline([...l, [pts[apex][0], WL + H], ...q.reverse()], false, 1.15).slice(1) + `L${f(pts.at(-1)[0])} ${WL}Z`;
  };
  for (const m of mts) lake += m === mts[2]
    ? inside(refl(m.sil, .56, 19, 13), shape(spline([[430, 706], [500, 712], [530, 690], [556, 722], [590, 696], [622, 700], [650, 684], [676, 716], [706, 700], [730, 720], [800, 712]], false, .9) + 'V990H430Z'))
    : shape(refl(m.sil, .56, 19, 13));
  const lens = (x, y, w, h) => shape(`M${x - w / 2} ${y}C${x - w * .3} ${y - h * .9} ${x - w * .1} ${y - h * .4} ${x + w * .05} ${y - h * .6}S${x + w * .4} ${y - h * .7} ${x + w / 2} ${y}C${x + w * .3} ${y + h * .7} ${x + w * .1} ${y + h * .45} ${x - w * .08} ${y + h * .6}S${x - w * .4} ${y + h * .6} ${x - w / 2} ${y}Z`);
  lake += lens(640, 652, 210, 21) ;
  bg += lake;

  // colinas arborizadas junto à água
  const grove = (list) => list.map(([x, h, w]) => shape(`M${x - w / 2} ${WL + 6}C${x - w * .42} ${WL - h * .3} ${x - w * .2} ${WL - h * .7} ${x} ${WL - h}C${x + w * .2} ${WL - h * .7} ${x + w * .42} ${WL - h * .3} ${x + w / 2} ${WL + 6}Z`)).join('');
  bg += grove([[400, 92, 50]]) + shape(`M0 ${WL - 48}C160 ${WL - 52} 400 ${WL - 40} 520 ${WL + 4}Q380 ${WL + 34} 0 ${WL + 52}Z`);
  bg += grove([[766, 88, 52]]) + shape(`M660 ${WL + 4}C740 ${WL - 26} 840 ${WL - 46} 1000 ${WL - 40}V${WL + 30}Q800 ${WL + 30} 660 ${WL + 4}Z`);

  // canoa a três quartos, com remo
  const c = put(
    shape('M-150 38C-90 62 60 66 150 30C110 72 60 84 0 84C-70 84 -120 70 -150 38Z') + // reflexo
    shape('M-150 -30C-146 14 -112 50 -40 54C50 58 118 40 152 -44C128 -22 60 -4 0 -4C-70 -4 -126 -14 -150 -30Z') +
    shape('M-150 -30C-110 -42 -50 -40 0 -38C60 -36 120 -44 152 -44C128 -18 62 -2 0 -2C-70 -2 -126 -14 -150 -30Z') +
    shape('M-14 -38L16 -37L20 -3L-14 -3Z') +
    line('M-138 2C-80 26 70 26 134 -8'), 618, 806, .84, SW);
  bg += c;

  // margem da frente
  bg += shape(spline([[20, 806], [130, 796], [250, 812], [340, 850], [410, 896], [510, 924], [640, 926], [760, 900], [870, 872], [1000, 850], [1000, 1020], [20, 1020]], true, .8));
  bg += line(spline([[20, 896], [130, 884], [250, 902], [340, 940], [400, 980]]));
  // pedras facetadas
  const rock = (x, y, s, m = 1) => put(shape('M-60 4C-64 -18 -46 -44 -26 -54C-6 -62 18 -56 32 -42C50 -32 62 -12 60 4C30 14 -34 14 -60 4Z') + line('M-26 -54C-22 -40 -8 -34 6 -34C2 -20 8 -4 2 10M6 -34L32 -42'), x, y, s, SW, 0, m);
  bg += rock(446, 926, .92);

  const FR = rrect(38, 38, 924, 924, 44);
  let s = inside(FR, bg, { sw: 7 });
  s += pine(866, 918, 420, 214, 5, rng(5), { marks: 4, lobes: 6 });
  s += pine(352, 880, 400, 196, 5, rng(23), { marks: 4, lobes: 6, lean: 6 });
  s += pine(180, 930, 850, 292, 7, rng(31), { marks: 4, lobes: 7, lean: -8 });
  // tufos de erva
  const tuft = (x, y, k) => put(shape('M-30 4C-30 4 20 4 20 4Z', { extra: 'stroke="none"' }) + shape('M-30 4C-34 -14 -42 -22 -50 -28C-34 -26 -24 -18 -18 -8C-20 -26 -20 -38 -14 -52C-4 -38 0 -24 0 -10C6 -24 14 -32 26 -38C22 -24 20 -10 20 4'), x, y, k, SW);
  s += tuft(276, 926, .85) + tuft(746, 934, .85);
  save('paisagem-montanha', page(s, SW));
}

// =====================================================================================
// 2. FAROL
// =====================================================================================
/** Gaivota em voo vista de lado/baixo; envergadura ~200. */
const gull = (x, y, k, sw, rot = 0, m = 1) => put(
  shape('M8 -6C30 -40 62 -62 112 -58C96 -46 84 -38 72 -26C60 -12 40 4 20 10Z') + line('M62 -44C64 -36 68 -30 72 -26') +
  shape('M-46 14C-60 16 -72 22 -80 30C-66 32 -52 30 -42 24Z') +
  shape('M-50 14C-30 -6 6 -14 34 -8C44 -16 58 -14 62 -4C66 -2 74 0 78 4C70 6 62 8 56 10C36 26 -14 34 -50 14Z') +
  `<circle cx="52" cy="-4" r="2.6" fill="#000" stroke="none"/>` +
  shape('M14 4C-4 -36 -40 -74 -104 -78C-90 -62 -84 -52 -72 -38C-58 -20 -36 2 -14 12C-2 16 12 14 14 4Z') + line('M-62 -66C-64 -54 -68 -46 -72 -38M-40 -44C-34 -26 -20 -8 0 2'), x, y, k, sw, rot, m);

function farol() {
  const r = rng(41), SW = 4, HZ = 566;
  let bg = '';
  // faixas do céu
  bg += line(spline([[0, 330], [160, 372], [330, 356], [520, 330], [660, 356], [820, 330], [1000, 288]])) + line(spline([[0, 74], [180, 60], [320, 84], [440, 170], [580, 178], [760, 120], [880, 92], [1000, 120]]));
  // sol a pôr-se com anéis
  bg += circle(238, HZ, 190) + circle(238, HZ, 134) + circle(238, HZ, 84);
  // nuvens
  bg += cloud(218, 178, 270, 100, [[-.47, 0, .22], [-.27, .42, .36], [-.02, .62, .44], [.25, .4, .36], [.46, 0, .22]], SW, { arcs: [[-.02, .56, .26, 2.6, 6.2], [-.27, .4, .2, 2.4, 5.8], [.25, .4, .2, 3.4, 6.9]] });
  bg += cloud(884, 216, 200, 84, [[-.46, 0, .26], [-.2, .5, .4], [.12, .62, .46], [.42, 0, .32]], SW, { arcs: [[.12, .56, .27, 2.7, 6.2], [-.2, .48, .22, 2.4, 5.6]] });
  bg += cloud(498, 434, 170, 58, [[-.46, 0, .28], [-.18, .5, .42], [.14, .5, .46], [.44, 0, .28]], SW, { arcs: [[.14, .5, .26, 2.7, 6.0]] });

  // mar distante
  bg += `<rect x="0" y="${HZ}" width="1000" height="460" fill="#fff"/>`;
  bg += line(spline([[0, 596], [110, 590], [210, 598], [330, 590], [460, 600], [600, 592]]));
  // barco de pesca
  bg += put(
    line('M-6 -34V-128', 5) + shape('M-6 -124C10 -122 28 -114 42 -120C38 -108 38 -104 44 -96C28 -92 12 -100 -6 -98Z') +
    line('M-6 -118L-92 -26M-6 -118L100 -44') +
    shape('M-52 -28V-76H4V-28Z') + shape('M-60 -76H12L6 -88H-52Z') + shape('M-42 -68H-28V-50H-42Z') + shape('M-18 -68H-4V-50H-18Z') +
    shape('M-104 -30C-60 -22 30 -22 72 -34C88 -40 100 -50 108 -60C108 -28 96 4 82 18C30 26 -50 26 -92 18C-100 2 -104 -14 -104 -30Z') +
    line('M-103 -14C-50 -4 40 -4 101 -30M-98 4C-50 12 40 12 92 0'), 208, 592, .92, SW);

  // ondas: fiadas com crista enrolada
  const row = (y, w, h, x0, n, seed) => {
    const q = rng(seed); let x = x0, d = `M${x0} ${y}`, low = `M${x0} ${f(y + h * .42)}`; const curls = [];
    for (let i = 0; i < n; i++) {
      const W = w * q.range(.85, 1.15), H = h * q.range(.85, 1.15), X = (u) => f(x + u * W), Y = (v) => f(y - v * H);
      d += `C${X(.28)} ${Y(-.02)} ${X(.42)} ${Y(1)} ${X(.72)} ${Y(1)}C${X(.92)} ${Y(1)} ${X(1.0)} ${Y(.72)} ${X(.93)} ${Y(.5)}C${X(.9)} ${Y(.4)} ${X(.8)} ${Y(.42)} ${X(.79)} ${Y(.55)}C${X(.76)} ${Y(.2)} ${X(.86)} ${Y(0)} ${X(1)} ${Y(0)}`;
      low += `C${X(.3)} ${f(y + h * .4)} ${X(.4)} ${f(y - H * .5)} ${X(.62)} ${f(y - H * .52)}C${X(.72)} ${f(y - H * .3)} ${X(.74)} ${f(y + h * .3)} ${X(1)} ${f(y + h * .42)}`;
      x += W;
    }
    return shape(d + `V1010H${x0}Z`) + line(low);
  };
  bg += row(668, 128, 32, -40, 6, 3);
  bg += row(728, 158, 42, -110, 5, 5);

  // ---------- Falésia: contrafortes que alargam para a base, com faceta iluminada e faceta de sombra ----------
  const pillar = (tl, tr, bl, br, yt, yb, k, cuts) => {
    const L = [[tl, yt], [lerp(tl, bl, .16) + 9, lerp(yt, yb, .3)], [lerp(tl, bl, .55) - 8, lerp(yt, yb, .52)], [lerp(tl, bl, .62) + 5, lerp(yt, yb, .74)], [bl, yb]];
    const Rr = [[br, yb], [lerp(tr, br, .7) - 5, lerp(yt, yb, .7)], [lerp(tr, br, .4) + 8, lerp(yt, yb, .45)], [lerp(tr, br, .1) - 6, lerp(yt, yb, .22)], [tr, yt]];
    const ridge = [[lerp(tl, tr, k), yt - 8], [lerp(tl, tr, k) + 12, lerp(yt, yb, .2)], [lerp(lerp(tl, bl, .4), lerp(tr, br, .4), k) - 12, lerp(yt, yb, .42)], [lerp(lerp(tl, bl, .6), lerp(tr, br, .6), k) + 6, lerp(yt, yb, .66)], [lerp(bl, br, k) - 10, yb]];
    const c = cuts.map(([i, dx, dy, dx2, dy2]) => line(poly([ridge[i], [ridge[i][0] + dx, ridge[i][1] + dy], [ridge[i][0] + dx2, ridge[i][1] + dy2]], false))).join('');
    return inside(poly(rough([...L, ...Rr], r, .05, 1)), line(poly(ridge, false)) + c);
  };
  let cliff = '';
  cliff += pillar(880, 990, 868, 1010, 550, 900, .5, [[1, -34, 40, -80, 62], [2, 36, 34, 90, 44], [3, -40, 22, -90, 60]]);
  cliff += pillar(428, 520, 372, 540, 556, 890, .55, [[1, -30, 34, -90, 46], [2, 30, 40, 80, 50], [3, -40, 20, -110, 60]]);
  cliff += pillar(640, 770, 628, 800, 584, 900, .42, [[1, 40, 30, 110, 44], [2, -30, 26, -90, 34], [3, 36, 30, 110, 36]]);
  // gruta marinha
  cliff += pillar(496, 652, 470, 690, 584, 900, .6, [[1, -52, 34, -140, 46], [2, 34, 34, 90, 40]]);
  cliff += shape('M500 910C490 800 510 726 552 712C598 700 634 760 642 910Z') + shape('M526 910C518 810 530 756 558 746C592 738 612 790 616 910Z');
  cliff += pillar(764, 900, 738, 924, 566, 910, .46, [[1, -36, 36, -90, 44], [2, 44, 30, 110, 52], [3, -40, 26, -100, 34]]);
  bg += cliff;
  // planalto com relva a cair sobre a rocha
  const lip = [[418, 566], [440, 588], [462, 574], [486, 596], [512, 588], [540, 612], [566, 598], [596, 616], [626, 602], [654, 626], [688, 610], [720, 630], [752, 608], [784, 618], [812, 594], [846, 608], [880, 584], [914, 592], [1000, 572]];
  bg += inside(spline([[418, 566], [436, 544], [480, 524], [560, 512], [700, 506], [1000, 498]], false, .9) + 'L1000 572' + spline([...lip].reverse(), false, 1).replace(/^M[^C]*/, ''),
    shape('M646 540C640 566 606 580 600 612L590 640H650L654 622C660 598 704 584 704 540Z'));

  // ---------- Casa do faroleiro ----------
  const H = [];
  H.push(shape('M880 392V350H902V392Z') + shape('M874 350H908V340H874Z')); // chaminé
  H.push(shape('M780 520V426L930 421V517Z'));
  H.push(shape('M780 520V502L930 498V517Z')); // barra
  H.push(shape('M760 434L790 368L922 364L950 428Z'));
  for (let i = 1; i < 8; i++) { const t = i / 8; H.push(line(`M${f(lerp(790, 922, t))} ${f(lerp(368, 364, t))}L${f(lerp(760, 950, t))} ${f(lerp(434, 428, t))}`)); }
  H.push(shape('M842 519V458Q856 444 870 457V518Z') + circle(863, 490, 2.4, { fill: '#000' }));
  H.push(shape('M797 486V452H825V485Z') + line('M811 452V485') + shape('M793 494V486H829V493Z'));
  H.push(shape('M887 483V449H915V482Z') + line('M901 449V482') + shape('M883 491V483H919V490Z'));
  bg += H.join('');

  // ---------- Farol ----------
  const cx = 662, yb = 536, yt = 252, wb = 72, wt = 45;
  const w = (y) => lerp(wb, wt, Math.pow((yb - y) / (yb - yt), .85)), ell = (y) => w(y) * .2;
  const T = [];
  T.push(shape(`M${cx - wb - 16} ${yb + 2}Q${cx} ${yb + 34} ${cx + wb + 16} ${yb + 2}V${yb - 20}Q${cx} ${yb - 40} ${cx - wb - 16} ${yb - 20}Z`));
  T.push(line(`M${cx - wb - 16} ${yb - 20}Q${cx} ${yb + 10} ${cx + wb + 16} ${yb - 20}`));
  const ys = [yb - 18, 466, 410, 354, 304, yt];
  let tower = `M${f(cx - w(ys[0]))} ${ys[0]}Q${cx} ${ys[0] + 26} ${f(cx + w(ys[0]))} ${ys[0]}`;
  for (let y = ys[0]; y >= yt; y -= 20) tower += `L${f(cx + w(y))} ${f(y)}`; tower += `L${cx + wt} ${yt}H${cx - wt}`;
  for (let y = yt; y <= ys[0]; y += 20) tower += `L${f(cx - w(y))} ${f(y)}`;
  let deco = '';
  for (const y of ys.slice(1, -1)) deco += line(`M${f(cx - w(y) - 2)} ${y}Q${cx} ${f(y + ell(y) * 1.9)} ${f(cx + w(y) + 2)} ${y}`);
  // friso de azulejo em losangos
  const zig = (y0, y1, n) => { let a = '', b = ''; for (let i = 0; i <= n; i++) { const u = Math.sin((i / n - .5) * Math.PI) , ye = (y) => y + ell(y) * .95 * Math.sqrt(1 - u * u); a += `${i ? 'L' : 'M'}${f(cx + u * w((y0 + y1) / 2))} ${f(ye(i % 2 ? y0 : y1))}`; b += `${i ? 'L' : 'M'}${f(cx + u * w((y0 + y1) / 2))} ${f(ye(i % 2 ? y1 : y0))}`; } return line(a) + line(b); };
  deco += zig(354, 410, 6);
  T.push(inside(tower + 'Z', deco));
  const win = (y, k = 1) => shape(`M${cx - 11 * k} ${y + 20 * k}V${y - 8 * k}Q${cx} ${y - 26 * k} ${cx + 11 * k} ${y - 8 * k}V${y + 20 * k}Z`) + shape(`M${cx - 16 * k} ${y + 28 * k}V${y + 20 * k}H${cx + 16 * k}V${y + 28 * k}Z`);
  T.push(win(331, .95), win(440, 1.05));
  T.push(shape(`M${cx - 20} ${yb - 4}V${yb - 46}Q${cx} ${yb - 74} ${cx + 20} ${yb - 46}V${yb - 4}Q${cx} ${yb} ${cx - 20} ${yb - 4}Z`) + line(`M${cx} ${yb - 60}V${yb - 2}`));
  // varanda e lanterna
  T.push(shape(`M${cx - wt} ${yt + 4}L${cx - 66} ${yt - 18}H${cx + 66}L${cx + wt} ${yt + 4}Q${cx} ${yt + 18} ${cx - wt} ${yt + 4}Z`));
  T.push(shape(`M${cx - 36} ${yt - 26}V${yt - 96}H${cx + 36}V${yt - 26}Z`));
  T.push(ellipse(cx, yt - 58, 15, 25) + line(`M${cx - 14} ${yt - 66}H${cx + 14}M${cx - 14} ${yt - 50}H${cx + 14}`) + line(`M${cx - 36} ${yt - 92}L${cx - 36} ${yt - 30}M${cx - 23} ${yt - 96}V${yt - 30}M${cx + 23} ${yt - 96}V${yt - 30}`));
  T.push(shape(`M${cx - 48} ${yt - 96}C${cx - 42} ${yt - 134} ${cx - 16} ${yt - 150} ${cx} ${yt - 152}C${cx + 16} ${yt - 150} ${cx + 42} ${yt - 134} ${cx + 48} ${yt - 96}Q${cx} ${yt - 84} ${cx - 48} ${yt - 96}Z`));
  T.push(line(`M${cx - 6} ${yt - 151}C${cx - 18} ${yt - 134} ${cx - 20} ${yt - 112} ${cx - 19} ${yt - 91}M${cx + 6} ${yt - 151}C${cx + 18} ${yt - 134} ${cx + 20} ${yt - 112} ${cx + 19} ${yt - 91}`));
  T.push(circle(cx, yt - 160, 9) + line(`M${cx} ${yt - 169}V${yt - 184}`));
  // corrimão
  T.push(shape(`M${cx - 70} ${yt - 18}V${yt - 26}H${cx + 70}V${yt - 18}Z`));
  T.push(line(`M${cx - 66} ${yt - 26}V${yt - 54}H${cx + 66}V${yt - 26}M${cx - 44} ${yt - 26}V${yt - 54}M${cx - 22} ${yt - 26}V${yt - 54}M${cx} ${yt - 26}V${yt - 54}M${cx + 22} ${yt - 26}V${yt - 54}M${cx + 44} ${yt - 26}V${yt - 54}`, 3.4));
  T.push(shape(`M${cx - 26} ${yt - 184}L${cx - 42} ${yt - 194}L${cx - 26} ${yt - 204}V${yt - 199}H${cx + 16}L${cx + 32} ${yt - 207}V${yt - 181}L${cx + 16} ${yt - 189}H${cx - 26}Z`));
  const light = T.join('');
  // caminho, tufos e flores do planalto
  const daisy = (x, y, k) => put(line('M0 40Q-2 20 0 0') + shape('M0 38C-16 36 -26 26 -30 12C-12 14 2 24 0 38Z') + Array.from({ length: 5 }, (_, i) => `<g transform="rotate(${i * 72 - 90})">${shape('M0 0C4 -13 20 -14 25 0C20 14 4 13 0 0Z')}</g>`).join('') + circle(0, 0, 8.5), x, y, k, SW * .85);
  const plant = daisy(508, 566, .8) + daisy(556, 574, .95) + daisy(752, 574, .9) + daisy(904, 556, .85);

  // vedação e caminho
  let fence = '';
  const fp = [[452, 560, 34], [496, 546, 33], [542, 538, 32]];
  for (let i = 1; i < fp.length; i++) { const [a, b, h] = fp[i - 1], [c, d, g] = fp[i]; fence += shape(`M${a} ${f(b - h * .82)}L${c} ${f(d - g * .82)}V${f(d - g * .56)}L${a} ${f(b - h * .56)}Z`); }
  for (const [x, y, h] of fp) fence += shape(`M${x - 5} ${y}V${y - h}L${x} ${y - h - 6}L${x + 5} ${y - h}V${y}Z`);

  // ---------- Rebentação e onda grande ----------
  let front = '';
  const foam = (list, extra = []) => union([...list.map(([x, y, q]) => disc(x, y, q)), ...extra], SW);
  front += foam([[402, 868, 24], [432, 846, 30], [470, 866, 28], [508, 880, 26], [552, 886, 28], [596, 882, 26], [636, 866, 32], [688, 850, 36], [720, 880, 30], [752, 876, 32], [800, 862, 36], [850, 878, 32], [900, 862, 36], [950, 872, 34], [990, 870, 30], [470, 890, 40], [600, 890, 40], [720, 896, 40], [860, 896, 40], [960, 900, 40]], ['M400 872H1010V960H400Z']);
  front += row(898, 190, 46, 330, 4, 9);
  // onda grande: faixas entre o dorso (O) e a concavidade (I)
  const O = [[-60, 960], [10, 880], [64, 790], [128, 712], [206, 668], [288, 668], [350, 706], [384, 766], [378, 824]];
  const I = [[300, 1010], [262, 968], [240, 912], [232, 856], [246, 806], [276, 778], [312, 776], [342, 794], [356, 826]];
  const A = resample(O, 40), B = resample(I, 40), N = 5;
  // água dentro da concavidade
  front += shape(spline([[226, 868], [280, 896], [340, 890], [396, 862], [470, 896], [540, 960], [560, 1020], [250, 1020]], true, .9));
  front += line(spline([[244, 916], [300, 934], [370, 928], [430, 912], [500, 950]]));
  for (let i = 0; i < N; i++) front += shape(spline(mix(A, B, i / N)) + 'L' + spline([...B].reverse()).slice(1) + (i ? 'Z' : 'L-60 1010Z'));
  // espuma: massa contínua sobre a crista, com dedos a cair para a concavidade
  const cr = sample(resample(O.slice(3), 12), 1), nrm = ([x, y, t], d, e = 0) => [x + Math.sin(t) * d + Math.cos(t) * e, y - Math.cos(t) * d + Math.sin(t) * e];
  let fm = '', prev = nrm(cr[0], -8, -16);
  fm = `M${f(prev[0])} ${f(prev[1])}`;
  const curls = [];
  cr.forEach((c, i) => { // bordo de fora: lóbulos redondos
    const q = nrm(c, i === cr.length - 1 ? -4 : 10 + Math.min(i, 6) * 1.6, 12), R = Math.hypot(q[0] - prev[0], q[1] - prev[1]) * r.range(.54, .66);
    fm += `A${f(R)} ${f(R)} 0 0 1 ${f(q[0])} ${f(q[1])}`; if (i % 2 && i > 2 && i < 12) curls.push([...nrm(c, 1, -6), 11, c[2] + 2.7]); prev = q;
  });
  const inner = [];
  for (let i = cr.length - 1; i > 0; i--) { const g = Math.min(1, i / 6), big = i % 2 ? 1 : .62; inner.push(nrm(cr[i], -14 - 8 * g, 6), nrm(cr[i], -20 - 29 * g * big, 1), nrm(cr[i], -20 - 27 * g * big, -8)); }
  front += shape(fm + 'L' + spline([prev, ...inner, nrm(cr[0], -8, -16)], false, .95).slice(1) + 'Z');
  for (const [x, y, R, a] of curls) front += line(`M${f(x + Math.cos(a) * R)} ${f(y + Math.sin(a) * R)}A${R} ${R} 0 0 1 ${f(x + Math.cos(a + 2.9) * R)} ${f(y + Math.sin(a + 2.9) * R)}`, SW * .75);
  front += union([[352, 874, 15], [376, 860, 19], [404, 866, 17], [428, 880, 14], [388, 882, 20]].map((q) => disc(...q)), SW);
  front += circle(440, 804, 9) + circle(424, 768, 8);
  // primeira fiada, à frente de tudo
  front += row(958, 210, 44, -96, 6, 21);

  const FR = rrect(38, 38, 924, 924, 44);
  let s = inside(FR, bg + fence + plant + front, { sw: 6 }) + light;
  s += gull(452, 268, .95, SW, -6) + gull(122, 292, .6, SW, 4) + gull(446, 116, .52, SW, -10, -1);
  save('paisagem-farol', page(s, SW));
}

// =====================================================================================
// 3. DOURO
// =====================================================================================
// Meia folha de videira (unidade: pecíolo em 0,0 e ponta em 0,1.06). Dentes e reentrâncias alternados.
const VL = [[.08, -.15], [.24, -.21], [.31, -.12], [.45, -.13], [.47, -.03], [.6, .02], [.5, .1], [.54, .2], [.38, .22], [.56, .27], [.64, .34], [.8, .44], [.68, .52], [.67, .63], [.53, .6], [.44, .68], [.28, .55], [.35, .7], [.42, .77], [.3, .81], [.26, .92], [.13, .91]];
/** Folha de videira: s = tamanho, a = rotação, sk = inclinação (torção da folha), sx = achatamento. */
function vineLeaf(x, y, s, a, r, sk = 0, sx = 1) {
  const T = ([u, v]) => { const X = (u * sx + sk * v * v) * s, Y = v * s, c = Math.cos(a), d = Math.sin(a); return [x + X * c - Y * d, y + X * d + Y * c]; };
  const j = () => r.range(-.018, .018), rt = VL.map(([u, v]) => [u + j(), v + j()]), lf = VL.map(([u, v]) => [-u + j(), v + j()]);
  const pts = [[0, 0], ...rt, [0, 1.07], ...lf.reverse()].map(T);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i <= pts.length; i++) { const A = pts[i - 1], B = pts[i % pts.length], cx = T([0, .42]), m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], L = Math.hypot(m[0] - cx[0], m[1] - cx[1]); d += `Q${f(m[0] + (m[0] - cx[0]) / L * s * .022)} ${f(m[1] + (m[1] - cx[1]) / L * s * .022)} ${f(B[0])} ${f(B[1])}`; }
  const V = (l) => { const q = l.map(T); return `M${f(q[0][0])} ${f(q[0][1])}Q${f(q[1][0])} ${f(q[1][1])} ${f(q[2][0])} ${f(q[2][1])}`; };
  const main = V([[0, 0], [.02, .5], [0, 1.07]]) + V([[0, 0], [.36, .16], [.8, .44]]) + V([[0, 0], [-.36, .16], [-.8, .44]]) + V([[0, 0], [.24, -.05], [.6, .02]]) + V([[0, 0], [-.24, -.05], [-.6, .02]]);
  const fine = V([[0, .5], [.12, .6], [.2, .74]]) + V([[0, .5], [-.12, .6], [-.2, .74]]) + V([[.42, .22], [.46, .34], [.52, .48]]) + V([[-.42, .22], [-.46, .34], [-.52, .48]]);
  return shape(d + 'Z') + line(main) + line(fine, 2);
}
/** Cacho de uvas pendurado em x,y: filas em cone, bagos do meio à frente. */
function grapes(x, y, R, rows, r) {
  const b = [];
  rows.forEach((n, i) => { for (let k = 0; k < n; k++) b.push([x + (k - (n - 1) / 2) * R * 1.72 + r.range(-.16, .16) * R, y + i * R * 1.5 + r.range(-.14, .14) * R, R * r.range(.93, 1.08), Math.abs(k - (n - 1) / 2) - i * .12]); });
  b.sort((p, q) => q[3] - p[3]);
  return b.map(([X, Y, q]) => circle(X, Y, q) + line(`M${f(X - q * .5)} ${f(Y - q * .1)}A${f(q * .55)} ${f(q * .55)} 0 0 1 ${f(X - q * .05)} ${f(Y - q * .52)}`, 2)).join('');
}
const tendril = (x, y, k, rot, m = 1) => put(line('M0 0C14 -20 38 -22 50 -8C60 6 48 22 35 16C24 10 30 -4 41 0C46 3 45 9 40 9'), x, y, k, 3, rot, m);
const cypress = (x, y, h, w) => shape(`M${x} ${y}C${f(x - w * .7)} ${f(y - h * .12)} ${f(x - w * .5)} ${f(y - h * .6)} ${f(x + w * .05)} ${y - h}C${f(x + w * .55)} ${f(y - h * .6)} ${f(x + w * .7)} ${f(y - h * .12)} ${x} ${y}Z`) + line(`M${f(x + w * .02)} ${f(y - h * .78)}C${f(x - w * .15)} ${f(y - h * .5)} ${f(x - w * .12)} ${f(y - h * .3)} ${f(x - w * .02)} ${f(y - h * .14)}`, 2);

/** Encosta em socalcos. sil = silhueta (crista) que recorta; crown/foot = primeira e última curva de nível.
 * As curvas de nível são quase paralelas à água e terminam na silhueta, como nas encostas reais. */
function terraces(sil, crown, foot, n, r, o = {}) {
  const M = 70, A = resample(crown, M), B = resample(foot, M), ph = r.range(0, 6), amp = o.amp ?? .1;
  const cv = (t) => A.map((a, i) => { const H = Math.hypot(B[i][0] - a[0], B[i][1] - a[1]), u = i / M, w = Math.sin(t * Math.PI) * amp * H; return [lerp(a[0], B[i][0], t) + Math.cos(u * 7 + ph) * w * .3, lerp(a[1], B[i][1], t) + (Math.sin(u * 9 + ph) + .5 * Math.sin(u * 17 + ph * 2)) * w]; });
  let s = '';
  const T = Array.from({ length: n + 1 }, (_, i) => Math.pow(i / n, o.pow ?? 1.15));
  for (let i = 0; i < n; i++) {
    const a = cv(T[i]), b = cv(T[i + 1]), th = a.map((p, k) => Math.hypot(b[k][0] - p[0], b[k][1] - p[1]));
    s += shape(poly([...a, ...[...b].reverse()]));
    if (o.skip?.includes(i)) continue;
    // fiada de videiras: copas redondas assentes a 80% do patamar
    let k = 0; const min = o.min ?? 17;
    while (k < M) {
      while (k <= M && (th[k] < min || o.clear?.(lerp(a[k][0], b[k][0], .5), lerp(a[k][1], b[k][1], .5)))) k++;
      let e = k; while (e < M && th[e + 1] >= min && !o.clear?.(lerp(a[e + 1][0], b[e + 1][0], .5), lerp(a[e + 1][1], b[e + 1][1], .5))) e++;
      if (e - k < 3) { k = e + 1; continue; }
      const base = (u) => { const q = Math.min(M - 1e-6, Math.max(0, u)), i0 = Math.floor(q), w = q - i0; const P = (t) => [lerp(lerp(a[i0][0], b[i0][0], t), lerp(a[i0 + 1][0], b[i0 + 1][0], t), w), lerp(lerp(a[i0][1], b[i0][1], t), lerp(a[i0 + 1][1], b[i0 + 1][1], t), w)]; return [P(.8), P(.36), lerp(th[i0], th[i0 + 1], w)]; };
      const run = []; let u = k + .15;
      while (u < e - .1) { const [p, , h] = base(u), [p2] = base(u + .5), sp = Math.hypot(p2[0] - p[0], p2[1] - p[1]) * 2 || 1; run.push(u); u += Math.max(.35, Math.min(26, Math.max(15, h * .72)) * r.range(.85, 1.15) / sp); }
      run.push(Math.min(u, e));
      // segmentos de 3 a 6 videiras com intervalo, para dar regiões pintáveis e ritmo
      for (let g = 0; g < run.length - 1;) {
        let m = Math.min(run.length - 1, g + r.int(4, 7)), d = ''; if (run.length - 1 - m < 3) m = run.length - 1;
        for (let q = g; q <= m; q++) { const [p, t] = base(run[q]); if (q === g) d = `M${f(p[0])} ${f(p[1])}`; else { const [p0] = base(run[q - 1]), [, tt, h] = base((run[q] + run[q - 1]) / 2), mid = [lerp(p0[0], p[0], .5), lerp(p0[1], p[1], .5)], vx = tt[0] - mid[0], vy = tt[1] - mid[1], nt = [p[0] + vx * .3, p[1] + vy * .3], pr = q === g + 1 ? p0 : [p0[0] + vx * .3, p0[1] + vy * .3], end = q === m ? p : nt; d += `C${f(pr[0] + vx * 1.15)} ${f(pr[1] + vy * 1.15)} ${f(end[0] + vx * 1.15)} ${f(end[1] + vy * 1.15)} ${f(end[0])} ${f(end[1])}`; } }
        const bk = []; for (let q = m; q >= g; q--) bk.push(base(run[q])[0]);
        s += shape(d + 'L' + spline(bk).slice(1) + 'Z');
        g = m + (r() < .5 ? 0 : 1);
      }
      k = e + 1;
    }
  }
  return inside(spline(sil) + `L${f(foot.at(-1)[0])} ${f(foot.at(-1)[1])}` + spline([...foot].reverse()).replace(/^M[^C]*/, '') + 'Z', s, { sw: 4 });
}

function rabelo(x, y, k, sw) {
  const barrel = (x, y, q = 1) => { const w = 31 * q, h = 19 * q; return shape(`M${x - w} ${f(y - h * .8)}Q${x} ${f(y - h * 1.25)} ${x + w} ${f(y - h * .8)}L${x + w} ${f(y + h * .8)}Q${x} ${f(y + h * 1.25)} ${x - w} ${f(y + h * .8)}Z`) + ellipse(x + w, y, h * .42, h * .8) + line(`M${f(x - w * .62)} ${f(y - h * .93)}Q${f(x - w * .42)} ${y} ${f(x - w * .62)} ${f(y + h * .93)}M${f(x + w * .28)} ${f(y - h)}Q${f(x + w * .5)} ${y} ${f(x + w * .28)} ${f(y + h)}`); };
  let s = '';
  // interior e amurada do lado de lá
  s += shape('M-214 -82C-190 -44 -130 -30 -50 -24C40 -20 120 -26 170 -44C196 -54 214 -72 226 -96C214 -40 180 0 60 6C-60 10 -190 -10 -214 -82Z');
  // mastro e cabos
  s += line('M8 -372L-196 -56M8 -372L214 -76');
  s += shape('M2 -50V-372Q8 -380 14 -372V-50Z');
  s += circle(8, -382, 6);
  // pipas
  for (const [a, b] of [[-46, -34], [22, -30], [90, -32], [146, -42]]) s += barrel(a, b);
  for (const [a, b] of [[-12, -64], [56, -62], [118, -68]]) s += barrel(a, b);
  // apégadas (plataforma do arrais)
  s += shape('M-186 -40L-176 -122H-166L-174 -34Z') + shape('M-92 -22L-104 -122H-94L-80 -20Z') + shape('M-180 -76L-98 -72V-62L-181 -66Z') + shape('M-196 -132L-78 -128V-116L-198 -120Z');
  // vela quadrada, enfunada
  const sl = 'M-112 -340C-60 -348 74 -348 126 -338C150 -280 160 -200 138 -122C112 -136 78 -142 50 -132C16 -120 -30 -120 -58 -132C-76 -140 -92 -138 -104 -124C-84 -200 -88 -280 -112 -340Z';
  let v = '';
  for (const t of [.25, .5, .75]) { const a = lerp(-112, 126, t), b = lerp(-104, 138, t); v += line(`M${f(a)} -350C${f(a + 24)} -280 ${f(b + 20)} -200 ${f(b)} -108`); }
  v += line('M-112 -306C-40 -314 70 -314 140 -304');
  for (let i = 0; i < 9; i++) v += line(`M${-88 + i * 26} ${-309 - Math.sin(i / 8 * 3) * 3}v13`);
  s += inside(sl, v);
  // emblema da vela: cacho de uvas
  s += [[-14, -246], [6, -249], [26, -248], [46, -245], [-4, -229], [16, -231], [36, -228], [6, -212], [27, -212], [16, -195]].map(([a, b]) => circle(a, b, 11)).join('');
  s += shape('M16 -258C-2 -252 -18 -260 -24 -274C-10 -276 -6 -282 0 -290C8 -284 14 -282 16 -274C20 -282 26 -286 36 -290C38 -280 46 -276 56 -274C50 -260 34 -252 16 -258Z') + line('M16 -258V-272');
  s += shape('M-122 -346C-60 -360 80 -360 138 -344L137 -336C80 -350 -60 -350 -121 -337Z');
  s += line('M-104 -124L-86 -34M138 -122L186 -50');
  // arrais: chapéu, camisa, colete, calças
  s += shape('M-152 -132L-150 -170H-124L-122 -132H-134L-137 -154L-141 -132Z');
  s += shape('M-154 -168C-158 -190 -154 -206 -146 -210H-128C-120 -206 -118 -190 -122 -168Z') + line('M-137 -209V-168');
  s += shape('M-128 -204C-116 -196 -110 -180 -112 -164L-122 -160C-122 -176 -126 -186 -132 -192Z') + shape('M-146 -204C-156 -194 -154 -176 -138 -166L-124 -164L-122 -172L-136 -178C-140 -184 -138 -192 -136 -196Z');
  s += circle(-137, -219, 10) + shape('M-156 -224C-146 -230 -128 -230 -118 -224C-126 -219 -148 -219 -156 -224Z') + shape('M-148 -227C-148 -240 -126 -240 -126 -227Z');
  // espadela (remo de governo): das mãos do arrais até à água
  s += shape('M-104 -186L-97 -179L-298 20L-305 13Z') + shape('M-296 2C-316 12 -350 44 -362 66C-338 62 -306 38 -288 14Z') + circle(-117, -166, 6);
  // casco: tábuas trincadas
  const top = [[-218, -92], [-196, -40], [-130, -12], [-40, 0], [60, 0], [150, -14], [206, -48], [232, -106]], bot = [[-218, -92], [-206, -8], [-150, 32], [-50, 46], [60, 46], [150, 34], [212, -4], [232, -106]];
  const A = resample(top, 30), B = resample(bot, 30);
  for (let i = 3; i >= 1; i--) s += shape(spline(A) + 'L' + spline(mix(A, B, i / 3).reverse()).slice(1) + 'Z');
  s += shape('M-224 -100C-216 -104 -208 -100 -206 -92L-200 -62C-208 -62 -214 -68 -218 -78Z') + shape('M238 -118C230 -120 224 -114 222 -106L214 -72C222 -74 230 -82 233 -92Z');
  return put(s, x, y, k, sw);
}

function douro() {
  const r = rng(77), SW = 3;
  let bg = '';
  // céu: sol com raios largos
  const sx = 505, sy = 196;
  for (let i = 0; i < 13; i++) { const a = Math.PI + (i + .5) / 13 * Math.PI; bg += line(`M${f(sx + Math.cos(a) * 64)} ${f(sy + Math.sin(a) * 64)}L${f(sx + Math.cos(a) * 700)} ${f(sy + Math.sin(a) * 700)}`); }
  bg += circle(sx, sy, 64) + circle(sx, sy, 46);
  // serras ao longe
  const ridge = (pts) => shape(spline(pts) + 'L1000 700L0 700Z');
  bg += ridge([[0, 214], [120, 176], [250, 208], [380, 186], [470, 218], [580, 190], [700, 214], [840, 164], [1000, 196]]);
  bg += ridge([[0, 250], [140, 226], [280, 246], [410, 224], [520, 262], [660, 236], [800, 222], [1000, 240]]);
  bg += ridge([[0, 262], [160, 272], [330, 262], [470, 296], [600, 280], [740, 262], [1000, 280]]);
  // água
  bg += `<rect x="0" y="402" width="1000" height="610" fill="#fff"/>`;
  // encostas de trás
  bg += terraces([[60, 296], [180, 268], [300, 276], [400, 318], [476, 372], [540, 408]], [[60, 270], [300, 276], [560, 300]], [[60, 424], [200, 428], [330, 426], [440, 416], [540, 408]], 5, r, { min: 99, amp: .06 });
  bg += terraces([[1000, 214], [850, 226], [730, 262], [630, 318], [550, 382], [470, 452]], [[1000, 216], [750, 236], [450, 262]], [[1000, 520], [840, 512], [700, 500], [580, 476], [470, 452]], 7, r, { min: 21, amp: .035, pow: 1 });
  // rio ao longe: ondulação
  const rip = (x, y, w) => line(`M${x - w / 2} ${y}q${w * .25} ${-w * .06} ${w * .5} 0t${w * .5} 0`, 2.2);
  bg += rip(400, 446, 56) + rip(470, 480, 70) + rip(500, 530, 80) + rip(560, 566, 60);
  // encosta da direita, com a quinta
  const Q = (x, y) => x > 735 && x < 935 && y > 330 && y < 474;
  bg += terraces([[1000, 262], [900, 284], [810, 330], [728, 398], [650, 450], [596, 500], [540, 530]], [[1000, 262], [800, 286], [500, 330]], [[1000, 706], [880, 672], [770, 628], [670, 582], [600, 548], [540, 530]], 9, r, { amp: .035, min: 19, clear: Q });
  // encosta da esquerda
  bg += terraces([[0, 300], [90, 306], [180, 342], [262, 414], [330, 486], [420, 548], [520, 624]], [[0, 292], [250, 330], [560, 400]], [[0, 748], [110, 734], [230, 712], [340, 684], [430, 654], [520, 624]], 8, r, { amp: .035, min: 19 });

  // ---------- Quinta ----------
  let q = '';
  q += cypress(752, 432, 104, 25) + cypress(778, 436, 84, 22) + cypress(934, 436, 98, 25);
  q += shape('M786 440V382L850 376V444Z') + shape('M850 444V376L918 384V438Z');
  q += shape('M776 384L800 346L862 340L854 378Z') + shape('M862 340L896 350L930 386L854 378Z');
  for (const t of [.2, .4, .6, .8]) q += line(`M${f(lerp(800, 862, t))} ${f(lerp(346, 340, t))}L${f(lerp(776, 854, t))} ${f(lerp(384, 378, t))}`);
  for (const t of [.25, .5, .75]) q += line(`M${f(lerp(862, 896, t))} ${f(lerp(340, 350, t))}L${f(lerp(854, 930, t))} ${f(lerp(378, 386, t))}`);
  q += shape('M812 354V328H826V350Z') + shape('M808 328H830V320H808Z');
  for (const X of [796, 818, 836]) q += shape(`M${X - 5} ${412 - (X - 796) * .04}V396H${X + 6}V411Z`);
  q += shape('M808 442V424Q816 416 824 424V443Z');
  for (const X of [864, 884, 904]) q += shape(`M${X - 5} 413V398H${X + 6}V413Z`);
  q += shape('M874 442V424H894V441Z');
  // muro do terreiro
  q += shape('M728 446L852 454L946 444V466L852 478L728 468Z') + line('M728 456L852 465L946 455') + line('M760 448V459M792 451V462M824 453V464M880 451V462M914 448V459M776 459V471M808 462V474M840 465V477M866 464V476M898 460V471M930 457V467');
  bg += q;
  // oliveiras soltas
  const olive = (x, y, k) => put(shape('M-5 0C-3 -12 -8 -18 -4 -26H6C8 -16 3 -10 7 0Z') + union([disc(-16, -34, 13), disc(0, -44, 16), disc(17, -34, 13), disc(0, -30, 12)], SW / k) + line('M-10 -40q6 -8 14 -4M6 -32q7 -6 12 0', 2), x, y, k, SW);
  bg += olive(690, 556, .9) + olive(716, 570, .75) + olive(96, 318, .8) + olive(248, 404, .85);

  // rio da frente
  const lens = (x, y, w, h) => shape(`M${x - w / 2} ${y}C${x - w * .3} ${y - h * .9} ${x - w * .1} ${y - h * .4} ${x + w * .05} ${y - h * .6}S${x + w * .4} ${y - h * .7} ${x + w / 2} ${y}C${x + w * .3} ${y + h * .7} ${x + w * .1} ${y + h * .45} ${x - w * .08} ${y + h * .6}S${x - w * .4} ${y + h * .6} ${x - w / 2} ${y}Z`);
  bg += rip(330, 726, 80) + rip(640, 620, 90) + rip(860, 740, 90) + rip(230, 790, 80) + rip(770, 850, 70);
  bg += lens(720, 690, 150, 15) + lens(250, 756, 150, 14) + lens(836, 786, 170, 16) + lens(270, 880, 180, 17) + lens(640, 902, 190, 15);
  // reflexo do barco e barco
  bg += place(shape('M286 806C340 846 420 852 520 852C620 852 700 838 734 800C740 836 700 858 650 862C660 872 610 882 560 878C520 890 430 888 400 872C350 874 300 850 286 806Z'), 4, -14);
  bg += rabelo(510, 794, .93, SW);

  // ---------- Primeiro plano: videira, uvas, cesto ----------
  let fg = '';
  // muro de xisto em baixo
  const wt = [[0, 926], [140, 912], [300, 922], [460, 934], [620, 926], [780, 906], [1000, 896]];
  fg += shape(spline(wt) + 'L1000 1010L0 1010Z');
  const W = resample(wt, 80);
  for (let row = 0, y = 0; row < 3; row++) { const h = [26, 28, 40][row]; if (row) fg += line(spline(W.map(([x, v]) => [x, v + y]).filter((_, i) => i % 5 === 0))); for (let x = r.range(20, 70); x < 990; x += r.range(52, 104)) { const v = W[Math.round(x / 12.5)][1] + y; fg += line(`M${f(x)} ${f(v)}l${f(r.range(-5, 5))} ${h}`); } y += h; }
  // cepa: tronco à esquerda e braço em cima
  const arm = (pts, w0, w1) => { const s = sample(pts, 10), n = s.length, a = [], b = []; s.forEach(([x, y, t], i) => { const h = lerp(w0, w1, i / n) / 2 * (1 + .14 * Math.sin(i * 1.1)); a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]); }); return shape(poly([...a, ...b])); };
  const stem = [[70, 1000], [62, 880], [86, 760], [58, 620], [70, 470], [52, 330], [74, 200], [120, 110], [230, 76], [360, 88], [480, 66], [620, 84], [760, 62], [880, 84], [960, 130]];
  fg += arm(stem, 34, 10);
  fg += tendril(420, 84, 1, 60) + tendril(596, 82, .9, 40) + tendril(80, 560, .9, 20);
  const G = [[176, 168, 15.5, [3, 4, 5, 4, 3, 2, 1]], [846, 150, 15.5, [3, 4, 4, 3, 2, 1]], [330, 128, 14, [3, 4, 3, 2, 1]], [122, 640, 15, [3, 4, 4, 3, 2, 1]]];
  for (const [x, y, R, rows] of G) fg += shape(`M${x - 3} ${y - 44}H${x + 4}V${y}H${x - 3}Z`) + grapes(x, y, R, rows, r);
  const L = [[132, 82, 104, .5, .1], [236, 60, 96, -.35, -.1], [58, 226, 98, -.6, .1], [396, 72, 84, .3, .1], [300, 66, 78, -.9, 0], [760, 52, 98, .5, .1], [668, 70, 84, -.2, -.1], [904, 96, 100, .15, .1], [540, 58, 72, .25, .1], [66, 420, 92, -.75, .1], [52, 560, 96, -.35, 0], [84, 790, 100, -.9, .1], [64, 884, 90, -2.3, .1]];
  for (const [x, y, s0, a, sk] of L) fg += vineLeaf(x, y, s0, a, r, sk, r.range(.9, 1.05));
  // cesto da vindima
  let c = '';
  c += grapes(0, -98, 15, [5, 7, 8], r).replace(/^/, '');
  const cd = 'M-86 -62C-78 -20 -66 26 -54 48Q0 66 54 48C66 26 78 -20 86 -62Q0 -34 -86 -62Z';
  let wv = '';
  for (let j = 0; j < 4; j++) { const y0 = -36 + j * 24; wv += line(`M-90 ${y0 - 8}Q0 ${y0 + 18} 90 ${y0 - 8}`); }
  for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) { const u = -72 + (k + (j % 2 ? .5 : 0)) * 36, y0 = -60 + j * 24 + 16 * (1 - (u / 86) ** 2); wv += line(`M${f(u * (1 - j * .06))} ${f(y0)}V${f(y0 + 24)}`); }
  c += inside(cd, wv) + shape('M-92 -70Q0 -40 92 -70L90 -54Q0 -24 -90 -54Z');
  fg += put(c, 838, 902, 1, SW) + vineLeaf(780, 812, 84, 1.1, r, .1) + vineLeaf(884, 806, 76, -.8, r, 0);

  const FR = rrect(36, 36, 928, 928, 20);
  save('paisagem-douro', page(inside(FR, bg + fg, { sw: 5 }), SW));
}

// =====================================================================================
// 4. LISBOA  (perspetiva real: tudo é modelado em metros e projetado por uma só câmara)
// =====================================================================================
const CAM = { x: 520, y: 400, F: 900, eye: 4.2 };                       // ponto de fuga, horizonte, focal, altura do olho
const P3 = (X, Y, Z) => [CAM.x + CAM.F * X / Z, CAM.y - CAM.F * (Y - CAM.eye) / Z];
const SLOPE = .14, G = (z) => -SLOPE * (z - 7);                          // a rua desce para longe: o elétrico vem a subir
const area = (q) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
const pp = (q, o) => shape(poly(q), o), ln = (q, sw) => line(poly(q, false), sw);

/** Plano de fachada: chão de p0 a p1 (esq. -> dir. vista da rua), base Y=y0. W(u, v, saliência) devolve o ponto no ecrã. */
function wall(p0, p1, y0) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dx = (p1[0] - p0[0]) / L, dz = (p1[1] - p0[1]) / L; // normal para a rua: (dz, -dx)
  const W = (u, v, o = 0) => P3(p0[0] + dx * u + dz * o, y0 + v, p0[1] + dz * u - dx * o);
  W.L = L; W.q = (a, b, c, d, o = 0) => [W(a, b, o), W(c, b, o), W(c, d, o), W(a, d, o)];
  W.arc = (cu, cv, ru, rv, a0, a1, o = 0, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return W(cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, o); });
  return W;
}
/** Janela de guilhotina com cantaria. o: arch, bal (varanda de ferro), sill, shut (portadas) */
function windowAt(W, u, v, w, h, o = {}) {
  const e = .13, top = v + h; let s = '';
  const frame = (x, up) => o.arch ? [W(u - w / 2 - x, v - (up ? 0 : x)), W(u + w / 2 + x, v - (up ? 0 : x)), ...W.arc(u, top - .12, w / 2 + x, .32 + x, 0, Math.PI)] : W.q(u - w / 2 - x, v - (up ? 0 : x), u + w / 2 + x, top + x);
  if (o.shut) for (const m of [-1, 1]) { const a = u + m * (w / 2 + e), b = a + m * w * .46; s += pp(W.q(Math.min(a, b), v, Math.max(a, b), top)); s += ln([W(Math.min(a, b), v + h * .5), W(Math.max(a, b), v + h * .5)]); }
  s += pp(frame(e, o.bal)) + pp(frame(0, 0));
  s += ln([W(u, v), W(u, top + (o.arch ? .18 : 0))]) + ln([W(u - w / 2, v + h * .55), W(u + w / 2, v + h * .55)]);
  if (o.curt) s += line(`M${W(u - w / 2, top - .02).map(f)}Q${W(u - w * .1, v + h * .72).map(f)} ${W(u - w / 2, v + h * .55).map(f)}M${W(u + w / 2, top - .02).map(f)}Q${W(u + w * .1, v + h * .72).map(f)} ${W(u + w / 2, v + h * .55).map(f)}`);
  if (o.sill) s += pp(W.q(u - w / 2 - .22, v - .2, u + w / 2 + .22, v - .04, .12));
  return s;
}
/** Varanda com laje e gradeamento, saliente da parede. */
function balcony(W, u, v, w, o = {}) {
  const d = o.d ?? .55, h = o.h ?? .85, n = o.n ?? 6, a = u - w / 2, b = u + w / 2; let s = '';
  s += pp([W(a, v, 0), W(b, v, 0), W(b, v, d), W(a, v, d)]);
  const side = (x) => { let t = ln([W(x, v + h, 0), W(x, v + h, d)]); return t + ln([W(x, v + h * .5, 0), W(x, v + h * .5, d)], 1.8); };
  s += side(a) + side(b);
  s += pp(W.q(a, v - .16, b, v, d)) + pp([W(b, v - .16, 0), W(b, v - .16, d), W(b, v, d), W(b, v, 0)]);
  for (let i = 0; i <= n; i++) s += ln([W(lerp(a, b, i / n), v, d), W(lerp(a, b, i / n), v + h, d)]);
  s += pp(W.q(a - .04, v + h, b + .04, v + h + .09, d));
  return s;
}
/** Azulejos: padrões repetidos em metros, projetados na parede. */
function tiles(W, u0, v0, u1, v1, c, kind) {
  let s = ''; const nu = Math.round((u1 - u0) / c), nv = Math.round((v1 - v0) / c), cu = (u1 - u0) / nu, cv = (v1 - v0) / nv;
  const U = (i) => u0 + i * cu, V = (j) => v0 + j * cv;
  if (kind === 'losango') {
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) s += ln([W(U(i), V(j)), W(U(i + 1), V(j + 1))]) + ln([W(U(i), V(j + 1)), W(U(i + 1), V(j))]);
  } else if (kind === 'flor') {
    for (let j = 0; j <= nv; j++) s += ln([W(u0, V(j)), W(u1, V(j))]);
    for (let i = 0; i <= nu; i++) s += ln([W(U(i), v0), W(U(i), v1)]);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { // losango sobre cada cruzamento
      const x = U(i), y = V(j), a = cu * .3, b = cv * .3;
      s += pp([[x, y - b], [x + a, y], [x, y + b], [x - a, y]].map(([p, q]) => W(p, q)));
    }
  } else if (kind === 'circulo') {
    for (let j = 0; j <= nv; j++) s += ln([W(u0, V(j)), W(u1, V(j))]);
    for (let i = 0; i <= nu; i++) s += ln([W(U(i), v0), W(U(i), v1)]);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if ((i + j) % 2 === 0) s += pp(W.arc(U(i + .5), V(j + .5), cu * .33, cv * .33, 0, TAU, 0, 32));
  } else if (kind === 'junta') {
    for (let j = 0; j <= nv; j++) { s += ln([W(u0, V(j)), W(u1, V(j))]); if (j < nv) for (let i = 0; i <= nu; i++) { const x = U(i + (j % 2 ? .5 : 0)); if (x > u0 && x < u1) s += ln([W(x, V(j)), W(x, V(j + 1))]); } }
  }
  return s;
}
/** Telhado sobre uma fachada: água da frente com canais de telha e beirado. */
function roofOver(W, H, o = {}) {
  const L = W.L, d = o.d ?? 2.4, up = o.up ?? 1.3, n = o.n ?? Math.round(L / .34), a = -.12, b = L + .12; let s = '';
  s += pp([W(a, H, .35), W(b, H, .35), W(b, H + up, -d), W(a, H + up, -d)]);
  for (let i = 1; i < n; i++) { const u = lerp(a, b, i / n); s += ln([W(u, H, .35), W(u, H + up, -d)]); }
  let e = `M${W(a, H + .06, .36).map(f)}`; const m = n;
  for (let i = 0; i < m; i++) { const c = lerp(a, b, (i + .5) / m), q = W(lerp(a, b, (i + 1) / m), H + .06, .36); e += `Q${W(c, H - .3, .36).map(f)} ${q.map(f)}`; }
  s += shape(e + 'Z');
  s += pp([W(a, H + up - .04, -d), W(b, H + up - .04, -d), W(b, H + up + .16, -d), W(a, H + up + .16, -d)]);
  return s;
}
/** Peça de roupa pendurada pelos pontos a, b (ecrã); h em px. */
function cloth(kind, a, b, h) {
  const T = (u, v) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + v * h], q = (l) => l.map(([u, v]) => T(u, v)); let s = '';
  if (kind === 'camisa') { s = shape(poly(q([[.28, 0], [.4, .1], [.6, .1], [.72, 0], [1.02, .28], [.86, .44], [.76, .34], [.78, .98], [.24, 1], [.24, .34], [.12, .45], [-.02, .28]]))) + ln(q([[.5, .1], [.5, .98]])); }
  else if (kind === 'calcas') s = shape(poly(q([[.16, 0], [.84, 0], [.92, 1], [.62, 1], [.5, .38], [.38, 1], [.08, 1]]))) + ln(q([[.14, .1], [.86, .1]]));
  else if (kind === 'lencol') s = shape(spline(q([[0, 0], [.5, .06], [1, 0], [1.03, .5], [.98, .98], [.72, .9], [.5, 1], [.26, .91], [.02, 1], [-.02, .5]]), true, .6)) + ln(q([[.32, .06], [.3, .9]])) + ln(q([[.68, .06], [.7, .88]]));
  else if (kind === 'meia') s = shape(spline(q([[.3, 0], [.72, 0], [.7, .55], [1.05, .8], [.95, 1], [.5, .95], [.3, .7]]), true, .6)) + ln(q([[.3, .16], [.72, .16]]));
  else if (kind === 'vestido') s = shape(poly(q([[.3, 0], [.38, .12], [.62, .12], [.7, 0], [.7, .4], [1, 1], [0, 1], [.3, .4]]))) + ln(q([[.3, .4], [.7, .4]])) + ln(q([[.05, .84], [.95, .84]]));
  return s + [0.3, .7].map((u) => { const p = T(u, 0); return shape(`M${f(p[0] - 1.2)} ${f(p[1] - 4)}h2.4v6h-2.4Z`, { fill: '#000', extra: 'stroke="none"' }); }).join('');
}
/** Casa isolada na encosta: caixa com telhado de duas ou quatro águas, orientada por yaw. bx,by = pé no ecrã. */
function house(bx, by, z, w, d, h, yaw, r, o = {}) {
  const Y0 = CAM.eye - (by - CAM.y) * z / CAM.F, X0 = (bx - CAM.x) * z / CAM.F, c = Math.cos(yaw), k = Math.sin(yaw), px = CAM.F / z;
  const T = (a, b, v) => P3(X0 + a * c + b * k, Y0 + v, z - a * k + b * c), A = w / 2, ov = .35, rh = o.rh ?? Math.min(w, d) * .32, hip = o.hip ? Math.min(w * .3, d * .5) : 0, B = -8;
  const vis = (q) => area(q) < 0; let s = '';
  const face = (a0, b0, a1, b1, gable) => {
    const q = [T(a0, b0, B), T(a1, b1, B), T(a1, b1, h), ...(gable ? [T((a0 + a1) / 2, (b0 + b1) / 2, h + rh)] : []), T(a0, b0, h)]; if (!vis(q)) return '';
    const L = Math.hypot(a1 - a0, b1 - b0), pt = (u, v) => T(lerp(a0, a1, u), lerp(b0, b1, u), v), wpx = Math.hypot(pt(1, 0)[0] - pt(0, 0)[0], pt(1, 0)[1] - pt(0, 0)[1]);
    let t = pp(q); const n = Math.min(4, Math.floor(wpx / 21)), fl = Math.max(1, Math.round(h / 2.9)), hw = 5 / wpx, hh = Math.max(.62, 5.5 / px);
    for (let j = 0; j < fl; j++) for (let i = 0; i < n; i++) { const u = (i + .5) / n, v = h - 1.55 - j * 2.75; if (v < .8) continue; const door = o.door && j === fl - 1 && i === (n >> 1) && a0 !== a1 && b0 === b1; t += pp(door ? [pt(u - hw, 0), pt(u + hw, 0), pt(u + hw, v + hh), pt(u - hw, v + hh)] : [pt(u - hw, v - hh), pt(u + hw, v - hh), pt(u + hw, v + hh), pt(u - hw, v + hh)]); }
    return t;
  };
  s += face(-A, d, -A, 0, !o.hip) + face(A, 0, A, d, !o.hip) + face(-A, 0, A, 0, false);
  const E = h - .1, R = h + rh, o2 = o.hip ? ov : .2;
  const slope = (q, n) => { if (!vis(q)) return ''; let t = pp(q); const eave = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), len = q[3] ? Math.hypot((q[2][0] + q[3][0] - q[0][0] - q[1][0]) / 2, (q[2][1] + q[3][1] - q[0][1] - q[1][1]) / 2) : Math.hypot(q[2][0] - (q[0][0] + q[1][0]) / 2, q[2][1] - (q[0][1] + q[1][1]) / 2), m = n ?? Math.min(Math.round(eave / 12), Math.floor(Math.abs(area(q)) / 2 / len / 8.5)); for (let i = 1; i < m; i++) { const u = i / m, x = (a, b) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], P = x(q[0], q[1]), Q = q[3] ? x(q[3], q[2]) : q[2]; t += ln([P, q[3] ? Q : [lerp(P[0], Q[0], .62), lerp(P[1], Q[1], .62)]]); } return t; };
  s += slope([T(A + o2, d + ov, E), T(-A - o2, d + ov, E), T(-A - o2 + (hip ? hip + o2 : 0), d / 2, R), T(A + o2 - (hip ? hip + o2 : 0), d / 2, R)]);
  if (o.hip) s += slope([T(-A - ov, d + ov, E), T(-A - ov, -ov, E), T(-A + hip, d / 2, R)]) + slope([T(A + ov, -ov, E), T(A + ov, d + ov, E), T(A - hip, d / 2, R)]);
  s += slope([T(-A - o2, -ov, E), T(A + o2, -ov, E), T(A + o2 - (hip ? hip + o2 : 0), d / 2, R), T(-A - o2 + (hip ? hip + o2 : 0), d / 2, R)]);
  if (o.chim) { const p = T(A * o.chim, d * .35, R - rh * .4), W2 = Math.max(4.5, .4 * px); s += shape(`M${f(p[0] - W2)} ${f(p[1])}v${f(-W2 * 3)}h${f(W2 * 2)}v${f(W2 * 3)}Z`) + shape(`M${f(p[0] - W2 * 1.5)} ${f(p[1] - W2 * 3)}h${f(W2 * 3)}v${f(-W2)}h${f(-W2 * 3)}Z`); }
  return s;
}
const cat = (x, y, k, sw, m = 1) => put( // gato sentado, de costas para a parede, a olhar para nós
  shape('M24 0C46 2 56 -14 50 -30C46 -38 38 -32 42 -26C46 -14 36 -10 22 -12Z') +
  shape('M-24 0C-32 -26 -22 -50 -12 -60H12C24 -48 32 -24 26 0Z') + line('M-8 -2V-26M8 -2V-26M-20 -2C-18 -12 -14 -18 -8 -20') +
  shape('M-21 -72L-20 -98L-8 -88C-3 -90 3 -90 8 -88L20 -98L21 -72C22 -58 10 -50 0 -50C-10 -50 -22 -58 -21 -72Z') +
  ['M-9 -73a2.6 3.4 0 1 0 .1 0Z', 'M9 -73a2.6 3.4 0 1 0 .1 0Z', 'M-3 -65H3L0 -61Z'].map((d) => shape(d, { fill: '#000', extra: 'stroke="none"' })).join('') + line('M0 -61Q-3 -57 -7 -59M0 -61Q3 -57 7 -59', 1.6), x, y, k, sw, 0, m);
const pot = (x, y, k, sw, r, kind = 0) => { // vaso com sardinheiras (0) ou manjerico (1)
  let s = '';
  if (kind === 0 && k < 1) { s += union([disc(-16, -46, 15), disc(16, -46, 15), disc(0, -54, 17), disc(0, -40, 14)], sw / k); for (const [a, b] of [[-17, -56], [16, -58], [0, -70]]) s += circle(a, b, 10) + circle(a, b, 2, { fill: '#000' }); }
  else if (kind === 1) s += union([disc(0, -50, 22), disc(-15, -42, 13), disc(15, -42, 13), disc(-8, -62, 13), disc(10, -62, 13)], sw / k) + line('M-10 -52q5 -7 11 -2M4 -40q6 -6 11 0M-4 -66q6 -5 10 0', 1.8);
  else {
    for (const [a, b, q] of [[-24, -40, -150], [24, -42, -30], [-10, -48, -110], [12, -50, -66], [0, -40, -90]]) s += `<g transform="translate(${a} ${b}) rotate(${q})">${shape('M-12 0C-10 -14 10 -16 16 0C10 16 -10 14 -12 0Z') + line('M-10 0H8')}</g>`;
    for (const [a, b] of [[-20, -66], [20, -68], [0, -82]]) { for (let i = 0; i < 5; i++) { const t = i / 5 * TAU - 1.57; s += circle(a + Math.cos(t) * 8.5, b + Math.sin(t) * 8.5, 6.6); } s += circle(a, b, 4.8); }
  }
  s += shape('M-20 -30H20L15 0H-15Z') + shape('M-24 -38H24V-27H-24Z');
  return put(s, x, y, k, sw);
};

function castelo(x, y, k, sw) {
  const wallC = (a, b, y0, h, m = 11) => { // pano de muralha com ameias
    const n = Math.max(1, Math.round((b - a) / (m * 2))), w = (b - a) / (2 * n + 1); let d = `M${f(a)} ${y0}V${y0 - h}`;
    for (let i = 0; i < 2 * n + 1; i++) d += i % 2 ? `V${y0 - h + 8}H${f(a + (i + 1) * w)}V${y0 - h}` : `H${f(a + (i + 1) * w)}`;
    return shape(d + `V${y0}Z`) + line(`M${f(a)} ${y0 - h + 15}H${f(b)}`);
  };
  const st = (l) => line(l.map(([a, b, w]) => `M${a} ${b}h${w}v7h${-w}Z`).join(''));
  const slit = (a, b) => shape(`M${a - 3} ${b}v-13q3 -5 6 0v13Z`);
  let s = '';
  s += wallC(-150, 150, 0, 48) + wallC(-60, 60, 0, 72);
  s += wallC(-30, 14, 0, 104) + slit(-8, -66) + shape('M-9 -104V-148') + line('M-9 -104V-150') + shape('M-9 -150C4 -156 14 -144 30 -150V-130C14 -124 4 -136 -9 -130Z');
  s += wallC(-170, -122, 6, 78) + slit(-146, -30) + wallC(-92, -50, 4, 66) + slit(-71, -26);
  s += wallC(44, 88, 4, 86) + slit(66, -40) + wallC(124, 170, 8, 66) + slit(147, -24);
  s += shape('M-24 0V-26Q-9 -46 6 -26V0Z') + line('M-16 0V-24M-9 0V-34M-1 0V-24M-22 -14H4');
  s += st([[-112, -20, 13], [20, -30, 12], [28, -14, 12], [100, -22, 13], [-44, -44, 11]]);
  return put(s, x, y, k, sw);
}

function eletrico(sw) {
  const th = -.36, X0 = .55, Z0 = 8.7, c = Math.cos(th), k = Math.sin(th), y0 = G(Z0), Lg = 7.2, R = 1.17;
  const T = (u, v, h) => P3(X0 + v * c + u * k, y0 - SLOPE * u * c + h, Z0 - v * k + u * c); // u = para trás, v = largura, h = altura
  const F = (v, h) => T(Math.max(0, (Math.abs(v) - .6)) * .62, v, h), S = (u, h) => T(u, -R, h), u0 = (R - .6) * .62;
  const fq = (a, b, c2, d) => [F(a, b), F(c2, b), F(c2, d), F(a, d)], sq = (a, b, c2, d) => [S(a, b), S(c2, b), S(c2, d), S(a, d)];
  const span = (a, b, h) => a < -.6 || b > .6 ? [F(a, h), ...[-.6, .6].filter((v) => v > a && v < b).map((v) => F(v, h)), F(b, h)] : [F(a, h), F(b, h)];
  const band = (a, h0, b, h1) => [...span(a, b, h0), ...span(a, b, h1).reverse()];
  let s = '';
  // trólei
  const t0 = T(3.6, 0, 2.7), t1 = T(8.5, .1, 5.9); s += line(`M${t0.map(f)}L${t1.map(f)}`, 3.6);
  // chassis e rodas
  s += pp([T(u0 + .3, -R + .15, .12), T(Lg - .2, -R + .15, .12), T(Lg - .2, -R + .15, .55), T(u0 + .3, -R + .15, .55)]);
  // flanco
  s += pp(sq(u0, .32, Lg, 2.75)) + ln([S(u0, 1.42), S(Lg, 1.42)]) + ln([S(u0, 1.56), S(Lg, 1.56)]) + ln([S(u0, .72), S(Lg, .72)]);
  s += pp(sq(u0 + .12, .56, u0 + .92, 2.56)) + pp(sq(u0 + .24, 1.3, u0 + .8, 2.44)) + ln([S(u0 + .24, .7), S(u0 + .8, .7)]);
  const wn = 5, wa = u0 + 1.12, wb = Lg - .22; for (let i = 0; i < wn; i++) { const a = lerp(wa, wb, (i + .08) / wn), b = lerp(wa, wb, (i + .92) / wn); s += pp(sq(a, 1.66, b, 2.52)); s += ln([S(a, 2.26), S(b, 2.26)]); }
  for (let i = 0; i < 3; i++) { const a = lerp(wa, wb, (i + .06) / 3), b = lerp(wa, wb, (i + .94) / 3); s += pp(sq(a, .82, b, 1.32)); }
  // frente: três panos
  s += pp(band(-R, .42, R, 2.75));
  s += ln([F(-.6, .42), F(-.6, 2.75)]) + ln([F(.6, .42), F(.6, 2.75)]);
  s += pp(band(-R, 1.42, R, 1.56));
  s += pp(fq(-R + .1, 1.7, -.68, 2.46)) + pp(fq(.68, 1.7, R - .1, 2.46));
  // guarda-freio atrás do vidro
  const pane = poly(fq(-.5, 1.66, .5, 2.5)), hd = F(.02, 2.14), pm = CAM.F / Z0;
  s += inside(pane, shape(spline([F(-.42, 1.5), F(-.34, 1.82), F(-.12, 1.94), F(.16, 1.94), F(.38, 1.82), F(.46, 1.5)], false, .8) + 'Z') + ln([F(-.1, 1.94), F(.02, 1.74), F(.14, 1.94)]) + circle(hd[0], hd[1], .165 * pm) + shape(`M${f(hd[0] - .2 * pm)} ${f(hd[1] - .05 * pm)}Q${f(hd[0])} ${f(hd[1] + .03 * pm)} ${f(hd[0] + .2 * pm)} ${f(hd[1] - .05 * pm)}L${f(hd[0] + .16 * pm)} ${f(hd[1] - .2 * pm)}Q${f(hd[0])} ${f(hd[1] - .26 * pm)} ${f(hd[0] - .16 * pm)} ${f(hd[1] - .2 * pm)}Z`));
  // painel inferior: farol, friso, para-choques
  s += pp(fq(-.5, .72, .5, 1.32));
  for (const q of [[-R + .12, -.7], [.7, R - .12]]) s += pp(fq(q[0], .72, q[1], 1.32));
  const o = F(0, 1.02); s += circle(o[0], o[1], 25) + circle(o[0], o[1], 16.5) + line(`M${f(o[0] - 8)} ${f(o[1] - 3)}q4 -8 11 -8`);
  s += pp(band(-R - .06, .34, R + .06, .56));
  // limpa-calhas
  s += pp([F(-.8, .34), F(.8, .34), T(-.25, .7, .06), T(-.25, -.7, .06)]); for (const v of [-.45, -.15, .15, .45]) s += ln([F(v * 1.1, .34), T(-.25, v, .06)]);
  // tejadilho: beirado, bandeira sem texto, cobertura curva
  const e = .1, eave = [T(Lg + .1, -R - e, 2.75), T(u0 - .1, -R - e, 2.75), T(-.14, -.62, 2.75), T(-.14, .62, 2.75), T(u0 - .1, R + e, 2.75)];
  const up = [T(u0 + .15, R - .1, 3.1), T(.12, .52, 3.22), T(.12, -.52, 3.22), T(u0 + .15, -R + .15, 3.1), T(Lg - .1, -R + .15, 3.1)];
  s += pp([T(.12, -.52, 3.22), T(.12, .52, 3.22), T(u0 + .15, R - .1, 3.1), T(Lg - .1, R - .1, 3.1), T(Lg - .1, 0, 3.34), T(Lg - .1, -R + .15, 3.1), T(u0 + .15, -R + .15, 3.1)]);
  s += shape(poly([...eave, ...up]));
  s += ln([T(u0 - .1, -R - e, 2.75), T(u0 + .15, -R + .15, 3.1)]);
  s += pp([F(-.5, 2.66), F(.5, 2.66), T(-.1, .5, 3.08), T(-.1, -.5, 3.08)]) + pp([F(-.4, 2.74), F(.4, 2.74), T(-.1, .4, 3), T(-.1, -.4, 3)]);
  return s;
}

function lisboa() {
  const r = rng(2024), SW = 2.4; let s = '';
  // ---------- Céu ----------
  s += circle(850, 150, 46) + circle(850, 150, 33);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + .1; s += shape(`M${f(850 + Math.cos(a - .14) * 53)} ${f(150 + Math.sin(a - .14) * 53)}L${f(850 + Math.cos(a) * (i % 2 ? 74 : 84))} ${f(150 + Math.sin(a) * (i % 2 ? 74 : 84))}L${f(850 + Math.cos(a + .14) * 53)} ${f(150 + Math.sin(a + .14) * 53)}Z`); }
  s += cloud(716, 92, 120, 40, [[-.44, 0, .3], [-.16, .5, .44], [.14, .55, .48], [.43, 0, .3]], SW, { arcs: [[.14, .5, .26, 2.7, 6]] });
  s += cloud(884, 282, 170, 50, [[-.46, 0, .28], [-.2, .5, .42], [.1, .6, .5], [.42, 0, .32]], SW, { arcs: [[.1, .55, .28, 2.7, 6], [-.2, .45, .22, 2.6, 5.7]] });
  const swallow = (x, y, k, a) => put(shape('M0 0C-14 -16 -34 -22 -52 -18C-36 -12 -22 0 -10 10C-16 18 -26 26 -34 30C-22 30 -10 24 0 16C4 26 12 34 22 38C20 28 14 18 10 10C24 2 36 -10 44 -24C28 -22 10 -14 0 0Z'), x, y, k, SW, a);
  s += swallow(604, 74, .5, 14) + swallow(728, 196, .5, -12) + swallow(330, 86, .5, 10);

  // ---------- Margem sul, rio e ponte ----------
  s += shape('M560 402C620 384 680 380 730 388C790 374 850 372 900 382C930 378 950 376 1000 372V410H560Z');
  s += `<rect x="540" y="402" width="460" height="260" fill="#fff"/>`;
  { // Cristo Rei
    s += put(shape('M-10 0L-6 -34H6L10 0Z') + shape('M-9 -34H9V-40H-9Z') + shape('M-6 -40V-58H-20V-66H20V-58H6V-40Z') + circle(0, -73, 7), 838, 380, 1.05, SW); }
  for (const [x, y, w] of [[640, 426, 60], [860, 470, 90], [730, 500, 80], [900, 516, 60], [812, 440, 40]]) s += line(`M${x - w / 2} ${y}q${w / 4} -5 ${w / 2} 0t${w / 2} 0`, 1.8);
  { // ponte suspensa: atravessa o rio em ligeira perspetiva (mais alta para a direita, mais perto)
    const dk = (x) => lerp(388, 366, (x - 560) / 440), pier = [[762, 62, 7], [912, 86, 9]], th = (x) => lerp(7, 11, (x - 560) / 440);
    let c = '';
    const cab = (x0, y0, x1, y1, sag) => { const n = Math.max(3, Math.round(Math.abs(x1 - x0) / 15)); let a = ''; const Yc = (t) => lerp(y0, y1, t) + sag * 4 * t * (1 - t); for (let i = 1; i < n; i++) { const x = lerp(x0, x1, i / n), y = Yc(i / n); if (dk(x) - y > 7) a += line(`M${f(x)} ${f(y)}V${f(dk(x))}`, 1.8); } return a + line('M' + Array.from({ length: 21 }, (_, i) => `${f(lerp(x0, x1, i / 20))} ${f(Yc(i / 20))}`).join('L')); };
    const top = pier.map(([x, h]) => [x, dk(x) - h]);
    c += cab(560, dk(560), ...top[0], 10) + cab(...top[0], ...top[1], 40) + cab(...top[1], 1000, 366 - 34, 26);
    for (const [x, h, w] of pier) { const y = dk(x), b = y + 34 + h * .1; for (const m of [-1, 1]) c += shape(`M${x + m * w - 2.8} ${b}V${y - h - 4}h5.6V${b}Z`); c += line(`M${x - w + 3} ${y - h + 8}H${x + w - 3}M${x - w + 3} ${y - h * .5}H${x + w - 3}`); c += shape(`M${x - w - 7} ${b}H${x + w + 7}L${x + w + 9} ${b + 9}H${x - w - 9}Z`); }
    c += shape(`M540 ${dk(540)}L1000 ${dk(1000)}V${dk(1000) + 11}L540 ${dk(540) + 7}Z`);
    s += c; }
  // cacilheiro e veleiros
  s += put(shape('M-40 0H42L34 16H-34Z') + shape('M-30 0V-13H28V0Z') + shape('M-14 -13V-24H16V-13Z') + shape('M-2 -24V-36H8V-24Z') + line('M-18 -13V0M-6 -13V0M6 -13V0M18 -13V0'), 752, 466, .9, SW);
  const sail = (x, y, k) => put(shape('M-18 0H20C16 10 8 12 0 12C-8 12 -14 8 -18 0Z') + shape('M0 -4V-46C14 -30 20 -16 20 -4Z') + shape('M-4 -4V-36C-12 -24 -16 -14 -17 -4Z'), x, y, k, SW);
  s += sail(884, 446, .72) + sail(690, 512, .95) + sail(930, 500, .9);

  // ---------- Colina do castelo ----------
  s += shape('M150 420V190C220 160 300 138 380 130C470 122 560 128 620 152C672 186 706 260 736 330C740 366 744 396 746 420Z');
  const tree = (x, y, k) => put(shape('M-4 0V-22H4V0Z') + union([disc(-13, -26, 12), disc(12, -26, 12), disc(0, -38, 14), disc(-1, -24, 11)], SW / k) + line('M-10 -30q6 -7 12 -2M4 -22q5 -5 10 0', 1.8), x, y, k, SW);
  const upine = (x, y, k) => put(shape('M-3 0C-2 -14 -5 -22 -9 -32L-4 -34L0 -26L6 -34L10 -32C4 -20 3 -10 4 0Z') + shape('M-34 -32C-36 -46 -18 -56 0 -56C20 -56 36 -46 34 -32C24 -28 -22 -28 -34 -32Z') + line('M-18 -38q8 -7 16 -2M4 -42q8 -6 16 0', 1.8), x, y, k, SW);
  s += upine(296, 168, .9) + upine(626, 178, .9);
  s += castelo(462, 170, .82, SW);
  s += tree(340, 176, .85) + tree(594, 178, .85);
  // casario: filas de trás para a frente; a silhueta da colina desce para a direita
  const rows = [[196, 112, 262, 620], [230, 96, 240, 664], [270, 82, 246, 672], [316, 69, 240, 676]];
  rows.forEach(([by, z, x0, x1], j) => {
    const px = CAM.F / z, l = []; let x = x0 + r.range(0, 20);
    while (x < x1) { const w = r.range(4.6, 7.4), h = r.pick([3.4, 5.8, 5.8, 6.4]) * (j ? 1 : .8); l.push([x + w * px / 2, by + r.range(-6, 8) + Math.max(0, (x - 620) * .12), w, h]); x += w * px * r.range(.94, 1.12); }
    l.sort(() => r() - .5);
    for (const [x, y, w, h] of l) s += house(x, y, z, w, r.range(4.5, 6.5), h, r.range(-.5, .5) + (x < 460 ? .1 : -.1), r, { hip: r() < .4, chim: r() < .4 && j > 1 ? r.range(-.6, .6) : 0, door: r() < .5 });
    if (j > 0 && j < 5) for (let i = 0; i < 2; i++) s += tree(r.range(x0, x1 - 10), by + 10, r.range(.6, .85));
  });
  s += shape('M660 336C700 338 728 346 744 372C760 402 766 470 806 508C830 524 860 536 900 548L660 600Z') + line('M690 500C720 505 740 512 780 530');
  s += tree(716, 384, .9) + tree(738, 408, .8) + tree(708, 424, .9) + tree(736, 446, .9) + tree(716, 462, .85) + tree(752, 480, .8) + tree(704, 494, 1) + tree(766, 502, .85) + tree(734, 524, 1) + tree(802, 528, .8);
  // ---------- Telhados entre o miradouro e o rio ----------
  s += shape('M560 1000V560C640 548 700 540 780 536C860 530 940 530 1000 526V1000Z');
  for (const [by, z, x0, x1] of [[562, 118, 690, 990], [590, 86, 690, 1000], [628, 62, 680, 1000], [684, 46, 680, 1010], [760, 34, 690, 1030]]) {
    const px = CAM.F / z; let x = x0 + r.range(-10, 14); const l = [];
    while (x < x1) { const w = r.range(5.4, 7.6); l.push([x + w * px / 2, by + r.range(-6, 6), w]); x += w * px * r.range(1, 1.16); }
    l.sort(() => r() - .5);
    for (const [x, y, w] of l) s += house(x, y, z, w, r.range(5, 6.5), r.pick([3.2, 5.8]), r.range(-.55, .2), r, { hip: r() < .5, chim: r() < .55 ? r.range(-.5, .5) : 0, door: true });
    if (z < 100) s += tree(r.range(730, 950), by + 6, z < 60 ? 1.1 : .8);
  }

  // ---------- Rua ----------
  const mid = (z) => .55 - Math.max(0, z - 8.7) * .376 - Math.max(0, z - 13.5) ** 2 * .06 + Math.max(0, 8.7 - z) * .1; // eixo da via
  const st = [[-7, 5.6], [5.2, 5.6], [4.35, 8], [4.1, 11], [3.8, 14], [3.4, 17.5], [-8, 21.8], [-14, 24]];
  s += pp(st.map(([x, z]) => P3(x, G(z), z)));
  // calçada: fiadas de pedra, mais espaçadas ao longe
  const zs = [6.2]; while (zs.at(-1) < 13) zs.push(zs.at(-1) * 1.075);
  const xl = (z) => -5.2, xr = (z) => 5.6 - z * .143 + .1;
  zs.forEach((z, j) => { s += ln(Array.from({ length: 13 }, (_, i) => { const x = lerp(xl(z), xr(z), i / 12); return P3(x, G(z) + .05 * Math.sin(i / 12 * Math.PI), z); }));
    const z1 = zs[j + 1]; if (!z1) return; const w = .56 * (z / 7); for (let x = xl(z) + r.range(.1, w); x < xr(z) - .2; x += w * r.range(.8, 1.2)) s += ln([P3(x, G(z) + .03, z), P3(x + r.range(-.03, .03), G(z1) + .03, z1)]); });
  // carris
  const rail = (o) => { const a = [], b = []; for (let z = 5.7; z < 21; z += .5) { a.push(P3(mid(z) + o - .075, G(z), z)); b.unshift(P3(mid(z) + o + .075, G(z), z)); } return pp([...a, ...b]); };
  s += pp([...Array.from({ length: 30 }, (_, i) => { const z = 5.7 + i * .5; return P3(mid(z) - .7, G(z), z); }), ...Array.from({ length: 30 }, (_, i) => { const z = 5.7 + (29 - i) * .5; return P3(mid(z) + .7, G(z), z); })]);
  for (let j = 0, z = 6; z < 9.4; z *= 1.075, j++) s += ln([P3(mid(z) - .62, G(z), z), P3(mid(z) + .62, G(z), z)]) + ln([P3(mid(z) + (j % 2 ? -.2 : .2), G(z), z), P3(mid(z) + (j % 2 ? -.2 : .2), G(z * 1.075), z * 1.075)]);
  s += rail(-.7) + rail(.7);

  // ---------- Prédios do fundo da rua (fachadas quase de frente) ----------
  const seg = (a, b) => [[lerp(3.4, -8, a), lerp(17.5, 21.8, a)], [lerp(3.4, -8, b), lerp(17.5, 21.8, b)]];
  const front = (a, b, H, y0, body, ro) => { const [p, q] = seg(a, b), W = wall(q, p, y0); let t = inside(poly([W(0, -.6), W(W.L, -.6), W(W.L, H), W(0, H)]), body.tiles?.(W) ?? ''); t += pp(W.q(-.02, -.6, W.L + .02, .7)) + pp(W.q(-.05, H - .34, W.L + .05, H, .12)); return t + body.det(W) + roofOver(W, H, ro); };
  // A (esquerda, largo), B (alto, estreito), C (direita, baixo)
  const A = front(.55, 1, 7.6, -2.1, { tiles: (W) => tiles(W, 0, .7, W.L, 3.75, .68, 'losango'), det: (W) => {
    let t = ''; for (const u of [1.5, 3.3, 4.6]) { t += windowAt(W, u, 4.9, .8, 1.45, { arch: true, sill: true, curt: true }); }
    t += pp(W.q(0, 3.75, W.L, 3.98, .06));
    for (const u of [1.5, 3.3, 4.6]) t += windowAt(W, u, 1.7, .8, 1.35, { sill: true }); return t; } });
  const B = front(.27, .55, 9.7, -1.75, { tiles: (W) => tiles(W, 0, .7, W.L, 9.4, .74, 'circulo'), det: (W) => {
    let t = ''; for (const v of [7.05, 4.4]) for (const u of [.95, 2.45]) t += windowAt(W, u, v, .74, 1.4, { sill: v > 7, bal: v < 7, arch: v < 7, curt: u > 2 });
    t += balcony(W, 1.7, 4.35, 2.7, { n: 8 });
    t += windowAt(W, .95, 1.6, .74, 1.35, { sill: true }); 
    t += pp([W(2.02, -.5), W(2.94, -.5), ...W.arc(2.48, 1.75, .46, .5, 0, Math.PI)]) + pp([W(2.14, -.5), W(2.82, -.5), ...W.arc(2.48, 1.72, .34, .38, 0, Math.PI)]) + ln([W(2.48, -.5), W(2.48, 2.05)]) + ln([W(2.14, 1.72), W(2.82, 1.72)]); return t; } });
  const C = front(0, .27, 6.3, -1.45, { tiles: (W) => tiles(W, 0, .7, W.L, 6, .8, 'flor'), det: (W) => {
    let t = windowAt(W, .95, 3.85, .78, 1.25, { shut: true, sill: true }) + windowAt(W, 2.45, 3.85, .7, 1.25, { shut: true, sill: true });
    t += windowAt(W, .95, 1.3, .8, 1.3, { sill: true }) + pp(W.q(1.95, -.5, 2.85, 2.25)) + pp(W.q(2.07, -.5, 2.73, 2.1)) + ln([W(2.4, -.5), W(2.4, 2.1)]) + ln([W(2.07, 1.45), W(2.73, 1.45)]); return t; } });
  const chimney = (W, u, H) => { const p = W(u, H, -1.2), q = W(u + .7, H, -1.2), k = Math.abs(q[0] - p[0]); return shape(`M${f(p[0])} ${f(p[1])}V${f(p[1] - k * 1.7)}H${f(q[0])}V${f(p[1])}Z`) + shape(`M${f(p[0] - k * .2)} ${f(p[1] - k * 1.7)}H${f(q[0] + k * .2)}v${f(-k * .3)}H${f(p[0] - k * .2)}Z`); };
  { const [p, q] = seg(.55, 1), W = wall(q, p, -2.1); s += chimney(W, 3, 8.4) + A; }
  { const [p, q] = seg(0, .27), W = wall(q, p, -1.45); s += chimney(W, 1.9, 7.1) + C; }
  { const [p, q] = seg(.27, .55), W = wall(q, p, -1.75); s += chimney(W, .5, 10.5) + B; }

  // ---------- Muro do miradouro à direita ----------
  const mw = [[3.42, 17.5], [3.8, 14], [4.12, 11], [4.4, 8], [4.7, 6]], up = (h, o = 0) => mw.map(([x, z]) => P3(x + o, G(z) + h, z));
  s += pp([...up(-.1), ...up(1.05).reverse()]);
  { const at = (z) => { for (let i = 1; i < mw.length; i++) if (mw[i][1] <= z) return lerp(mw[i - 1][0], mw[i][0], (mw[i - 1][1] - z) / (mw[i - 1][1] - mw[i][1])); return 4.7; };
    for (const h of [.32, .68]) s += ln(up(h)); const zz = [17.5]; while (zz.at(-1) > 6.4) zz.push(zz.at(-1) * .93);
    zz.forEach((z, i) => { [-.1, .32, .68].forEach((h, j) => { const q = z * (j % 2 ? .965 : 1); s += ln([P3(at(q), G(q) + h, q), P3(at(q), G(q) + [.32, .68, 1.05][j], q)]); }); });
    s += pp([...up(1.05, -.08), ...up(1.05, .3).reverse()]) + pp([...up(1.05, -.08), ...up(1.2, -.08).reverse()]) + pp([...up(1.2, -.08), ...up(1.2, .32).reverse()]);
    const on = (z) => P3(at(z) + .1, G(z) + 1.2, z);
    s += pot(...on(14.6), .55, SW, r, 1) + pot(...on(13.1), .62, SW, r, 0) + cat(...on(11.4), .66, SW) + pot(...on(10.2), .8, SW, r, 1) + pot(...on(9.35), .9, SW, r, 0); }

  // ---------- Elétrico ----------
  s += eletrico(SW);

  // ---------- Prédios da esquerda, em escorço ----------
  const L2 = wall([-4.5, 12.6], [-3.9, 14.3], G(14)), L1 = wall([-5.7, 9.3], [-4.5, 12.6], G(11));
  { const W = L2, H = 8.6; s += pp([W(0, -1), W(W.L, -1), W(W.L, H), W(0, H)]);
    s += inside(poly([W(0, -1), W(W.L, -1), W(W.L, H), W(0, H)]), tiles(W, 0, -1, W.L, 2, 1, 'junta'));
    s += pp(W.q(0, 4.5, W.L, 4.75, .06)) + pp(W.q(0, 2, W.L, 2.2, .06));
    s += windowAt(W, .92, 2.6, .8, 1.5, { sill: true });
    s += roofOver(W, H, { n: 5 }); }
  { const W = L1, H = 13, c = 2.15; const body = poly([W(0, -1), W(W.L, -1), W(W.L, H), W(0, H)]);
    s += inside(body, tiles(W, 0, 3.3, W.L, H, .74, 'flor') + tiles(W, 0, -.4, W.L, 3.3, .75, 'junta'));
    s += pp(W.q(0, 3.2, W.L, 3.5, .08)) + pp(W.q(W.L - .42, 3.5, W.L, H, .05));
    for (let v = 4.4; v < 11; v += .9) s += ln([W(W.L - .42, v, .05), W(W.L, v, .05)]);
    for (const v of [7.5, 4.05]) { s += windowAt(W, c, v, 1.15, 2, { bal: true, arch: true, curt: true }) + balcony(W, c, v - .05, 1.9, { n: 6, d: .6 }); }
    s += pp([W(1.45, -1), W(2.85, -1), ...W.arc(c, 1.95, .7, .7, 0, Math.PI)]) + pp([W(1.62, -1), W(2.68, -1), ...W.arc(c, 1.9, .53, .55, 0, Math.PI)]) + ln([W(c, -1), W(c, 1.85)]) + ln([W(1.62, 1.85), W(2.68, 1.85)]) + ln([W(c, 1.85), W(c, 2.4)]);
    for (const q of [[1.75, -.2, 2.03, .7], [1.75, .85, 2.03, 1.65], [2.27, -.2, 2.55, .7], [2.27, .85, 2.55, 1.65]]) s += pp(W.q(...q));
    for (const [u, v, q] of [[1.6, 4, 0], [2.7, 4, 1], [2.2, 7.45, 0]]) { const p = W(u, v, .5); s += pot(p[0], p[1], .8, SW, r, q); }
  }
  // corda da roupa: da varanda da esquerda ao prédio alto, à frente da fachada lisa
  { const a = L1(3, 6.6, .2), [p, q] = seg(.27, .55), b = wall(q, p, -1.75)(.12, 6.3, .1), Y = (t) => lerp(a[1], b[1], t) + 26 * 4 * t * (1 - t), at = (t) => [lerp(a[0], b[0], t), Y(t)];
    s += line('M' + Array.from({ length: 31 }, (_, i) => at(i / 30).map(f)).join('L'));
    for (const [k, t0, t1, h] of [['camisa', .05, .37, 84], ['lencol', .43, .65, 72], ['vestido', .7, .92, 74]]) s += cloth(k, at(t0), at(t1), h); }

  // ---------- Primeiro plano: vasos e gato ----------
  s += pot(892, 948, 1.7, SW, r, 0) + pot(804, 956, 1.25, SW, r, 1) + cat(716, 954, 1.18, SW, -1);
  s += pot(92, 950, 1.5, SW, r, 0) + pot(166, 958, 1.05, SW, r, 1);

  save('paisagem-lisboa', page(inside(rrect(36, 36, 928, 928, 14), s, { sw: 5 }), SW));
}

// =====================================================================================
// Acabamento: as lascas de papel com menos de ~7 unidades (cruzamentos de linhas) não se conseguem pintar.
// Procuram-se com as mesmas regras da app e fecham-se a tinta, como faria um aparo.
// =====================================================================================
async function acabamento(ids) {
  const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await b.newPage();
  for (const id of ids) {
    const url = new URL(`../../paginas/${id}.svg`, import.meta.url), svg = readFileSync(url, 'utf8');
    const d = await p.evaluate(async (svg) => {
      const N = 2048, img = new Image();
      await new Promise((ok) => { img.onload = ok; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
      const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
      const px = x.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N);
      for (let i = 0, j = 0; i < N * N; i++, j += 4) if ((235 - (px[j] * .299 + px[j + 1] * .587 + px[j + 2] * .114)) * 255 / 175 > 100) seen[i] = 1;
      let d = ''; const st = [];
      for (let i = 0; i < N * N; i++) {
        if (seen[i]) continue;
        const px = []; st.push(i); seen[i] = 1;
        while (st.length) { const q = st.pop(), X = q % N; px.push(q); for (const [ok, n] of [[X > 0, q - 1], [X < N - 1, q + 1], [q >= N, q - N], [q < N * N - N, q + N]]) if (ok && !seen[n]) { seen[n] = 1; st.push(n); } }
        if (px.length >= 200) continue;
        const rows = new Map(); for (const q of px) { const y = Math.floor(q / N), X = q % N, r = rows.get(y) ?? [X, X]; rows.set(y, [Math.min(r[0], X), Math.max(r[1], X)]); }
        const k = 1000 / N, g = (v) => Math.round(v * 10) / 10;
        for (const [y, [a, z]] of rows) if (y % 2 === 0 || rows.size < 3) d += `M${g(a * k)} ${g((y + .5) * k)}h${g((z - a + 1) * k)}`;
      }
      return d;
    }, svg);
    if (d) writeFileSync(url, svg.replace(/<\/g><\/svg>$/, `<path d="${d}" stroke-width="1.6"/></g></svg>`));
  }
  await b.close();
}

const all = { montanha, farol, douro, lisboa };
const want = process.argv.slice(2), ids = Object.keys(all).filter((k) => !want.length || want.includes(k));
for (const k of ids) all[k]();
await acabamento(ids.map((k) => `paisagem-${k}`));
