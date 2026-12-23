// Tema AVES E INSETOS: borboleta (1), colibri (2), pavão (3), escaravelho (4).
import { createRequire } from 'node:module';
import { rng, spline, poly, sample, shape, line, circle, ellipse, ink, inside, page, save, lerp, f, TAU } from '../kit.mjs';

const only = process.argv.slice(2);
const want = (id) => !only.length || only.includes(id);

// ---------- Ajudas locais ----------
const rad = (g) => (g * Math.PI) / 180;
/** Matriz afim: escala (sx, sy), inclinação k (y += k*x), rotação em graus e translação. */
const mat = (x = 0, y = 0, rot = 0, sx = 1, sy = sx, k = 0) => {
  const c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
  return [c * sx - s * k * sx, s * sx + c * k * sx, -s * sy, c * sy, x, y];
};
const ap = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const mul = (m, n) => { const o = ap(m, [n[4], n[5]]); return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], ...o]; };
/** Aplica a matriz às coordenadas do caminho (não mexe na espessura do traço, ao contrário de scale). */
const xf = (d, m) => d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, x, y) => ap(m, [+x, +y]).map(f).join(' '));
const map = (m, pts) => pts.map((p) => ap(m, p));
/** Fita fechada ao longo de uma curva, com largura w(t). */
function band(pts, w, per = 8) {
  const s = sample(pts, per), n = s.length - 1, a = [], b = [], W = typeof w === 'function' ? w : (t) => lerp(w[0], w[1], t);
  s.forEach(([x, y, t], i) => { const h = W(i / n) / 2; a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]); });
  return poly([...a, ...b]);
}
/** Eixo curvo de uma pena ou folha: devolve função t -> [x, y, ângulo]. */
const axis = ([x0, y0], [x1, y1], bend) => {
  const cx = (x0 + x1) / 2 - (y1 - y0) * bend, cy = (y0 + y1) / 2 + (x1 - x0) * bend;
  return (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1, Math.atan2(u * (cy - y0) + t * (y1 - cy), u * (cx - x0) + t * (x1 - cx))]; };
};
/** Lâmina (pena, folha, pétala) da base à ponta. prof = [[t, meia largura relativa], ...]. */
const FEATHER = [[0, .3], [.2, .62], [.45, .9], [.7, 1], [.88, .72]];
const LEAF = [[.0, .04], [.12, .55], [.32, 1], [.55, .88], [.8, .4]];
function blade(p0, p1, w, bend = 0, prof = FEATHER, skew = 0) {
  const A = axis(p0, p1, bend), L = [], R = [];
  for (const [t, h] of prof) { const [x, y, a] = A(t), l = h * w / 2 * (1 - skew), r = h * w / 2 * (1 + skew); L.push([x - Math.sin(a) * l, y + Math.cos(a) * l]); R.unshift([x + Math.sin(a) * r, y - Math.cos(a) * r]); }
  return spline([...L, p1, ...R], true);
}
const rib = (p0, p1, bend, t0 = 0, t1 = .85, sw) => { const A = axis(p0, p1, bend), q = []; for (let i = 0; i <= 5; i++) q.push(A(lerp(t0, t1, i / 5))); return line(spline(q), sw); };
/** Folha com bico, nervura central e v pares de nervuras. */
function foliage(p0, p1, w, bend = 0, v = 0, sw) {
  const A = axis(p0, p1, bend), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const [ex, ey, ea] = A(1);
  const L = [], R = [];
  for (const [t, h] of LEAF) { const [x, y, a] = A(t); L.push([x - Math.sin(a) * h * w / 2, y + Math.cos(a) * h * w / 2]); R.unshift([x + Math.sin(a) * h * w / 2, y - Math.cos(a) * h * w / 2]); }
  const d = spline([...L, [ex, ey]]) + spline([[ex, ey], ...R]).replace('M', 'L') + 'Z';
  let s = rib(p0, p1, bend, 0, 1, sw);
  if (!v) return shape(d) + s;
  for (let i = 1; i <= v; i++) {
    const [x, y, a] = A(i / (v + 1) * .8 + .04);
    for (const k of [1, -1]) { const b = a + k * .75, r = w * .85; s += line(`M${f(x)} ${f(y)}Q${f(x + Math.cos(b) * r * .5)} ${f(y + Math.sin(b) * r * .5)} ${f(x + Math.cos(b - k * .2) * r)} ${f(y + Math.sin(b - k * .2) * r)}`, sw); }
  }
  return inside(d, s);
}
/** Flor em perspetiva: m = matriz; petals com variação à mão. */
function bloom(m, { n = 5, R = 80, w = 60, r, form = 'round', core = 14, crease = 1, seed = 1, sw2, coreFn, base = 0 }) {
  const q = rng(seed); let s = '';
  const order = [...Array(n).keys()].sort((a, b) => Math.sin(a / n * TAU) - Math.sin(b / n * TAU)).filter(() => true);
  for (const i of (form === 'free' ? [...Array(n).keys()] : order)) {
    const a = i / n * 360 + q.range(-1, 1) * 40 / n, L = R * q.range(.94, 1.05), W = w * q.range(.94, 1.06), j = () => q.range(-1, 1) * W * .022;
    const M = mul(m, mat(0, 0, a));
    const P = form === 'point' ? [[base, -W * .1], [L * .35, -W * .42 + j()], [L * .68, -W * .4 + j()], [L, 0], [L * .68, W * .4 + j()], [L * .35, W * .42 + j()], [base, W * .1]]
      : [[base, -W * .12], [L * .38, -W * .4 + j()], [L * .72, -W * .5 + j()], [L * .93, -W * .32 + j()], [L * (1 - (r ?? 0)), j()], [L * .93, W * .32 + j()], [L * .72, W * .5 + j()], [L * .38, W * .4 + j()], [base, W * .12]];
    s += shape(spline(map(M, P), true));
    if (crease >= 1) s += line(spline(map(M, [[core, 0], [L * .4, W * .03], [L * .68, 0]])), sw2);
    if (crease >= 2) for (const k of [1, -1]) s += line(spline(map(M, [[core, k * W * .08], [L * .36, k * W * .17], [L * .56, k * W * .22]])), sw2);
  }
  return s + (coreFn ? coreFn(m, core) : shape(spline(map(m, ring(core, 12)), true)));
}
const ring = (r, n = 12, wob = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = r * (1 + (i % 2 ? wob : -wob)); return [Math.cos(a) * q, Math.sin(a) * q]; });

/** Cantinhos cegos: encontra restos minúsculos entre linhas (impossíveis de pintar) e tapa-os com tinta, como se faz à mão. */
let browser;
async function finish(id, svg, brilho = '') {
  browser ??= await createRequire(import.meta.url)('playwright').chromium.launch();
  const p = await browser.newPage();
  for (let turn = 0; turn < 3; turn++) {
    const spots = await p.evaluate(async (svg) => {
      const N = 2048, img = new Image();
      await new Promise((ok) => { img.onload = ok; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
      const c = document.createElement('canvas'); c.width = c.height = N;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
      const d = x.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N), out = [];
      for (let i = 0; i < N * N; i++) if ((235 - d[i * 4]) * 255 / 175 > 100) seen[i] = 1;
      for (let i = 0; i < N * N; i++) {
        if (seen[i]) continue;
        const st = [i], px = []; let a = 0; seen[i] = 1;
        while (st.length) { const q = st.pop(), X = q % N; if (++a < 260) px.push(q);
          for (const [k, ok] of [[q - 1, X > 0], [q + 1, X < N - 1], [q - N, q >= N], [q + N, q < N * N - N]]) if (ok && !seen[k]) { seen[k] = 1; st.push(k); } }
        if (a < 215) { const rows = {}; for (const q of px) { const y = Math.floor(q / N), X = q % N; rows[y] ??= [X, X]; rows[y][0] = Math.min(rows[y][0], X); rows[y][1] = Math.max(rows[y][1], X); }
          const all = Object.keys(rows).map(Number).sort((a, b) => a - b), st2 = Math.ceil(all.length / 5), ys = all.filter((_, i) => i % st2 === 0 || i === all.length - 1), k = 1000 / N;
          out.push([...ys.map((y) => [rows[y][0] * k, (y + .5) * k]), ...ys.reverse().map((y) => [(rows[y][1] + 1) * k, (y + .5) * k])]); }
      }
      return out;
    }, svg);
    if (process.env.PONTOS) console.log(id, spots.length, spots.filter((s) => s.length > 14).map((s) => s[0].map(Math.round).join(',')).join(' '));
    if (!spots.length) break;
    svg = svg.replace('</g></svg>', `<path d="${spots.map((s) => poly(s)).join('')}" fill="#000" stroke-width="1.2"/></g></svg>`);
  }
  await p.close(); save(id, svg.replace('</g></svg>', brilho + '</g></svg>'));
}

// ============================================================ 1. BORBOLETA
if (want('aves-borboleta')) {
  const fore = [[10, -44], [80, -150], [190, -256], [300, -322], [368, -330], [388, -296], [366, -222], [350, -150], [336, -82], [296, -16], [205, 6], [100, -8], [10, -6]];
  const hind = [[8, -14], [110, -26], [225, 0], [296, 62], [308, 130], [272, 186], [232, 218], [226, 268], [238, 326], [222, 362], [190, 340], [176, 286], [158, 246], [112, 236], [58, 176], [8, 70]];
  const wing = (m) => {
    const L = (pts, sw = 4.5) => line(spline(map(m, pts)), sw);
    const dH = spline(map(m, hind), true), dF = spline(map(m, fore), true);
    let h = L([[250, -20], [236, 62], [226, 118], [196, 160], [150, 186], [96, 196], [20, 190]]);
    h += L([[150, 38], [236, 66], [330, 72]]) + L([[158, 72], [226, 118], [330, 156]]) + L([[136, 104], [196, 160], [256, 226]]) + L([[96, 116], [150, 184], [176, 300]]);
    h += shape(spline(map(m, [[14, 4], [80, -2], [142, 22], [164, 58], [142, 98], [96, 112], [48, 82]]), true));
    for (const [x, y, r] of [[272, 98, 15], [240, 156, 14], [186, 206, 13]]) h += circle(...ap(m, [x, y]), r, { sw: 4.5 });
    let g = L([[262, -330], [304, -272], [302, -212], [282, -146], [264, -84], [212, 30]]);
    g += L([[202, -188], [298, -232], [400, -262]]) + L([[202, -160], [290, -176], [380, -186]]) + L([[180, -124], [272, -114], [360, -110]]) + L([[128, -76], [180, -62], [238, -36]]);
    g += shape(spline(map(m, [[14, -30], [76, -118], [150, -194], [196, -206], [210, -176], [180, -122], [110, -62]]), true));
    return inside(dH, h) + inside(dF, g);
  };
  const B = mat(500, 412, 14, 1);
  let s = '';
  // Flor grande e folhagem, por trás
  s += foliage([330, 900], [50, 900], 130, .16, 0);
  s += foliage([470, 890], [775, 938], 104, .1, 0);
  s += shape(band([[470, 880], [600, 966], [760, 962], [838, 920], [872, 850]], [20, 15]));
  s += bloom(mat(372, 795, 0, 1.03, .82), { n: 8, R: 205, w: 128, core: 52, crease: 1, seed: 5, coreFn: (m, c) => shape(spline(map(m, ring(c, 14, .06)), true)) + shape(spline(map(m, ring(c * .5, 9)), true)) });
  // Botão com caule
  s += foliage([822, 940], [965, 925], 66, -.18, 0);
  s += shape(spline([[872, 858], [838, 822], [836, 768], [868, 716], [908, 760], [914, 816]], true)) + shape(spline([[872, 858], [858, 812], [868, 716], [896, 776], [892, 826]], true));
  s += shape(spline([[840, 822], [858, 838], [874, 824], [892, 840], [912, 818], [902, 858], [872, 878], [846, 860]], true));
  s += wing(mul(B, mat(0, 0, 0, -.9, 1, -.04))) + wing(B);
  // Corpo
  const p = (x, y) => ap(B, [x, y]);
  s += ink([p(6, -98), p(22, -160), p(56, -218), p(100, -252)], 9, { start: .6, end: .7 }) + ink([p(-6, -98), p(-20, -162), p(-50, -222), p(-88, -262)], 9, { start: .6, end: .7 });
  s += ellipse(...p(106, -256), 14, 8, -10, { fill: '#000' }) + ellipse(...p(-93, -267), 14, 8, 62, { fill: '#000' });
  const ab = spline(map(B, [[-15, 10], [-25, 60], [-22, 130], [-9, 196], [0, 208], [9, 196], [22, 130], [25, 60], [15, 10]]), true);
  s += inside(ab, [60, 108, 152].map((y) => line(spline(map(B, [[-40, y - 8], [0, y + 6], [40, y - 8]])))).join(''));
  s += shape(spline(map(B, [[0, -76], [-24, -58], [-28, -16], [-16, 24], [0, 34], [16, 24], [28, -16], [24, -58]]), true));
  s += shape(spline(map(B, [[0, -108], [-20, -98], [-22, -78], [0, -64], [22, -78], [20, -98]]), true));
  s += circle(...p(-18, -94), 9) + circle(...p(18, -94), 9);
  await finish('aves-borboleta', page(s, 5.5));
}

/** Membro de pontas redondas: contorno suave em volta de poucos pontos com larguras ws. */
function limb(pts, ws, cap = .45) {
  const W = ws, m = pts.length - 1; pts = sample(pts, 5); ws = pts.map((_, i) => { const t = i / (pts.length - 1) * m, k = Math.min(m - 1, Math.floor(t)); return lerp(W[k], W[k + 1], t - k); });
  const n = pts.length, L = [], R = [], A = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  pts.forEach(([x, y], i) => { const a = A(i), h = ws[i] / 2; L.push([x - Math.sin(a) * h, y + Math.cos(a) * h]); R.unshift([x + Math.sin(a) * h, y - Math.cos(a) * h]); });
  const e = (i, k) => [45, 0, -45].map((g) => { const a = A(i) + (k < 0 ? Math.PI : 0) + rad(g), h = ws[i] * (g ? .5 : cap + .05); return [pts[i][0] + Math.cos(a) * h, pts[i][1] + Math.sin(a) * h]; });
  return spline([...L, ...e(n - 1, 1), ...R, ...e(0, -1)], true);
}

// ============================================================ 2. COLIBRI
/** Asa: bases ao longo de "bone" e pontas ao longo de "tips"; coberturas em filas por cima. */
function wing({ bone, tips, n, w, bend, rows, armBand, inner = false, ribs = true, swr }) {
  const at = (pts, t) => { const s = sample(pts, 20), i = t * (s.length - 1); return s[Math.round(i)]; };
  let s = ''; const ord = [...Array(n).keys()];
  for (const i of ord) {
    const t = i / (n - 1), b = at(bone, t), e = at(tips, t), bw = lerp(w[0], w[1], t), bd = lerp(bend[0], bend[1], t);
    s += shape(blade(b, e, bw, bd)) + (ribs ? rib(b, e, bd, 0, .88, swr) : '');
  }
  for (const [frac, k, ww, off] of rows) for (let i = 0; i < k; i++) {
    const t = (i + off) / (k - 1 + off * 2 || 1), b = at(bone, t), e = at(tips, t), q = [lerp(b[0], e[0], frac), lerp(b[1], e[1], frac)];
    s += shape(blade(b, q, ww, lerp(bend[0], bend[1], t), [[0, .5], [.4, .9], [.75, 1], [.93, .62]]));
  }
  if (armBand) {
    s += shape(limb(...armBand));
    for (const [frac, k, ww, off] of rows.slice(0, 2)) { const t = off / (k - 1 + off * 2), u = inner ? 1 - t : t, b = at(bone, u), e = at(tips, u); s += shape(blade(b, [lerp(b[0], e[0], frac), lerp(b[1], e[1], frac)], ww, lerp(bend[0], bend[1], u), [[0, .5], [.4, .9], [.75, 1], [.93, .62]])); }
  }
  return s;
}
/** Flor-trombeta: cálice em (x,y), a abrir na direção rot. */
function trumpet(x, y, rot, k = 1, seed = 1, open = .5) {
  const m = mat(x, y, rot, k), mouth = mul(m, mat(172, 0, 0, open, 1));
  let s = '';
  s += bloom(mouth, { n: 5, R: 92, w: 104, r: .06, core: 40, crease: 1, seed, coreFn: () => '' });
  s = `${s}`;
  const tube = `M0 -13C50 -20 110 -26 ${172 - 4} -40C${172 + 26 * open * 2} -20 ${172 + 26 * open * 2} 20 ${172 - 4} 40C110 26 50 20 0 13Z`;
  return { back: s, tube: shape(xf(tube, m)) + line(xf('M22 0C70 2 110 4 142 12', m)) , m, mouth, calyx: shape(xf(`M-14 0C-12 -22 10 -26 40 -24C30 -14 32 -8 44 0C32 8 30 14 40 24C10 26 -12 22 -14 0Z`, m)) };
}
if (want('aves-colibri')) {
  let s = circle(490, 500, 385);
  const T = (x, y, rot, k, seed) => { const t = trumpet(x, y, rot, k, seed); return t.tube + t.calyx + t.back + shape(spline(map(t.mouth, ring(38, 12)), true)); };
  const vine = [[1010, 40], [955, 110], [935, 210], [962, 330], [968, 450], [925, 580], [930, 700], [895, 830], [800, 912], [722, 938]];
  const ped = (pts) => shape(band(pts, [13, 11]));
  s += ped([[966, 440], [968, 410], [940, 398]]) + ped([[928, 640], [905, 668], [868, 690]]) + ped([[944, 240], [925, 250], [905, 272]]);
  s += shape(band(vine, [24, 11]));
  s += foliage([945, 160], [820, 50], 92, .15, 2) + foliage([958, 300], [1000, 170], 60, .12, 2) + foliage([926, 600], [990, 730], 66, -.12, 2) + foliage([900, 820], [975, 940], 84, .1, 2) + foliage([800, 910], [690, 800], 88, .12, 2) + foliage([815, 912], [880, 975], 60, -.1, 2) + foliage([940, 540], [830, 480], 72, .15, 2);
  s += T(948, 398, 191, .92, 3) + T(868, 690, 158, 1.08, 8) + T(712, 938, 195, 1, 12);
  s += shape(blade([914, 262], [812, 268], 46, -.08, [[0, .3], [.2, .5], [.5, .7], [.75, 1], [.9, .75]])) + rib([914, 262], [812, 268], -.08, .35, 1) + shape(blade([922, 256], [872, 266], 34, 0, [[0, .5], [.4, 1], [.8, .8]]));
  // asa de trás
  s += wing({ bone: [[470, 400], [520, 320], [556, 250], [580, 205]], tips: [[330, 250], [365, 165], [430, 100], [510, 55], [600, 32], [690, 40]], inner: true, n: 9, w: [58, 48], bend: [.06, .14], rows: [[.47, 7, 46, .3], [.2, 6, 40, .4]], armBand: [[[478, 412], [528, 326], [570, 254], [596, 205], [612, 170]], [28, 26, 22, 16, 8]] });
  // cauda
  const tb = [372, 650];
  for (const [e, b] of [[[120, 745], -.06], [[140, 822], -.04], [[190, 885], 0], [[250, 925], .03], [[318, 938], .07]]) s += shape(blade(tb, e, 62, b)) + rib(tb, e, b, .25, .9);
  // corpo
  const body = [[612, 352], [590, 318], [552, 304], [512, 314], [484, 345], [468, 392], [440, 450], [402, 520], [368, 590], [352, 652], [384, 682], [446, 664], [524, 628], [590, 572], [622, 505], [616, 450], [610, 408], [618, 378]];
  let coat = '';
  const sp = sample([[372, 680], [430, 600], [490, 520], [540, 440], [560, 380]], 8);
  for (let i = 0; i < 5; i++) { const [x, y, a] = sp[Math.round(1 + i * 4.2)]; for (let j = -2; j <= 2; j++) { const o = (j + (i % 2) * .5) * 46, bx = x - Math.sin(a) * o + Math.cos(a) * 40, by = y + Math.cos(a) * o + Math.sin(a) * 40; coat += shape(blade([bx, by], [bx - Math.cos(a) * 74, by - Math.sin(a) * 74], 50, 0, [[0, .7], [.4, .96], [.7, .96], [.9, .6]])); } }
  // garganta em escamas
  const gorget = [[618, 384], [590, 402], [548, 418], [520, 446], [536, 486], [580, 508], [620, 512], [650, 440]];
  let gs = ''; for (let i = 3; i >= 0; i--) for (let j = -1; j <= 5; j++) { const x = 606 - j * 25 - (i % 2) * 12, y = 396 + i * 27 + j * 7; gs += shape(blade([x, y], [x - 6, y + 36], 27, 0, [[0, .8], [.4, 1], [.7, .85], [.9, .5]])); }
  s += inside(spline(body, true), coat + inside(spline(gorget, true), gs) + shape(spline([[640, 380], [590, 402], [546, 418], [505, 436], [450, 440], [440, 330], [540, 280], [640, 320]], true)) + line(spline([[614, 366], [580, 346], [540, 340], [505, 358], [474, 385]])), { sw: 5 });
  s += shape(spline(map(mat(0, 0), [[610, 356], [660, 352], [720, 352], [786, 363], [720, 366], [660, 372], [612, 384], [600, 370]]), true)) + line(spline([[604, 370], [650, 362], [710, 359], [745, 360]]), 3);
  s += circle(572, 372, 17) + circle(572, 372, 11, { fill: '#000' });
  // asa da frente
  s += wing({ bone: [[366, 250], [388, 320], [424, 392], [470, 452]], tips: [[212, 42], [140, 78], [92, 140], [66, 215], [60, 295], [76, 375], [112, 446], [172, 505], [246, 548], [318, 572]], n: 13, w: [46, 60], bend: [-.12, .04], inner: false,
    rows: [[.52, 9, 56, .3], [.32, 8, 50, .3], [.13, 8, 40, .2]], armBand: [[[356, 212], [374, 262], [406, 344], [446, 416], [494, 468]], [8, 17, 24, 32, 38]] });
  await finish('aves-colibri', page(s, 4), circle(576.5, 367.5, 3.8, { sw: .1 }));
}

// ============================================================ 3. PAVÃO
/** Pena-olho: (x,y) é o centro do olho; aponta para a (radianos). */
function eyeFeather(x, y, a, L, W, detail = 3) {
  const m = mat(x, y, a * 180 / Math.PI), P = [[-L * .62, 0], [-L * .34, -W * .27], [-L * .1, -W * .45], [L * .14, -W * .48], [L * .33, -W * .3], [L * .42, 0], [L * .33, W * .3], [L * .14, W * .48], [-L * .1, W * .45], [-L * .34, W * .27]];
  let d = `M${P[0].map(f).join(' ')}`;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length], b = i === 0 || i === 9 ? .08 : .3; d += `Q${f((p[0] + q[0]) / 2 + (q[1] - p[1]) * b)} ${f((p[1] + q[1]) / 2 - (q[0] - p[0]) * b)} ${q.map(f).join(' ')}`; });
  let s = shape(xf(d + 'Z', m));
  if (detail > 2) s += line(xf(`M${f(-L * .55)} 0L${f(-W * .4)} 0M${f(-L * .42)} 0Q${f(-L * .3)} ${f(-W * .06)} ${f(-L * .2)} ${f(-W * .24)}M${f(-L * .42)} 0Q${f(-L * .3)} ${f(W * .06)} ${f(-L * .2)} ${f(W * .24)}`, m), 2);
  const drop = (r, o = 0) => shape(xf(`M${f(o - r * 1.25)} 0C${f(o - r * .7)} ${f(-r * 1.05)} ${f(o + r)} ${f(-r * 1.35)} ${f(o + r)} 0C${f(o + r)} ${f(r * 1.35)} ${f(o - r * .7)} ${f(r * 1.05)} ${f(o - r * 1.25)} 0Z`, m));
  s += drop(W * .33);
  if (detail > 1) s += drop(W * .215, W * .04);
  if (detail > 2) { const r = W * .125, o = W * .055; s += shape(xf(`M${f(o - r)} 0C${f(o - r * .8)} ${f(-r * 1.1)} ${f(o + r)} ${f(-r * 1.2)} ${f(o + r)} ${f(-r * .5)}Q${f(o + r * .9)} ${f(-r * .1)} ${f(o + r * .35)} 0Q${f(o + r * .9)} ${f(r * .1)} ${f(o + r)} ${f(r * .5)}C${f(o + r)} ${f(r * 1.2)} ${f(o - r * .8)} ${f(r * 1.1)} ${f(o - r)} 0Z`, m), { sw: 2.2 }); }
  return s;
}
/** Plumagem em escamas ao longo de um eixo (da cauda para a cabeça), cada pena a apontar para o início do eixo. */
function coat(pts, rows, size, half) {
  const sp = sample(pts, 30); let s = '', u = 0; const us = [];
  const total = sp.reduce((L, p, i) => i ? L + Math.hypot(p[0] - sp[i - 1][0], p[1] - sp[i - 1][1]) : 0, 0);
  while (u < 1) { us.push(u); u += lerp(size[0], size[1], u) * .62 / total; }
  us.forEach((u, r) => { const [x, y, a] = sp[Math.min(sp.length - 1, Math.round(u * (sp.length - 1)))], w = lerp(size[0], size[1], u), h = half(u), n = Math.ceil(h / w) + 1;
    for (let j = -n; j <= n; j++) { const o = (j + (r % 2) * .5) * w * .94; if (Math.abs(o) > h + w * .6) continue; const bx = x - Math.sin(a) * o, by = y + Math.cos(a) * o, c = Math.cos(a), q = Math.sin(a);
      s += shape(blade([bx + c * w * .9, by + q * w * .9], [bx - c * w * .42, by - q * w * .42], w, 0, [[0, .7], [.45, 1], [.75, .92], [.93, .5]])); } });
  return s;
}
const blossom = (x, y, R, rot = 0, tilt = .85, seed = 1, sw2 = 2) => bloom(mat(x, y, rot, 1, tilt), { n: 5, R, w: R * 1.02, r: .1, core: R * .2, crease: 0, seed, coreFn: (m, c) => {
  let s = ''; for (let i = 0; i < 5; i++) { const a = (i * 72 + 0) / 180 * Math.PI, e = ap(m, [Math.cos(a) * R * .52, Math.sin(a) * R * .52]); s += line(`M${ap(m, [0, 0]).map(f).join(' ')}L${e.map(f).join(' ')}`, sw2) + circle(...e, R * .055, { fill: '#000', sw: .5 }); }
  return s + shape(spline(map(m, ring(c, 10)), true));
} });
const bud = (x, y, rot, k = 1) => { const m = mat(x, y, rot, k); return shape(spline(map(m, [[8, 0], [16, -15], [36, -17], [52, 0], [36, 17], [16, 15]]), true)) + line(spline(map(m, [[52, 0], [36, -3], [20, 2]])), 2) + shape(xf('M0 0C2 -14 14 -18 26 -15C20 -8 20 -5 27 0C20 5 20 8 26 15C14 18 2 14 0 0Z', m)); };
if (want('aves-pavao')) {
  let s = circle(665, 245, 200);
  // nuvens estilizadas
  const cloud = (x, y, k) => { const m = mat(x, y, 0, k, Math.abs(k)); return shape(xf('M-10 0C-46 0 -50 -44 -12 -46C-14 -84 40 -98 62 -66C84 -100 146 -92 146 -50C182 -62 208 -22 180 0C170 8 -2 6 -10 0Z', m)) + line(xf('M62 -66C76 -50 66 -28 46 -32C34 -36 38 -50 48 -48', m), 2.4) + line(xf('M146 -50C132 -50 124 -36 132 -28', m), 2.4); };
  s += cloud(25, 385, 1.05) + cloud(-40, 455, .9) + cloud(905, 610, .8) + cloud(940, 960, .8) + cloud(18, 1000, 1);
  const br = (p, w0, w1) => shape(limb(p, p.map((_, i) => lerp(w0, w1, i / (p.length - 1)))));
  s += br([[820, 425], [775, 335], [690, 262], [625, 170], [612, 90]], 24, 9) + br([[700, 268], [775, 205], [820, 110]], 14, 8) + br([[900, 395], [925, 290], [905, 190]], 16, 8);
  s += br([[-30, 665], [130, 632], [290, 614], [470, 590], [640, 520], [800, 430], [1040, 340]], 46, 26);
  // cauda: entre a orla esquerda e a orla direita, em filas de olhos
  const A = sample([[395, 420], [425, 540], [415, 660], [345, 765], [215, 835]], 25), B = sample([[470, 360], [630, 420], [780, 530], [872, 670], [890, 830]], 25);
  const at = (u, v) => { const i = Math.round(u * 100), e = 92 * u * u * (1 - (2 * v - 1) ** 2); return [lerp(A[i][0], B[i][0], v), lerp(A[i][1], B[i][1], v) + e]; };
  const rows = [[.99, 9], [.88, 8], [.775, 8], [.675, 7], [.58, 7], [.485, 6], [.395, 5], [.31, 5], [.235, 4], [.17, 4]];
  rows.forEach(([u, n], j) => { const off = j % 2 ? .5 : 0;
    for (let i = 0; i < n; i++) { const v = n === 1 ? .5 : (i + .5) / n, p = at(u, v), q = at(u - .1, v), a = Math.atan2(p[1] - q[1], p[0] - q[0]), k = lerp(.36, 1, u ** .9);
      s += eyeFeather(p[0], p[1], a, 165 * k, 98 * k, u > .56 ? 3 : u > .3 ? 2 : 1); } });
  // pernas
  for (const [x, y, fx, fy] of [[372, 520, 352, 604], [420, 505, 412, 596]]) {
    s += shape(limb([[x, y], [x - 4, y + 48], [fx, fy]], [22, 13, 11]));
    for (const dx of [-26, -6, 16]) s += shape(blade([fx, fy - 4], [fx + dx, fy + 26 - Math.abs(dx) * .3], 13, dx * -.006, [[0, .7], [.4, 1], [.8, .8]]));
    s += shape(spline([[x - 32, y - 30], [x - 22, y + 14], [x - 2, y + 44], [x + 22, y + 10], [x + 34, y - 30]], true));
  }
  // corpo e pescoço
  const body = [[262, 130], [278, 118], [298, 124], [308, 146], [312, 176], [316, 226], [334, 278], [372, 322], [424, 350], [478, 372], [500, 410], [480, 462], [436, 506], [384, 524], [328, 508], [284, 462], [256, 400], [246, 334], [252, 266], [260, 206], [260, 166]];
  s += inside(spline(body, true), coat([[430, 540], [350, 480], [300, 400], [284, 320], [286, 240], [284, 160]], 0, [58, 24], (u) => lerp(120, 34, Math.min(1, u * 1.5))), { sw: 4 });
  s += wing({ bone: [[412, 346], [372, 344], [338, 372], [334, 420]], tips: [[592, 436], [580, 474], [540, 500], [474, 508]], n: 8, w: [34, 40], bend: [-.1, -.02], rows: [[.66, 7, 40, .3], [.44, 6, 40, .3], [.24, 5, 38, .3]] });
  s += shape(limb([[452, 340], [408, 342], [368, 348], [340, 376], [336, 424]], [10, 22, 28, 28, 16]));
  // poupa, atrás da cabeça
  for (let i = 0; i < 6; i++) { const a = rad(-128 + i * 21), x0 = 283 + i * 2, y0 = 104, x = x0 + Math.cos(a) * 56, y = y0 + Math.sin(a) * 56; s += ink([[x0, y0], [x0 + Math.cos(a + .1) * 28, y0 + Math.sin(a + .1) * 28], [x, y]], 4, { start: .8, end: .6 }) + shape(blade([x, y], [x + Math.cos(a) * 25, y + Math.sin(a) * 25], 18, 0, [[0, .3], [.35, .8], [.7, 1], [.9, .7]])); }
  // cabeça
  s += shape(spline([[238, 118], [252, 100], [276, 94], [299, 106], [311, 134], [306, 160], [284, 170], [258, 164], [244, 150], [238, 134]], true), { sw: 3.6 });
  s += shape('M241 117C222 118 208 128 201 146C212 144 226 146 243 143C247 134 246 124 241 117Z') + line('M205 142C218 136 232 134 243 133', 2.4);
  s += shape(spline([[246, 126], [254, 109], [270, 102], [288, 108], [301, 130], [291, 146], [272, 152], [254, 145]], true), { sw: 2.4 });
  s += shape(spline([[245, 128], [256, 119], [270, 117], [286, 122], [303, 131], [286, 134], [268, 137], [254, 135]], true), { sw: 2.4 });
  s += circle(267, 127, 11.5, { sw: 2.4 }) + circle(266, 127, 6.6, { fill: '#000' });
  // flores, botões e folhas do ramo
  const F = (x, y, a, L, w, b = .12) => foliage([x, y], [x + Math.cos(rad(a)) * L * 1.12, y + Math.sin(rad(a)) * L * 1.12], w * 1.12, b, 2, 2.2);
  s += F(230, 612, -140, 92, 40) + F(250, 640, 70, 90, 40) + F(60, 650, -110, 96, 42) + F(100, 655, 110, 100, 42, -.12) + F(700, 255, -160, 92, 40) + F(745, 285, 8, 110, 42) + F(650, 150, -15, 84, 36) + F(800, 180, 170, 70, 30) + F(925, 310, 150, 84, 36) + F(940, 270, 40, 84, 36) + F(945, 375, 75, 105, 42) + F(790, 370, 175, 80, 34) + F(870, 410, 80, 90, 38);
  s += bud(612, 95, -110, .9) + bud(820, 115, -60, .9) + bud(903, 195, -105, .9) + bud(680, 250, 130, .8);
  s += blossom(180, 632, 56, 10, .85, 2) + blossom(48, 672, 46, 40, .9, 3) + blossom(112, 592, 42, 0, .8, 4);
  s += blossom(735, 262, 56, 20, .9, 5) + blossom(640, 160, 46, 50, .85, 6) + blossom(865, 402, 58, 0, .85, 7) + blossom(790, 330, 44, 30, .9, 8) + blossom(930, 250, 48, 15, .9, 9) + blossom(955, 345, 42, 60, .85, 10) + blossom(812, 165, 38, 5, .85, 11);
  // pétalas a cair
  for (const [x, y, a] of [[150, 780, 30], [70, 840, 110], [110, 180, 60], [180, 260, 150], [955, 700, 40], [960, 830, 120], [440, 120, 20], [470, 250, 100], [60, 90, 10]]) s += shape(xf('M-20 0C-12 -18 14 -20 22 -5L17 0L22 5C14 20 -12 18 -20 0Z', mat(x, y, a, 1, .8)));
  await finish('aves-pavao', page(s, 3), circle(263.6, 124.6, 2.1, { sw: .1 }));
}
// ============================================================ 4. ESCARAVELHO
const smooth = (m, pts, closed = true, o) => (closed ? shape(spline(map(m, pts), true), o) : line(spline(map(m, pts)), o));
const dot = (m, x, y, r, o) => circle(...ap(m, [x, y]), r, o);
/** Gota com n camadas, ponta para -y. */
const gem = (m, x, y, r, n = 2, k = 1.35) => { let s = ''; for (let i = 0; i < n; i++) { const q = r * (1 - i * .36), c = y + i * r * .1; s += shape(xf(`M${f(x)} ${f(c - q * k * 1.25)}C${f(x + q * .5)} ${f(c - q * .8)} ${f(x + q)} ${f(c - q * .3)} ${f(x + q)} ${f(c + q * .2)}C${f(x + q)} ${f(c + q * 1.25)} ${f(x - q)} ${f(c + q * 1.25)} ${f(x - q)} ${f(c + q * .2)}C${f(x - q)} ${f(c - q * .3)} ${f(x - q * .5)} ${f(c - q * .8)} ${f(x)} ${f(c - q * k * 1.25)}Z`, m)); } return s; };
const leafAt = (m, x, y, a, L, w, b = 0, v = 0) => foliage(ap(m, [x, y]), ap(m, [x + Math.cos(rad(a)) * L, y + Math.sin(rad(a)) * L]), w, b, v, 1.7);

function dahlia(x, y, R, rot, tilt, seed) { let s = ''; [[15, 1], [13, .8], [11, .6], [8, .4]].forEach(([n, k], i) => { s += bloom(mat(x, y, rot + i * 11, k, k * tilt), { n, R, w: R * 6.4 / n, form: 'point', core: R * .12, crease: i < 2 ? 1 : 0, seed: seed + i, sw2: 1.7, coreFn: () => '' }); }); return s + smooth(mat(x, y, rot, 1, tilt), ring(R * .17, 10, .06)) + smooth(mat(x, y, rot, 1, tilt), ring(R * .08, 8)); }
function peony(x, y, R, rot, tilt, seed) {
  let s = ''; [[7, 1, .98], [6, .76, 1.05], [5, .53, 1.1]].forEach(([n, k, w], i) => { s += bloom(mat(x, y, rot + i * 29, k, k * tilt), { n, R, w: R * w, r: .07, core: R * .25, crease: i < 2 ? 2 : 1, seed: seed + i, sw2: 1.7, coreFn: () => '' }); });
  const m = mat(x, y, rot, R / 100, R / 100 * tilt);
  s += smooth(m, [[-27, -4], [-14, -26], [12, -27], [28, -8], [24, 17], [2, 28], [-20, 19]]) + smooth(m, [[-15, 16], [-19, -4], [-4, -18], [14, -10], [14, 6], [2, 12], [-5, 2], [3, -4]], false);
  return s;
}
function anemone(x, y, R, rot, tilt, seed, n = 8) {
  return bloom(mat(x, y, rot, 1, tilt), { n, R, w: R * 6.6 / n, r: .02, core: R * .3, crease: 2, seed, sw2: 1.7, coreFn: (m) => {
    let s = smooth(m, ring(R * .34, 24, .05)); const k = Math.max(8, Math.round(R / 7));
    for (let i = 0; i < k; i++) { const a = i / k * TAU; s += circle(...ap(m, [Math.cos(a) * R * .25, Math.sin(a) * R * .25]), R * .035, { fill: '#000', sw: .5 }); }
    return s + smooth(m, ring(R * .16, 10)); } });
}
function daisy(x, y, R, rot, tilt, seed, n = 13) { return bloom(mat(x, y, rot, 1, tilt), { n, R, w: R * 5.6 / n, r: -.02, core: R * .3, crease: 1, seed, sw2: 1.7, coreFn: (m) => smooth(m, ring(R * .31, 12)) + smooth(m, ring(R * .17, 9)) }); }
function berries(x, y, a, k = 1, n = 5) {
  const m = mat(x, y, a, k); let s = '', b = '';
  [[62, -30], [84, -4], [64, 26], [36, 32], [34, -30], [104, 22], [100, -32]].slice(0, n).forEach(([u, v], i) => { s += line(spline(map(m, [[0, 0], [u * .5, v * .25], [u, v]])), 2); const c = ap(m, [u, v]); b += circle(...c, 14.5 * k) + [0, 60, 120].map((g) => line(poly(map(m, [[u + 4 + Math.cos(rad(g)) * 4, v + Math.sin(rad(g)) * 4], [u + 4 - Math.cos(rad(g)) * 4, v - Math.sin(rad(g)) * 4]]), false), 1.5)).join(''); });
  return s + b;
}
function bee(x, y, rot, k = 1) {
  const m = mat(x, y, rot, k), t = mul(m, mat(0, 0, 0, -1, 1)); let s = '';
  for (const q of [m, t]) s += smooth(q, [[6, -6], [30, -2], [48, 14], [44, 27], [28, 24], [10, 8]]) + smooth(q, [[6, -12], [34, -34], [62, -38], [72, -26], [60, -10], [30, -2]]) + smooth(q, [[10, -11], [34, -22], [60, -26]], false, 1.7) + line(spline(map(q, [[5, -34], [12, -46], [22, -50]])), 2.4);
  const ab = spline(map(m, [[0, -2], [17, 6], [20, 24], [13, 44], [0, 54], [-13, 44], [-20, 24], [-17, 6]]), true);
  s += inside(ab, [12, 25, 38].map((u) => line(spline(map(m, [[-24, u - 3], [0, u + 4], [24, u - 3]])))).join(''));
  return s + smooth(m, ring(15, 14, .06).map(([a, b]) => [a, b - 9])) + smooth(m, [[-11, -26], [0, -36], [11, -26], [8, -18], [-8, -18]]) + dot(m, -8, -27, 2.6 * k, { fill: '#000' }) + dot(m, 8, -27, 2.6 * k, { fill: '#000' });
}
function dragonfly(x, y, rot, k = 1) {
  const m = mat(x, y, rot, k); let s = '';
  for (const sx of [-1, 1]) { const q = mul(m, mat(0, 0, 0, sx, 1));
    for (const [p0, p1, w, b] of [[[7, 8], [122, 40], 32, .05], [[7, -8], [132, -34], 30, -.06]]) {
      const P0 = ap(q, p0), P1 = ap(q, p1), B = b * sx, d = blade(P0, P1, w * k, B, [[0, .25], [.25, .7], [.55, .95], [.8, 1], [.94, .66]]), A = axis(P0, P1, B);
      let v = rib(P0, P1, B, 0, 1, 1.7); for (const u of [.28, .46, .63, .8]) { const [ax, ay, a] = A(u), h = w * k * .7; v += line(`M${f(ax - Math.sin(a + .3) * h)} ${f(ay + Math.cos(a + .3) * h)}L${f(ax + Math.sin(a + .3) * h)} ${f(ay - Math.cos(a + .3) * h)}`, 1.7); }
      s += inside(d, v);
    } }
  const tail = [[0, 14], [3, 60], [0, 110], [-8, 158]], S = sample(tail, 8);
  const d = spline(map(m, [[-8, 14], [-6, 60], [-6, 110], [-15, 150], [-10, 166], [0, 160], [6, 110], [9, 60], [8, 14]]), true);
  s += inside(d, [3, 6, 9, 12, 15, 18, 21].map((i) => line(poly(map(m, [[S[i][0] - 16, S[i][1]], [S[i][0] + 16, S[i][1]]]), false))).join(''));
  s += smooth(m, [[0, -22], [13, -14], [15, 4], [9, 20], [0, 24], [-9, 20], [-15, 4], [-13, -14]]) + smooth(m, [[-13, -6], [0, 0], [13, -6]], false, 1.7);
  return s + smooth(m, [[0, -38], [9, -34], [10, -24], [0, -20], [-10, -24], [-9, -34]]) + dot(m, -10, -32, 8.5 * k) + dot(m, 10, -32, 8.5 * k);
}
function moth(x, y, rot, k = 1) {
  const m = mat(x, y, rot, k); let s = '';
  for (const sx of [-1, 1]) { const q = mul(m, mat(0, 0, 0, sx, 1));
    const hind = [[6, 4], [40, 0], [84, 22], [96, 52], [84, 76], [66, 74], [54, 92], [36, 84], [20, 58]], fore = [[6, -20], [36, -52], [84, -76], [124, -78], [138, -66], [126, -44], [122, -20], [106, 6], [84, 18], [44, 12], [6, 6]];
    s += inside(spline(map(q, hind), true), smooth(q, [[104, 34], [76, 50], [48, 66], [24, 74]], false) + [[92, 60, 60, 54], [66, 90, 58, 58]].map(([a, b, c, d]) => line(poly(map(q, [[a, b], [c, d]]), false))).join('') + dot(q, 50, 34, 12 * k) + dot(q, 50, 34, 5.5 * k));
    s += inside(spline(map(q, fore), true), smooth(q, [[108, -90], [104, -56], [98, -26], [78, 30]], false) + smooth(q, [[54, -72], [54, -46], [40, -16], [34, 20]], false) + smooth(q, [[104, -56], [150, -52]], false) + smooth(q, [[98, -26], [140, -20]], false) + dot(q, 77, -36, 14 * k) + dot(q, 77, -36, 7 * k));
    // antenas plumosas
    s += shape(spline(map(q, [[3, -38], [14, -56], [32, -72], [40, -72], [36, -60], [20, -46]]), true)) + smooth(q, [[4, -38], [20, -53], [36, -68]], false, 1.7);
  }
  const ab = spline(map(m, [[0, 0], [11, 14], [12, 40], [6, 62], [0, 68], [-6, 62], [-12, 40], [-11, 14]]), true);
  s += inside(ab, [20, 34, 48].map((u) => line(spline(map(m, [[-15, u - 3], [0, u + 3], [15, u - 3]])))).join(''));
  return s + smooth(m, ring(17, 14, .07).map(([a, b]) => [a * .95, b - 11])) + smooth(m, [[-9, -30], [0, -40], [9, -30], [7, -23], [-7, -23]]) + dot(m, -7, -33, 2.6 * k, { fill: '#000' }) + dot(m, 7, -33, 2.6 * k, { fill: '#000' });
}
function beetle(B) {
  let s = '';
  const M = [mul(B, mat(0, 0, 0, -1, 1)), B], k = Math.hypot(B[0], B[1]);
  for (const q of M) {
    const leg = (p, w) => shape(limb(map(q, p), w.map((v) => v * k)));
    // patas: tarso, tíbia com espinhos, fémur
    const LEGS = [[[104, -72], [160, -108], [192, -162], [208, -234]], [[126, 20], [182, 14], [224, 32], [250, 106]], [[112, 124], [164, 154], [192, 180], [206, 246]]];
    LEGS.forEach(([h, a, knee, ft], i) => {
      const dx = ft[0] - knee[0], dy = ft[1] - knee[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], out = i === 0 ? 1 : -1, n = [-u[1] * out, u[0] * out];
      const tq = (t, o = 0) => [knee[0] + dx * t + n[0] * o, knee[1] + dy * t + n[1] * o];
      let c = ft; const bend = i === 0 ? -.3 : .28;
      const seg = []; for (let j = 0; j < 4; j++) { const an = Math.atan2(u[1], u[0]) + bend * (j + 1) * .5, e = [c[0] + Math.cos(an) * 12.5, c[1] + Math.sin(an) * 12.5]; seg.push([c, e, an]); c = e; }
      const an = seg[3][2]; for (const z of [-.7, .7]) s += ink(map(q, [c, [c[0] + Math.cos(an + z) * 9, c[1] + Math.sin(an + z) * 9], [c[0] + Math.cos(an + z * .3) * 18, c[1] + Math.sin(an + z * .3) * 18]]), 4 * k, { start: .9, end: .1 });
      for (const [p, e] of seg.reverse()) s += shape(blade(ap(q, p), ap(q, e), 11 * k, 0, [[0, .55], [.5, .9], [.85, .95]]));
      s += smooth(q, [tq(0, -7), tq(.3, -7), tq(.7, -9), tq(1.03, -11), tq(1.05, 0), tq(1.06, 15), tq(.93, 9), tq(.78, 17), tq(.68, 8), tq(.52, 15), tq(.42, 7), tq(.1, 7)]);
      s += smooth(q, [tq(.1, 0), tq(.5, 0), tq(.9, 0)], false, 1.7);
      s += leg([h, a, knee], [30, 34, 20]) + leg([[lerp(h[0], a[0], .45), lerp(h[1], a[1], .45)], a, [lerp(a[0], knee[0], .6), lerp(a[1], knee[1], .6)]], [8, 13, 7]);
    });
    // antenas em cotovelo com clava de lâminas
    s += leg([[80, -158], [112, -186], [146, -196]], [8, 7, 7]);
    for (const [a, L] of [[62, 30], [36, 34], [8, 34], [-20, 30]]) s += shape(blade(ap(q, [146, -197]), ap(q, [146 + Math.cos(rad(a)) * L, -197 + Math.sin(rad(a)) * L]), 13 * k, 0, [[0, .4], [.5, .9], [.85, .9]]));
    // mandíbulas
    const jaw = `M34 -170C38 -196 52 -206 60 -226C56 -234 44 -236 34 -244C48 -250 62 -250 72 -254C80 -276 80 -296 72 -314C60 -312 46 -304 32 -304C40 -318 52 -328 60 -338C50 -356 34 -372 12 -384C52 -386 92 -364 110 -326C130 -282 116 -226 94 -164Z`;
    let jl = '';
    for (const y of [-196, -222, -250, -280, -308]) jl += line(poly(map(q, [[40, y + 6], [125, y - 6]]), false));
    s += shape(xf(jaw, q), { sw: 3 }) + inside(xf('M62 -180C82 -214 98 -262 96 -300C94 -324 82 -342 66 -354C94 -342 110 -314 108 -284C106 -246 94 -206 80 -174Z', q), jl);
    s += dot(q, 58, -187, 6 * k);
  }
  const whole = (half) => [...half, ...half.slice().reverse().filter(([x]) => x > .1).map(([x, y]) => [-x, y])];
  // cabeça
  s += smooth(B, whole([[0, -184], [30, -180], [64, -178], [84, -156], [88, -128], [74, -104], [0, -98]]), true, { sw: 3 });
  for (const q of M) { s += smooth(q, [[76, -152], [92, -154], [101, -140], [95, -124], [82, -124]], true) + dot(q, 90, -139, 5.5 * k, { fill: '#000' }); s += gem(mul(q, mat(46, -144, 100)), 0, 0, 13, 2); }
  s += gem(B, 0, -140, 22, 3);
  // élitros
  for (const q of M) {
    const el = 'M0 -20C30 -28 88 -36 116 -20C138 0 145 62 139 112C131 172 98 230 52 252C32 262 12 265 0 262Z', inn = 'M13 -8C40 -15 80 -20 106 -7C124 10 129 64 124 110C116 164 88 214 46 236C32 243 20 246 13 245Z';
    const O = sample([[13, -24], [60, -30], [116, -20], [141, 40], [139, 112], [114, 182], [66, 245], [13, 263]], 4), P = sample([[13, -8], [58, -16], [104, -8], [126, 44], [124, 110], [102, 172], [58, 229], [13, 245]], 4);
    let t = shape(xf(inn, q)); for (let i = 0; i < O.length; i++) t += line(poly(map(q, [O[i], P[i]]), false));
    s += inside(xf(el, q), t, { sw: 3 });
    // ramo ornamental dentro do élitro
    const stem = [[66, 92], [74, 130], [64, 172], [36, 216]];
    s += smooth(q, stem, false);
    for (const [x, y, a, L, w] of [[72, 118, 20, 44, 20], [71, 118, 150, 46, 20], [73, 146, 62, 40, 18], [70, 152, 168, 44, 18], [62, 174, 80, 38, 17], [60, 176, 186, 40, 16]]) s += leafAt(q, x, y, a, L, w * k, 0);
    s += gem(mul(q, mat(36, 214, 205)), 0, 0, 10, 1);
    s += shape(spline(map(mul(q, mat(68, 48)), ring(38, 16, .06)), true)) + bloom(mul(q, mat(68, 48, 10)), { n: 8, R: 32, w: 24, core: 11, crease: 0, seed: 4 }) + dot(q, 68, 48, 5 * k);
    s += gem(mul(q, mat(27, 100, 0)), 0, 0, 10, 2) + dot(q, 27, 30, 7 * k) + dot(q, 26, 6, 5.5 * k) + dot(q, 109, 8, 6.5 * k) + dot(q, 114, 86, 6 * k) + dot(q, 25, 128, 5 * k);
  }
  // pronoto
  const pr = whole([[0, -118], [66, -117], [116, -106], [138, -66], [124, -26], [64, -14], [0, -12]]);
  let t = smooth(B, whole([[0, -106], [62, -105], [106, -95], [124, -66], [112, -37], [62, -27], [0, -25]]));
  for (let i = -4; i <= 4; i++) t += dot(B, i * 22, -36 - Math.abs(i) * .8, 7 * k);
  for (const q of M) { t += gem(mul(q, mat(92, -72, -78)), 0, 0, 14, 2) + leafAt(q, 26, -62, -22, 44, 17 * k) + leafAt(q, 26, -58, 14, 40, 15 * k) + leafAt(q, 16, -76, -48, 30, 13 * k); }
  t += shape(spline(map(B, ring(21, 16, .05).map(([x, y]) => [x, y - 68])), true)) + dot(B, 0, -68, 12.5 * k) + dot(B, 0, -68, 5.5 * k);
  s += inside(spline(map(B, pr), true), t, { sw: 3 });
  // escutelo
  s += smooth(B, [[-18, -14], [0, -17], [18, -14], [12, 6], [0, 22], [-12, 6]], true, { sw: 3 }) + smooth(B, [[-8, -8], [8, -8], [0, 8]]);
  return s;
}
if (want('aves-escaravelho')) {
  const q = rng(41); let s = '';
  s += ellipse(500, 505, 318, 400) + ellipse(500, 505, 302, 384);
  // folhagem de fundo, em coroa
  for (const [e, n, L, w, off] of [[1.26, 24, 118, 50, 0], [1.09, 26, 105, 42, .5]]) for (let i = 0; i < n; i++) {
    const a = (i + off + q.range(-.15, .15)) / n * TAU, x = 500 + Math.cos(a) * 330 * e, y = 500 + Math.sin(a) * 400 * e, d = a * 180 / Math.PI + q.range(-50, 50);
    s += foliage([x, y], [x + Math.cos(rad(d)) * L, y + Math.sin(rad(d)) * L], w * q.range(.9, 1.1), q.range(-.15, .15), 2, 1.7);
  }
  for (let i = 0; i < 14; i++) { const a = (i + .5) / 14 * TAU, x = 500 + Math.cos(a) * 310, y = 505 + Math.sin(a) * 392, d = a * 180 / Math.PI + 180; for (const z of [-46, 46]) s += foliage([x, y], [x + Math.cos(rad(d + z)) * 60, y + Math.sin(rad(d + z)) * 60], 25, z * .003, 0, 1.7); s += circle(x, y, 9); }
  // raminhos nos intervalos entre flores
  for (const [x, y, a, n] of [[96, 236, 120, 2], [44, 44, 20, 1], [150, 400, 75, 2], [205, 400, -80, 1], [150, 640, -30, 2], [800, 400, 95, 2], [830, 660, -150, 2], [955, 262, 40, 1], [958, 965, -140, 1], [40, 962, -40, 1], [240, 962, -20, 2], [590, 948, 20, 2], [770, 962, -30, 2], [60, 732, 60, 2], [945, 748, 110, 2]]) for (let i = n; i >= 0; i--) for (const z of i === n ? [0] : [-1, 1]) {
    const bx = x + Math.cos(rad(a)) * i * 26, by = y + Math.sin(rad(a)) * i * 26, d = rad(a + z * 52); s += foliage([bx, by], [bx + Math.cos(d) * 48, by + Math.sin(d) * 48], 23, z * -.12, 0, 1.7);
  }
  s += berries(262, 214, -60, 1, 5) + berries(735, 170, 130, 1, 5) + berries(900, 560, 60, 1, 5) + berries(95, 420, 200, 1, 5);
  s += daisy(335, 100, 70, 5, .95, 3) + daisy(716, 100, 66, 15, .95, 7) + anemone(98, 328, 70, 10, .9, 4, 7) + anemone(908, 322, 72, 0, .92, 5, 7) + daisy(96, 662, 68, 8, .9, 6) + daisy(906, 666, 68, 0, .95, 8) + anemone(348, 922, 62, 12, .9, 9, 7) + daisy(680, 916, 62, 4, .9, 10);
  s += peony(156, 158, 126, 8, .95, 11) + dahlia(852, 852, 126, 4, .95, 12) + peony(154, 842, 122, 40, .95, 13) + anemone(856, 152, 114, 12, .94, 14);
  s += moth(520, 106, 5, .82) + moth(515, 896, -7, .8) + dragonfly(128, 486, 20, .76) + dragonfly(878, 470, -18, .76);
  s += bee(226, 290, 130, .72) + bee(778, 262, -140, .72) + bee(812, 716, 60, .72) + bee(198, 752, -50, .72);
  // descobertas escondidas: joaninhas
  const lady = (x, y, a, k) => { const m = mat(x, y, a, k); let t = smooth(m, [[-9, -13], [0, -22], [9, -13]]) + circle(...ap(m, [0, 0]), 17 * k) + line(poly(map(m, [[0, -17], [0, 17]]), false)); for (const [u, v] of [[-8, -5], [8, -5], [-7, 7], [7, 7]]) t += dot(m, u, v, 2.8 * k, { fill: '#000' }); return t; };
  s += lady(200, 604, 20, 1) + lady(930, 238, -50, .95);
  s += beetle(mat(500, 556, -5, .98));
  const frame = (o, r) => `M${o + r} ${o}L${1000 - o - r} ${o}Q${1000 - o} ${o} ${1000 - o} ${o + r}L${1000 - o} ${1000 - o - r}Q${1000 - o} ${1000 - o} ${1000 - o - r} ${1000 - o}L${o + r} ${1000 - o}Q${o} ${1000 - o} ${o} ${1000 - o - r}L${o} ${o + r}Q${o} ${o} ${o + r} ${o}Z`;
  s = shape(frame(10, 34), { sw: 3 }) + inside(frame(24, 24), s, { sw: 3 });
  await finish('aves-escaravelho', page(s, 2.3));
}
await browser?.close();
