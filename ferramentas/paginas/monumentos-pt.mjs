// Tema MONUMENTOS DE PORTUGAL: Évora (1), Guimarães (2), Belém (3), Pena (4).
// Uso: node ferramentas/paginas/monumentos-pt.mjs [evora|guimaraes|belem|pena ...]   (sem argumentos gera todas)
// Cada edifício é modelado em metros e projetado por uma câmara; a paisagem é desenhada em coordenadas da página.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TAU, f, lerp, rng, spline, poly, sample, shape, line, circle, ellipse, inside, flower, page, save } from '../kit.mjs';

// =====================================================================================
// Câmara e sólidos
// =====================================================================================
let K = null; // { x, y, z, yaw, F, u, v }  (u, v = ponto de fuga e horizonte na página)
const cam = (o) => { const c = Math.cos(o.yaw ?? 0), s = Math.sin(o.yaw ?? 0); K = { ...o, c, s }; };
const depth = (X, Z) => (X - K.x) * K.s + (Z - K.z) * K.c;
const P = (X, Y, Z) => { const a = (X - K.x) * K.c - (Z - K.z) * K.s, b = depth(X, Z); return [K.u + K.F * a / b, K.v - K.F * (Y - K.y) / b]; };
const area = (q) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const pp = (q, o) => shape(poly(q), o), ln = (q, sw) => line(poly(q, false), sw);

/** Plano vertical de p0 a p1 (esquerda -> direita, visto de fora), base em y0. W(u, v, saliência) -> ponto na página. */
function wall(p0, p1, y0 = 0) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dx = (p1[0] - p0[0]) / L, dz = (p1[1] - p0[1]) / L;
  const W = (u, v, o = 0) => P(p0[0] + dx * u + dz * o, y0 + v, p0[1] + dz * u - dx * o);
  W.L = L; W.at = (u, o = 0) => [p0[0] + dx * u + dz * o, p0[1] + dz * u - dx * o];
  W.vis = () => dz * (K.x - p0[0]) - dx * (K.z - p0[1]) > 0;
  W.q = (a, b, c, d, o = 0) => [W(a, b, o), W(c, b, o), W(c, d, o), W(a, d, o)];
  W.arc = (cu, cv, ru, rv, a0, a1, o = 0, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return W(cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, o); });
  W.arch = (u, v, w, h, o = 0, e = 0, flat = 1) => [W(u - w / 2 - e, v, o), W(u + w / 2 + e, v, o), ...W.arc(u, v + h - w / 2 * flat, w / 2 + e, w / 2 * flat + e, 0, Math.PI, o)];
  return W;
}
/** Extrusão: perfil (u, v) no plano W, entre a saliência o1 (atrás) e o0 (à frente). Só desenha as faces visíveis e legíveis. */
function prism(W, prof, o0, o1, o = {}) {
  const F = prof.map(([u, v]) => W(u, v, o0)), B = prof.map(([u, v]) => W(u, v, o1)), sg = Math.sign(area(prof)) * -1, min = o.min ?? 30; let s = '';
  for (let i = 0; i < F.length; i++) { const j = (i + 1) % F.length, q = [F[i], B[i], B[j], F[j]], a = area(q) * sg; if (a > min) s += pp(q); }
  return s + pp(F);
}
/** Quatro paredes de uma caixa em planta; devolve só as visíveis, da mais distante para a mais próxima. */
function faces(fr, x0, z0, x1, z1, y0 = 0) {
  const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((p) => fr(...p));
  return [0, 1, 2, 3].map((i) => { const W = wall(c[i], c[(i + 1) % 4], y0); W.side = i; const m = W.at(W.L / 2); W.d = depth(...m); return W; }).filter((W) => W.vis()).sort((a, b) => b.d - a.d);
}
/** Referencial rodado em planta. */
const frame = (ox, oz, a) => (x, z) => [ox + x * Math.cos(a) + z * Math.sin(a), oz - x * Math.sin(a) + z * Math.cos(a)];
/** Sólido de revolução: perfil [[raio, y], ...] de baixo para cima. gores = divisões verticais em faixas indicadas por seg. */
function rev([cx, cz], prof, o = {}) {
  const ph = Math.atan2(K.z - cz, K.x - cx), n = o.n ?? 16, h = Math.PI / 2 - .02;
  const pt = (r, y, a) => P(cx + r * Math.cos(a), y, cz + r * Math.sin(a));
  const ring = (r, y) => Array.from({ length: n + 1 }, (_, i) => pt(r, y, ph + lerp(h, -h, i / n)));
  const bands = [];
  for (let i = 0; i < prof.length - 1; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (pt(r1, y1, ph)[1] >= pt(r0, y0, ph)[1] - .4) continue; bands.push({ i, y: (y0 + y1) / 2, r0, y0, r1, y1 }); }
  bands.sort((a, b) => (a.y > K.y && b.y > K.y) ? b.y - a.y : a.y - b.y);
  return bands.map((b) => pp([...ring(b.r0, b.y0), ...ring(b.r1, b.y1).reverse()]) + (o.deco?.(b.i, (r, y, t) => pt(r, y, ph + t), b) ?? '')).join('');
}
/** Cúpula: perfil suave de meridianos, com n gomos visíveis. prof = [[raio, y], ...]. */
function dome([cx, cz], prof, n, o = {}) {
  const ph = Math.atan2(K.z - cz, K.x - cx), sm = sample(prof, 6), pt = (r, y, a) => P(cx + r * Math.cos(a), y, cz + r * Math.sin(a));
  const mer = (a) => sm.map(([r, y]) => pt(Math.max(0, r), y, ph + a)), h = Math.PI / 2 - .02, [r0, y0] = prof[0];
  const base = Array.from({ length: 17 }, (_, i) => pt(r0, y0, ph + lerp(h, -h, i / 16)));
  let s = pp([...base, ...mer(-h), ...mer(h).reverse()]);
  for (let i = 1; i < n; i++) s += ln(mer(lerp(h, -h, i / n) + (o.off ?? 0)), o.sw);
  return s;
}
/** Ameias ao longo do topo de W. shp(w, h) devolve o perfil. o: { a, b, w, g, h, t } em metros. */
const PENT = (w, h) => [[0, 0], [w, 0], [w, h * .62], [w / 2, h], [0, h * .62]];
const SQUARE = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
function merlons(W, H, o) {
  const { a = 0, b = W.L, w, g, h, t = .6, shp = PENT, out = 0 } = o, n = Math.max(2, Math.round((b - a + g) / (w + g))), st = (b - a - w) / (n - 1), list = [];
  for (let i = 0; i < n; i++) list.push(a + i * st);
  const near = depth(...W.at(a)) < depth(...W.at(b)); if (near) list.reverse(); // do mais distante para o mais próximo
  return list.map((u) => prism(W, shp(w, h).map(([x, y]) => [u + x, H + y]), out, out - t, { min: o.min ?? 40 }) + (o.deco ? o.deco(u, W) : '')).join('');
}

// =====================================================================================
// Natureza
// =====================================================================================
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
const union = (ds, sw) => ds.map((d) => `<path d="${d}" fill="#000" stroke-width="${sw * 2}"/>`).join('') + ds.map((d) => `<path d="${d}" fill="#fff" stroke="none"/>`).join('');
/** Como place(), mas mantém a espessura do traço sw depois da escala. */
const put = (body, x, y, k, sw, rot = 0, m = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(k * 100) / 100 * m} ${f(k * 100) / 100})" stroke-width="${f(sw / k)}">${body}</g>`;
/** Passos de comprimento ~b ao longo de uma polilinha. */
function walk(s, b, r, j = .3) {
  const L = [0]; for (let i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  const T = L.at(-1), cuts = [0]; while (cuts.at(-1) < T) cuts.push(cuts.at(-1) + b * r.range(1 - j, 1 + j)); const k = T / cuts.at(-1), out = []; let i = 0;
  for (const c of cuts) { const t = c * k; while (i < L.length - 2 && L[i + 1] < t) i++; const u = (t - L[i]) / Math.max(1e-6, L[i + 1] - L[i]); out.push([lerp(s[i][0], s[i + 1][0], u), lerp(s[i][1], s[i + 1][1], u)]); }
  return out;
}
/** Contorno de folhagem: lóbulos redondos e irregulares sobre uma curva (sentido horário na página = para fora). */
const lobes = (q, r, k = .62) => q.slice(1).map((p, i) => { const c = Math.hypot(p[0] - q[i][0], p[1] - q[i][1]), R = c * r.range(k - .06, k + .1); return `A${f(R)} ${f(R)} 0 0 1 ${f(p[0])} ${f(p[1])}`; }).join('');
/** Massa de folhagem. b = tamanho dos lóbulos; marks = nº de pequenos arcos de folhas no interior. */
function clump(x, y, rx, ry, b, r, marks = 2, sw) {
  const n = 9, ph = r.range(0, 1), pts = Array.from({ length: n }, (_, i) => { const a = (i + ph) / n * TAU, k = r.range(.88, 1.1); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });
  const q = walk(sample(pts, 10, true).concat([[...pts[0], 0]]), b, r);
  let s = shape(`M${f(q[0][0])} ${f(q[0][1])}${lobes(q, r)}Z`);
  for (let i = 0; i < marks; i++) { // pequenos festões que sugerem ramos
    const a = r.range(-.4, .4) + (i / Math.max(1, marks - 1) - .5) * 1.7 - 1.2, R = r.range(.35, .6), cx = x + Math.cos(a) * rx * R, cy = y + Math.sin(a) * ry * R + ry * .15, w = b * 1.5;
    s += line(`M${f(cx - w / 2)} ${f(cy + b * .15)}q${f(w * .22)} ${f(-b * .55)} ${f(w * .5)} ${f(-b * .1)}q${f(w * .28)} ${f(-b * .4)} ${f(w * .5)} ${f(b * .15)}`, sw);
  }
  return s;
}
/** Árvore de copa larga: tronco com pernadas e massas sobrepostas. h = altura, w = largura. list = [[dx, dy, rx, ry], ...] em frações. */
function tree(x, y, h, w, b, r, o = {}) {
  const t = o.t ?? w * .07, L = o.lean ?? 0, X = (u, v) => `${f(x + u * w + L * v)} ${f(y - v * h)}`;
  const Q = (u, v, e) => [x + u * w + L * v + (e ?? 0), y - v * h];
  let s = shape(spline([[x - t * 2.3, y + 5], [x - t * 1.05, y - h * .05], Q(-.03, .2, -t * .55), Q(-.09, .36, -t * .5), Q(-.24, .56), Q(-.17, .58), Q(-.05, .42), Q(.02, .6), Q(.09, .6), Q(.05, .4), Q(.22, .54), Q(.27, .5), Q(.08, .32, t * .5), Q(.02, .18, t * .7), [x + t * 1.1, y - h * .05], [x + t * 2.6, y + 6], [x + t * .5, y], [x - t * .6, y + 7]], true, .8)) + line(`M${f(x - t * .1)} ${f(y - h * .06)}Q${f(x - t * .4)} ${f(y - h * .14)} ${Q(0, .24).map(f)}`, o.msw);
  const def = [[-.02, .84, .27, .16], [-.27, .68, .22, .15], [.27, .7, .22, .16], [-.13, .57, .2, .12], [.13, .55, .22, .13]];
  for (const [u, v, a, c] of o.list ?? def) s += clump(x + u * w + L * v, y - v * h, a * w, c * h, b, r, o.marks ?? 2, o.msw);
  return s;
}
/** Conífera irregular de ramos descaídos. */
function pine(x, y, H, W, n, r, o = {}) {
  const tw = W * .06, y0 = y - H * .08, top = y - H; let s = shape(`M${f(x - tw)} ${f(y - H * .2)}L${f(x - tw * 1.6)} ${f(y + 3)}Q${f(x)} ${f(y + 7)} ${f(x + tw * 1.6)} ${f(y + 3)}L${f(x + tw)} ${f(y - H * .2)}Z`);
  const ys = Array.from({ length: n + 1 }, (_, i) => lerp(y0, top, 1 - Math.pow(1 - i / n, 1.18)));
  for (let i = 0; i < n; i++) {
    const t = i / n, yb = ys[i], ya = i >= n - 1 ? top : lerp(ys[i + 1], ys[Math.min(n, i + 2)], .55), h = yb - ya, w = W / 2 * (Math.pow(1 - t, .9) + .07), wl = w * r.range(.85, 1.1), wr = w * r.range(.85, 1.1), k = Math.max(3, Math.round((o.lobes ?? 5) * (1 - t * .55)));
    let d = `M${f(x)} ${f(ya)}C${f(x - w * .1)} ${f(ya + h * .4)} ${f(x - w * .4)} ${f(yb - h * .42)} ${f(x - wl)} ${f(yb - h * .1)}`, px = x - wl, py = yb - h * .1;
    for (let j = 1; j <= k; j++) { const u = j / k + (j < k ? r.range(-.16, .16) / k : 0), X = lerp(x - wl, x + wr, u), Y = yb - h * .1 + Math.sin(u * Math.PI) * h * .18; d += `Q${f(lerp(px, X, .35))} ${f(Math.max(py, Y) + h * .06)} ${f(lerp(px, X, .55))} ${f(lerp(py, Y, .5) - h * .09)}Q${f(lerp(px, X, .8))} ${f(Y + h * .05)} ${f(X)} ${f(Y)}`; px = X; py = Y; }
    s += shape(d + `C${f(x + w * .4)} ${f(yb - h * .42)} ${f(x + w * .1)} ${f(ya + h * .4)} ${f(x)} ${f(ya)}Z`);
  }
  return s;
}
/** Conífera estreita (cipreste, sequoia): chama de silhueta recortada com tufos sobrepostos. */
function conifer(x, y, H, W, r, sw = 3) {
  let s = shape(`M${f(x - W * .07)} ${f(y - H * .12)}L${f(x - W * .12)} ${f(y + 3)}Q${f(x)} ${f(y + 8)} ${f(x + W * .12)} ${f(y + 3)}L${f(x + W * .07)} ${f(y - H * .12)}Z`);
  const wd = (t) => W * .5 * Math.sin(Math.pow(1 - t, .8) * Math.PI * .62) * (1 + .08 * Math.sin(t * 19)), n = Math.round(H / 34);
  for (let i = 0; i < n; i++) { // tufos de baixo para cima, alternados
    const t = i / n, yb = lerp(y - H * .06, y - H * .86, t), w = wd(t * .95), h = H / n * 2.1, k = i % 2 ? 1 : -1;
    const tuftD = (cx, ww, hh, l) => { const A = [cx - ww, yb], B = [cx + ww, yb + hh * .04]; return shape(`M${f(cx + l)} ${f(yb - hh)}C${f(cx - ww * .3 + l * .5)} ${f(yb - hh * .7)} ${f(cx - ww * .9)} ${f(yb - hh * .4)} ${f(A[0])} ${f(A[1])}Q${f(cx - ww * .72)} ${f(yb + hh * .14)} ${f(cx - ww * .42)} ${f(yb + hh * .02)}Q${f(cx - ww * .2)} ${f(yb + hh * .22)} ${f(cx + ww * .08)} ${f(yb + hh * .06)}Q${f(cx + ww * .34)} ${f(yb + hh * .22)} ${f(cx + ww * .52)} ${f(yb + hh * .03)}Q${f(cx + ww * .8)} ${f(yb + hh * .16)} ${f(B[0])} ${f(B[1])}C${f(cx + ww * .8)} ${f(yb - hh * .4)} ${f(cx + ww * .3 + l * .5)} ${f(yb - hh * .7)} ${f(cx + l)} ${f(yb - hh)}Z`); };
    s += tuftD(x + k * w * .12, w * r.range(.94, 1.06), h * r.range(.95, 1.1), r.range(-3, 3));
    if (i < n - 1) s += line(`M${f(x + k * w * .25)} ${f(yb - h * .42)}Q${f(x + k * w * .4)} ${f(yb - h * .26)} ${f(x + k * w * .42)} ${f(yb - h * .1)}`, sw);
  }
  return s;
}
/** Penedo granítico: silhueta irregular, base assente no chão e facetas fechadas. */
function boulder(x, y, w, h, r, sw, o = {}) {
  const j = (k = .05) => r.range(-k, k), m = o.m ?? 1, T = (a, b) => [x + a * w * m, y + b * h];
  const o1 = [[-.5, .02], [-.53 + j(), -.26 + j()], [-.42 + j(), -.62 + j()], [-.2 + j(), -.9 + j()], [.04 + j(), -1], [.26 + j(), -.8 + j()], [.4 + j(), -.5 + j()], [.52, -.2 + j()], [.5, .02]].map((p) => T(...p));
  const d = spline(o1, false, .6) + `Q${T(.28, .1).map(f)} ${T(.1, .05).map(f)}Q${T(-.2, .12).map(f)} ${T(-.5, .02).map(f)}Z`;
  if (o.plain) return shape(d);
  const c = T(.02 + j(.08), -.5 + j(.08));
  return inside(d, ln([T(-.2, -.95), T(-.12, -.7), c, T(.1, -.2), T(.06, .1)], sw) + ln([c, T(.24, -.56), T(.6, -.42)], sw) + (w > 130 ? ln([T(-.55, -.3), T(-.3, -.36), T(-.12, -.7)], sw) : ''));
}
/** Nuvem: lóbulos numa base quase plana. L = [[u, v, r], ...] em frações. */
function cloud(x, y, w, h, L, sw, arcs = []) {
  const a = L[0], b = L.at(-1), ds = L.map((l) => disc(x + l[0] * w, y - Math.max(l[1], l[2] + .04) * h - (l === a || l === b ? -.04 * h : 0), l[2] * h));
  ds.push(poly([...L.map((l) => [x + l[0] * w, y - Math.max(l[1], l[2]) * h - h * .13]), [x + b[0] * w, y], [x + a[0] * w, y]]));
  let s = union(ds, sw);
  for (const [u, v, q, a0, a1] of arcs) { const X = x + u * w, Y = y - v * h, R = q * h; s += line(`M${f(X + Math.cos(a0) * R)} ${f(Y + Math.sin(a0) * R)}A${f(R)} ${f(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(X + Math.cos(a1) * R)} ${f(Y + Math.sin(a1) * R)}`, sw * .75); }
  return s;
}
const CL1 = [[-.46, 0, .28], [-.2, .5, .42], [.12, .62, .48], [.43, 0, .3]], CL2 = [[-.47, 0, .22], [-.27, .42, .36], [-.02, .62, .44], [.25, .4, .36], [.46, 0, .22]];
const AR = [[.12, .56, .28, 2.7, 6.0]], AR2 = [[-.02, .56, .26, 2.7, 5.9]];
/** Tufo de erva com lâminas curvas. */
const tuft = (x, y, k, sw, m = 1) => put(shape('M-26 6C-32 -14 -42 -24 -52 -30C-34 -28 -24 -20 -17 -8C-20 -28 -20 -42 -12 -58C-4 -40 0 -26 0 -10C6 -26 16 -34 30 -40C24 -24 20 -10 22 6Q-2 12 -26 6Z') + line('M-17 -8Q-15 -5 -14 -3M0 -10Q1 -6 3 -3'), x, y, k, sw, 0, m);

// =====================================================================================
// 1. ÉVORA
// =====================================================================================
/** Cegonha-branca em voo, vista de lado e de baixo. */
const stork = (x, y, k, sw, rot = 0, m = 1) => put(
  shape('M20 -8C34 -44 66 -74 118 -84C112 -74 116 -70 124 -66C112 -62 110 -56 114 -50C102 -48 98 -42 100 -34C86 -34 66 -14 44 4Z') + shape('M118 -84C112 -74 116 -70 124 -66C112 -62 110 -56 114 -50C102 -48 98 -42 100 -34C92 -34 82 -29 72 -22C86 -42 100 -66 118 -84Z', { fill: '#000' }) +
  shape('M-34 8C-64 16 -96 22 -130 20L-132 34C-94 38 -58 34 -30 24Z') +
  shape('M-46 10C-26 -8 14 -14 44 -8C66 -4 82 -12 100 -12C112 -12 118 -4 114 2C100 6 84 6 66 12C40 24 -10 26 -46 10Z') +
  shape('M111 -11L176 4L110 9Z') + `<circle cx="104" cy="-4" r="3" fill="#000" stroke="none"/>` +
  shape('M16 0C-8 -40 -48 -76 -104 -84C-96 -76 -98 -70 -104 -66C-94 -62 -92 -56 -94 -48C-82 -46 -78 -40 -78 -32C-60 -32 -34 -4 -16 12C-2 16 14 10 16 0Z') + shape('M-104 -84C-96 -76 -98 -70 -104 -66C-94 -62 -92 -56 -94 -48C-82 -46 -78 -40 -78 -32C-68 -32 -57 -25 -46 -16C-62 -40 -84 -64 -104 -84Z', { fill: '#000' }), x, y, k, sw, rot, m);
/** Papoila de frente: quatro pétalas amarrotadas, cápsula e estames. */
const poppy = (x, y, k, sw, rot = 0) => put(
  [[8, 1], [188, 1.04], [98, 1.06], [278, 1]].map(([a, q]) => `<g transform="rotate(${a}) scale(${q})">${shape('M-7 -8C-30 -20 -52 -40 -40 -60C-32 -70 -22 -62 -16 -66C-8 -74 4 -72 10 -66C18 -70 32 -68 40 -56C48 -38 28 -18 7 -8Z') + line('M-9 -30Q-14 -42 -20 -50M8 -30Q10 -40 16 -50', 3.4)}</g>`).join('') +
  circle(0, 0, 13) + Array.from({ length: 9 }, (_, i) => circle(20 * Math.cos(i / 9 * TAU), 20 * Math.sin(i / 9 * TAU), 2.6, { fill: '#000' })).join(''), x, y, k, sw, rot);
function evora() {
  const SW = 5.5, S = 2.92, PY = 3.5, R = .6, CT = 11.6; // S = entre-eixos, PY = topo do pódio, CT = topo do capitel
  cam({ x: -8, y: 3.62, z: -27, yaw: .27, F: 1235, u: 247, v: 668 });
  const col = (x, z, o = {}) => {
    const c = [x, z], cp = (r0, y, t) => { const ph = Math.atan2(K.z - z, K.x - x); return P(x + r0 * Math.cos(ph - t), y, z + r0 * Math.sin(ph - t)); };
    const b = PY + .6, e = o.bare ? 10.1 : 10.15, h = Math.PI / 2 - .03;
    let s = (o.far ? '' : rev(c, [[R * 1.5, PY], [R * 1.42, PY + .3], [R * 1.05, b]].filter((_, i) => i !== 1))) + rev(c, [[R, o.far ? PY : b], [R * .85, e]]);
    if (!o.far) for (const [t, y0, y1] of [[.72, .5, .3], [.0, .9, .3], [-.72, .5, .9]]) { // caneluras: traços soltos, sem fechar regiões
      const y = [b + y0, e - y1], g = lerp(y[0], y[1], .56 + t * .2); s += ln([cp(R, y[0], t), cp(R * .93, g - .22, t)], 4) + ln([cp(R * .93, g + .22, t), cp(R * .86, y[1], t)], 4); }
    if (o.bare) return s;
    const L = cp(R * .86, e, h), Q = cp(R * .86, e, -h), A = cp(R * 1.5, CT - .34, h), B = cp(R * 1.5, CT - .34, -h), A2 = o.far ? cp(R * 1.62, CT, h) : P(x - .98, CT, z - .5), B2 = o.far ? cp(R * 1.62, CT, -h) : P(x + .98, CT, z - .5), w = Q[0] - L[0], H = L[1] - A[1], mx = (L[0] + Q[0]) / 2, my = (L[1] + Q[1]) / 2;
    if (o.far) { const D = cp(R, PY, h), E = cp(R, PY, -h), at = (t) => [lerp(L[0], Q[0], t), lerp(L[1], Q[1], t)]; return pp([D, E, Q, B, B2, A2, A, L]) + ln([at(.2), at(.7)], 4); }
    // capitel coríntio: volutas aos cantos, duas folhas de acanto de lado e uma à frente
    const G = (u, v) => `${f(mx + u * w)} ${f(my - v * H)}`;
    s += shape(`M${G(-.5, 0)}C${G(-.64, .2)} ${G(-.6, .42)} ${G(-.72, .52)}C${G(-.98, .5)} ${G(-1.02, .86)} ${f(A2[0] + 3)} ${f(A2[1] + H * .24)}L${f(A2[0])} ${f(A2[1])}L${f(B2[0])} ${f(B2[1])}L${f(B2[0] - 3)} ${f(B2[1] + H * .24)}C${G(1.02, .86)} ${G(.98, .5)} ${G(.72, .52)}C${G(.6, .42)} ${G(.64, .2)} ${G(.5, 0)}Z`);
    s += line(`M${f(A2[0] + 12)} ${f(A2[1] + H * .27)}L${f(B2[0] - 12)} ${f(B2[1] + H * .27)}M${G(-.7, .68)}Q${G(-.84, .66)} ${G(-.82, .8)}M${G(.7, .68)}Q${G(.84, .66)} ${G(.82, .8)}`, 4);
    s += shape(`M${G(-.26, 0)}C${G(-.5, .06)} ${G(-.52, .22)} ${G(-.4, .3)}C${G(-.52, .4)} ${G(-.44, .54)} ${G(-.28, .54)}C${G(-.32, .7)} ${G(-.14, .82)} ${G(0, .82)}C${G(.14, .82)} ${G(.32, .7)} ${G(.28, .54)}C${G(.44, .54)} ${G(.52, .4)} ${G(.4, .3)}C${G(.52, .22)} ${G(.5, .06)} ${G(.26, 0)}Z`) + line(`M${G(0, .1)}L${G(0, .56)}`, 4);
    return s;
  };
  // ---------- fundo ----------
  let bg = circle(838, 176, 72);
  bg += cloud(214, 214, 262, 100, CL2, SW, AR2);
    bg += tree(906, 742, 330, 260, 38, rng(3), { marks: 1, msw: 4, t: 15, list: [[.0, .82, .34, .2], [.06, .56, .4, .17]] });
  bg += tree(92, 742, 280, 220, 36, rng(6), { marks: 1, msw: 4, t: 13, list: [[-.04, .8, .32, .19], [.1, .57, .3, .17]] });
  // ---------- chão e pódio ----------
  let fg = shape(spline([[0, 742], [300, 736], [700, 738], [1000, 730]]) + 'V1000H0Z', { sw: 5 });
  const PX0 = -1.35, PX1 = 5 * S + 1.35, PZ0 = -1.35, PZ1 = 22;
  const N = wall([PX0, PZ0], [PX1, PZ0], 0), E = wall([PX0, PZ1], [PX0, PZ0], 0);
  const pod = (W, c0, c1) => pp(W.q(0, -.3, W.L, PY - .55)) + ln([W(0, 1.75), W(W.L, 1.75)]) + c0.map((u) => ln([W(u, .55), W(u, 1.75)])).join('') + c1.map((u) => ln([W(u, 1.75), W(u, PY - .55)])).join('') +
    pp([[-.15, -.4], [W.L + .15, -.4], [W.L + .15, .55], [-.15, .55]].map(([u, v]) => W(u, v, .15))) + pp([[-.1, PY - .6], [W.L + .1, PY - .6], [W.L + .3, PY], [-.3, PY]].map(([u, v]) => W(u, v, v > PY - .3 ? .3 : .1)));
  fg += pod(E, [], []) + pod(N, [], []);
  // ---------- colunas ----------
  let t = '';
  for (const k of [4, 3, 2, 1]) t += col(0, k * S, { far: true });
  { const W = wall([0, 4 * S + .7], [0, -.6], CT); t += pp(W.q(0, 0, W.L, .85, .45)); }
  for (const k of [5, 4, 3, 2, 1, 0]) t += col(k * S, 0);
  { const W = wall([-.6, 0], [5 * S + .65, 0], CT), L = W.L, bl = (l) => pp(l.map(([u, v]) => W(u, v, .42)));
    t += bl([[.05, .8], [.05, 1.75], [1.2, 1.86], [2.9, 1.7], [4.4, 1.78], [4.6, .8]]) + bl([[6.9, .8], [7.05, 1.5], [8, 1.66], [9.1, 1.52], [9.3, .8]]) + bl([[11.7, .8], [11.9, 1.62], [13.6, 1.76], [L - .1, 1.64], [L - .05, .8]]);
    t += pp([W(0, 0, .5), W(L, 0, .5), W(L, .84, .5), W(L * .62, .8, .5), W(L * .3, .87, .5), W(0, .84, .5)]);
    for (const u of [.345, .66]) t += ln([W(L * u, .16, .5), W(L * u, .66, .5)], 4); }
  // ---------- primeiro plano: tambor de coluna caído, erva e papoilas ----------
  let n = [[470, 868, 40], [560, 902, 34], [606, 860, 26], [388, 906, 26]].map(([x, y, w]) => line(`M${x - w} ${y + 3}Q${x} ${y - 9} ${x + w} ${y + 2}`, 4)).join(''); // calçada e terra batida
  const drum = put(shape('M0 -52L158 -50C186 -44 186 44 158 50L0 52Z') + ellipse(0, 0, 32, 52) + line('M58 -30H118M74 -4H146M52 24H104', 4), 668, 884, 1, SW, 9);
  n += drum + '' + tuft(886, 950, .96, SW, -1);
  n += poppy(268, 872, .92, SW, 6) + poppy(146, 858, 1.12, SW, -8);
  save('monumentos-evora', page(inside(rrect(38, 38, 924, 924, 44), bg + fg + t + n, { sw: 7 }) + stork(560, 164, .92, SW, -4), SW));
}

// =====================================================================================
// 2. GUIMARÃES
// =====================================================================================
/** Grupos soltos de silhares: [[u, v, larg, alt], ...] em metros. */
const stones = (W, l, sw) => l.map(([u, v, w, h]) => pp(W.q(u, v, u + w, v + h), { sw })).join('');
/** Bandeira de Portugal ao vento (armas simplificadas). */
const flag = (x, y, k, sw) => put(shape('M-4 0V-150Q0 -156 4 -150V0Z') + shape('M4 -146C30 -160 52 -134 78 -140C100 -146 112 -152 130 -146C124 -122 126 -104 132 -84C110 -92 98 -82 78 -78C50 -72 30 -96 4 -84Z') + line('M52 -141C48 -120 50 -100 54 -80') + circle(53, -111, 24) + shape('M41 -124H65V-108Q64 -96 53 -91Q42 -96 41 -108Z'), x, y, k, sw);
function guimaraes() {
  const SW = 4, r = rng(19);
  cam({ x: 0, y: -6, z: -84, yaw: 0, F: 1585, u: 505, v: 836 });
  const fr = frame(0, 0, .47);
  const mer = { w: 1.05, g: .95, h: 2, t: .8, min: 200 };
  /** Torre quadrada com ameias pentagonais. */
  const tower = (x, z, w, d, h, o = {}) => {
    let s = ''; const F = faces(fr, x, z, x + w, z + d, o.y0 ?? -2), H = h - (o.y0 ?? -2);
    for (const W of F) s += pp(W.q(0, 0, W.L, H));
    // ameias do fundo, vistas por cima do parapeito
    for (const W of F) { s += merlons(W, H, { ...mer, ...o.m }); s += ln([W(.25, H - 1.1), W(W.L - .25, H - 1.1)], 3); s += o.det?.(W, H) ?? ''; }
    return s;
  };
  const curtain = (a, b, h, o = {}) => { const W = wall(fr(...a), fr(...b), -2.5), H = h + 2.5; return W.vis() ? pp(W.q(0, 0, W.L, H)) + merlons(W, H, { ...mer, ...o.m }) + ln([W(.3, H - .9), W(W.L - .3, H - .9)], 3) + (o.det?.(W, H) ?? '') : ''; };
  const slit = (W, u, v) => pp(W.q(u - .22, v, u + .22, v + 1.7), { fill: '#000' });
  let bg = '';
  bg += circle(858, 214, 60);
  bg += cloud(846, 326, 226, 82, CL2, SW, AR2) + cloud(214, 392, 196, 74, CL1, SW, AR);
  bg += shape(spline([[0, 640], [120, 600], [240, 628], [420, 580], [620, 610], [800, 570], [1000, 612]]) + 'V1000H0Z');
  let c = '';
  // torres do lado de lá
  c += tower(-15, 26, 6, 6, 14.5) + tower(14, 25, 6, 6, 14.5);
  c += curtain([-10, 27], [15, 28], 9);
  // torre de menagem
  { const [kx, ky] = P(...(([a, b]) => [a, 27, b])(fr(-6, 20))); c += shape(`M${f(kx - 3.5)} ${f(ky)}V${f(ky - 70)}H${f(kx + 3.5)}V${f(ky)}Z`) + flag(kx, ky - 52, .9, SW); }
  c += tower(-11, 10, 12, 10.5, 28.5, { m: { w: 1.15, g: .95, h: 2.2 }, det: (W, H) => W.side === 0
    ? slit(W, 5.2, H - 6.5) + slit(W, 5.2, H - 14) + stones(W, [[1, H - 4.6, 2, 1], [3, H - 4.6, 1.5, 1], [2, H - 5.6, 1.8, 1], [7.4, H - 9.6, 2, 1], [6.6, H - 10.6, 1.7, 1], [8.3, H - 10.6, 1.6, 1], [.8, H - 12.6, 1.9, 1], [2.7, H - 12.6, 1.4, 1]], 3)
    : slit(W, 4.7, H - 7.5) + stones(W, [[1.2, H - 4.8, 2.4, 1], [2.6, H - 5.8, 2.2, 1]], 3) });
  // panos de muralha e torres dos cantos
  c += curtain([-18, 9], [-6, 1], 8.6, { det: (W, H) => stones(W, [[11, H - 6.6, 2, 1]], 3) });
  c += curtain([6, 1], [17, 7], 8.6, { det: (W, H) => stones(W, [[5, H - 3.6, 2, 1], [7, H - 3.6, 1.6, 1], [5.6, H - 4.6, 2.2, 1], [12, H - 5, 1.8, 1]], 3) });
  const bl = (W, H) => W.side === 0 ? slit(W, 2.7, H - 4.6) + stones(W, [[.9, H - 7.4, 1.7, .95], [2.6, H - 7.4, 1.5, .95], [1.7, H - 8.35, 1.7, .95], [3, H - 11.4, 1.7, .95], [2.2, H - 12.35, 1.6, .95]], 3) : stones(W, [[1.2, H - 5.4, 2, .95], [2, H - 6.35, 2.2, .95]], 3);
  c += tower(15, 6, 5.6, 5.6, 14, { det: bl }) + tower(-21, 7, 5.6, 5.6, 13.6, { det: bl });
  // porta entre dois torreões
  c += curtain([-3, 1], [3, 1], 10, { det: (W, H) => pp(W.arch(3, 1.2, 3.6, 5.6, 0, .75)) + pp(W.arch(3, 1.2, 3.6, 5.6)) + ln([W(3, 1.4), W(3, 6.6)]) + ln([W(1.3, 3.4), W(4.7, 3.4)]) });
  c += tower(-8.8, -3, 5.6, 6, 14, { det: bl }) + tower(3.2, -3, 5.6, 6, 14, { det: bl });
  bg += c;
  // ---------- colina, penedos, caminho e árvores ----------
  let g = '';
  const bush = (x, y, w, h, b = 20, m = 1) => clump(x, y - h * .5, w / 2, h / 2, b, r, m, 3);
  g += tree(150, 770, 330, 250, 33, rng(21), { marks: 2, msw: 3, t: 14, lean: 10, list: [[.02, .84, .26, .14], [-.26, .72, .22, .13], [.27, .7, .2, .13], [-.16, .57, .2, .1], [.12, .56, .24, .11]] });
  g += shape(spline([[0, 748], [110, 726], [230, 742], [360, 750], [470, 754], [600, 752], [760, 742], [880, 728], [1000, 734]]) + 'V1000H0Z');
  // caminho da porta até quem vê
  const cl = [[492, 750], [462, 776], [468, 806], [526, 840], [548, 880], [470, 940], [330, 1010]], cr = [[546, 750], [524, 776], [546, 802], [624, 836], [690, 880], [676, 944], [600, 1010]];
  g += shape(spline(cl) + 'L' + spline([...cr].reverse()).slice(1) + 'Z');
  for (const [x, y, w] of [[486, 792, 24], [560, 834, 36], [620, 872, 44], [566, 926, 54], [486, 958, 40], [600, 956, 40]]) g += line(`M${x - w / 2} ${y}q${w * .5} ${-w * .18} ${w} 0`, 3);
  g += boulder(676, 768, 150, 74, r, 3) + boulder(598, 768, 78, 38, r, 3, { plain: true }) + boulder(258, 772, 132, 62, r, 3, { m: -1 }) + boulder(342, 780, 74, 34, r, 3, { plain: true });
  g += conifer(786, 806, 290, 108, rng(9));
  g += bush(404, 792, 74, 48) + bush(944, 830, 110, 88, 24, 1);
  g += shape(spline([[0, 846], [120, 838], [240, 862], [330, 916], [380, 1010]]) + 'V1010H0Z') + shape(spline([[640, 1010], [700, 936], [800, 888], [900, 874], [1000, 880]]) + 'V1010Z');
  g += boulder(838, 950, 230, 118, r, 3) + boulder(724, 958, 104, 54, r, 3, { plain: true });
  g += tuft(946, 950, 1, SW) + tuft(300, 950, .9, SW, -1);
  for (const [x, y, k] of [[96, 902, 1.1], [168, 924, .95], [232, 900, .85]]) g += put(line('M0 0C4 20 -4 40 2 64') + shape('M2 58C-10 40 -28 38 -36 44C-28 58 -12 66 2 60Z') + Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60 + 10})">${shape('M4 -4C10 -18 32 -15 33 0C32 15 10 18 4 4Z')}</g>`).join('') + circle(0, 0, 10), x, y, k, SW);
  // ramo de carvalho-alvarinho em primeiro plano, a emoldurar a vista
  const oak = (x, y, k, a, m = 1) => put(shape('M0 0C10 -10 22 -20 34 -18C40 -34 58 -38 68 -24C80 -38 100 -34 104 -18C118 -26 136 -16 138 0C136 14 120 24 106 16C100 34 80 34 70 22C58 38 40 34 34 18C22 20 10 10 0 0Z') + line('M4 0H118M36 -1L48 -16M66 -1L80 -16M50 1L60 16M84 1L94 13', 3), x, y, k, SW, a, m);
  const acorn = (x, y, k, a) => put(line('M0 -26V-14') + shape('M-13 0C-13 22 -6 34 0 40C6 34 13 22 13 0Z') + shape('M-17 2C-18 -14 -8 -18 0 -18C8 -18 18 -14 17 2Q0 8 -17 2Z'), x, y, k, SW, a);
  g += shape(spline([[20, 128], [120, 120], [220, 96], [320, 84], [392, 62], [394, 70], [326, 98], [226, 114], [124, 142], [20, 156]], true, .8)) + shape(spline([[150, 118], [200, 150], [244, 190], [238, 194], [190, 166], [136, 134]], true, .8));
  g += acorn(272, 140, 1.05, 4);
  g += oak(380, 66, .82, -18) + oak(330, 86, .86, 34) + oak(300, 84, .8, -62) + oak(226, 100, .9, -34) + oak(240, 190, .9, 44) + oak(206, 164, .86, 100) + oak(150, 132, .9, 118) + oak(120, 124, .92, -48) + oak(70, 146, .98, 74) + oak(60, 130, .8, -96);
  bg += g;
  save('monumentos-guimaraes', page(inside(rrect(38, 38, 924, 924, 44), bg, { sw: 6 }), SW));
}

// =====================================================================================
// 3. TORRE DE BELÉM
// =====================================================================================
/** Cabo torcido em relevo ao longo de W, entre a e b, à altura v. */
function rope(W, a, b, v, h, out, st = h * 1.5) {
  let s = pp(W.q(a, v, b, v + h, out)); const n = Math.round((b - a) / st);
  for (let i = 0; i < n; i++) { const u = lerp(a, b, (i + .1) / n), w = lerp(a, b, (i + .9) / n), p = W(u, v, out), q = W(w, v + h, out), c = W((u + w) / 2, v + h * .25, out), d = W((u + w) / 2, v + h * .75, out); s += line(`M${f(p[0])} ${f(p[1])}C${f(c[0])} ${f(c[1])} ${f(d[0])} ${f(d[1])} ${f(q[0])} ${f(q[1])}`); }
  return s;
}
/** Fiadas de cantaria com juntas espaçadas (só algumas, para não encher). */
function courses(W, a, b, vs, r, gap = [3, 6]) {
  let s = ''; vs.forEach((v, i) => { s += ln([W(a, v), W(b, v)], 2); if (i < vs.length - 1) for (let u = a + r.range(.8, gap[1]); u < b - .7; u += r.range(...gap)) s += ln([W(u, v), W(u, vs[i + 1])], 2); });
  return s;
}
/** Merlão com o escudo da Ordem de Cristo. */
const shieldOn = (W, u, v, w, h, o) => { const T = (a, b) => W(u + a * w, v + b * h, o), q = [[.5, 0], [.5, 1]].map((p) => T(...p)); return ln(q) + ln([T(0, .58), T(1, .58)]); };
/** Guarita cilíndrica: mísula em anéis, corpo com frestas, cornija e cúpula de gomos com remate. */
function guarita(c, y, R0, hb, o = {}) {
  const b = y + R0 * 1.9, t = b + hb, g = o.g ?? 5;
  let s = rev(c, [[R0 * .16, y - R0 * .5], [R0 * .34, y], [R0 * .5, y + R0 * .1], [R0 * .62, y + R0 * .62], [R0 * .8, y + R0 * .72], [R0 * .92, y + R0 * 1.3], [R0 * 1.14, y + R0 * 1.42], [R0 * 1.14, b], [R0, b], [R0, t], [R0 * 1.16, t + .1], [R0 * 1.16, t + R0 * .34]]);
  const ph = Math.atan2(K.z - c[1], K.x - c[0]), pt = (r, yy, a) => P(c[0] + r * Math.cos(ph - a), yy, c[1] + r * Math.sin(ph - a));
  for (const a of o.win ?? [-.45, .55]) { const w = .2, q = [pt(R0, b + hb * .32, a - w), pt(R0, b + hb * .32, a + w), pt(R0, b + hb * .74, a + w), pt(R0, b + hb * .74, a - w)]; s += pp(q, o.fine ? { fill: '#000' } : {}); }
  const d = t + R0 * .34;
  s += dome(c, [[R0 * 1.05, d], [R0 * 1.1, d + R0 * .45], [R0 * .82, d + R0 * 1.02], [R0 * .3, d + R0 * 1.36], [R0 * .16, d + R0 * 1.46]], g);
  const e = d + R0 * 1.4; s += rev(c, [[R0 * .2, e], [R0 * .3, e + R0 * .16], [R0 * .12, e + R0 * .34]]);
  const [x, yy] = P(c[0], e + R0 * .52, c[1]), k = R0 * K.F / depth(...c); return s + circle(x, yy, k * .2) + line(`M${f(x)} ${f(yy - k * .2)}V${f(yy - k * .52)}`);
}
function belem() {
  const SW = 3, r = rng(55);
  cam({ x: 0, y: 5, z: -88, yaw: 0, F: 1960, u: 520, v: 676 });
  const fr = frame(-7.2, 0, -.86);
  let s = '';
  // ---------- céu: sol e nuvens em faixas ondulantes ----------
  for (const q of [126, 94, 62]) s += circle(812, 296, q);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + .1, c = Math.cos(a), d = Math.sin(a); s += line(`M${f(812 + c * 94)} ${f(296 + d * 94)}L${f(812 + c * 126)} ${f(296 + d * 126)}`); }
  const scroll = (x, y, k, m = 1) => put(shape('M-150 30C-186 28 -196 -14 -160 -22C-168 -60 -116 -78 -92 -52C-78 -98 -6 -100 6 -54C34 -84 88 -66 80 -26C112 -40 146 -10 128 16C160 12 190 22 212 34C150 44 -60 44 -150 30Z') + line('M-160 -22C-140 -26 -126 -12 -134 0C-140 8 -152 4 -150 -4M-92 -52C-70 -50 -56 -30 -66 -12C-74 0 -94 -4 -92 -18C-90 -26 -80 -26 -78 -20M6 -54C14 -34 4 -10 -18 -12C-34 -14 -36 -34 -22 -36C-14 -36 -12 -28 -18 -24M80 -26C78 -6 58 4 44 -4C34 -12 42 -26 52 -22M128 16C112 22 96 16 98 6', 2.4), x, y, k, SW, 0, m);
  s += scroll(740, 132, .84) + scroll(878, 440, .7, -1) + scroll(66, 330, .46) + scroll(690, 392, .5);
  const gullS = (x, y, k, rot = 0) => put(shape('M0 4C-10 -18 -34 -34 -70 -30C-50 -22 -36 -10 -26 4C-16 10 -8 12 0 14C8 12 16 10 26 4C36 -12 52 -24 74 -28C38 -36 10 -18 0 4Z') + shape('M-6 10C-8 20 -4 28 0 36C4 28 8 20 6 10Q0 14 -6 10Z') + line('M-48 -26C-42 -18 -40 -14 -40 -10M50 -26C44 -18 42 -14 42 -10', 2), x, y, k, SW, rot);
  s += gullS(606, 246, .62, -12) + gullS(96, 210, .6, 10) + gullS(606, 470, .5, 6);
  // ---------- margem ao longe ----------
  s += shape(spline([[0, 604], [70, 588], [140, 600], [230, 622]]) + 'V730H0Z') + shape(spline([[600, 640], [720, 606], [830, 598], [920, 578], [1000, 588]]) + 'V730H600Z');
  for (const [x, w, h] of [[50, 58, 40], [96, 46, 32], [676, 60, 40], [738, 50, 32], [952, 60, 42], [904, 46, 34]]) s += clump(x, 668 - h * .4, w / 2, h / 2, 13, r, 1, 2);
  s += shape('M0 676H1000V1010H0Z');
  const M = { w: 1.65, g: .85, h: 1.9, t: .5, shp: (w, h) => [[0, .38], [.2, .14], [.5, 0], [.8, .14], [1, .38], [1, 1], [0, 1]].map(([a, b]) => [a * w, b * h]), min: 260 };
  const shields = (W, H, out, a = 0, b = W.L) => merlons(W, H, { ...M, a, b, out, deco: (u, w) => shieldOn(w, u, H, M.w, M.h, out) });
  // ---------- torre ----------
  const T1 = 20.2, T2 = 27; let t = '';
  // corpo superior recuado, com guaritas nos quatro cantos
  t += guarita(fr(10.3, 10.6), T2 - 2.6, 1.05, 2.6, { g: 4, win: [0], fine: true });
  for (const W of faces(fr, 1.8, 1.8, 10.4, 10.6, T1)) { const H = T2 - T1; t += pp(W.q(0, 0, W.L, H)) + courses(W, 0, W.L, [2.9, 4.4], r, [2.4, 4.6]) + pp(W.q(0, H - .5, W.L, H, .15)) + merlons(W, H, { w: .62, g: .95, h: 1.35, t: .4, a: 1, b: W.L - 1, min: 400, shp: (w, h) => [[0, 0], [w, 0], [w, h * .55], [w / 2, h], [0, h * .55]] }); }
  { const [mx, my] = P(...(([a, b]) => [a, T2, b])(fr(5.4, 3))); t += shape(`M${f(mx - 2.5)} ${f(my)}V${f(my - 118)}H${f(mx + 2.5)}V${f(my)}Z`) + flag(mx, my - 24, .62, SW); }
  t += guarita(fr(1.9, 10.5), T2 - 2.6, 1.05, 2.6, { g: 4, win: [.2], fine: true }) + guarita(fr(10.3, 1.9), T2 - 2.6, 1.05, 2.6, { g: 4, win: [-.2], fine: true }) + guarita(fr(1.9, 1.9), T2 - 2.6, 1.15, 2.8, { g: 5, win: [-.5, .5], fine: true });
  // corpo principal
  const twin = (W, u, v, w, h, o = 0) => pp(W.arch(u, v - .15, w + .7, h + .75, o)) + [-1, 1].map((m) => pp(W.arch(u + m * w * .26, v, w * .44, h, o))).join('');
  for (const W of faces(fr, 0, 0, 12, 12, 0)) {
    t += pp(W.q(0, 0, W.L, T1));
    if (W.side === 0) { // fachada sul: loggia, janelas e armas reais
      t += courses(W, 0, W.L, [7, 8.4, 9.8], r, [3, 6]);
      t += rope(W, 0, W.L, 15.75, .55, .1);
      // loggia
      const a = .7, b = 11.3, y0 = 11.1, o = 1, n = 7, p = (b - a) / n;
      for (let i = 0; i < 8; i++) { const u = lerp(a + .1, b - .75, i / 7); t += prism(W, [[u, y0 - 1.05], [u + .65, y0 - 1.05], [u + .65, y0], [u, y0]], o * .75, 0, { min: 60 }); }
      t += prism(W, [[a - .15, y0], [b + .15, y0], [b + .15, y0 + .45], [a - .15, y0 + .45]], o + .1, 0);
      t += prism(W, [[a, y0 + .45], [b, y0 + .45], [b, y0 + 4], [a, y0 + 4]], o, 0);
      for (let i = 0; i < n; i++) { const u = a + p * (i + .5); t += pp(W.arch(u, y0 + .45, p * .8, 3.1, o)); t += pp(W.q(u - p * .4, y0 + .45, u + p * .4, y0 + 1.4, o)); }
      t += pp([W(a - .2, y0 + 4, o + .15), W(b + .2, y0 + 4, o + .15), W(b, y0 + 4.75, 0), W(a, y0 + 4.75, 0)]);
      for (const u of [2.7, 9.3]) t += pp(W.arch(u, 16.6, 2.1, 2.2)) + pp(W.arch(u, 16.6, 1.25, 1.75));
      // armas reais entre duas esferas
      const A = (x, y) => W(6 + x, 16.5 + y * .82); t += pp([[-.95, 2.1], [.95, 2.1], [.95, .85], [.6, .3], [0, 0], [-.6, .3], [-.95, .85]].map((q) => A(...q))) + pp([[-.9, 2.15], [-.9, 2.75], [-.45, 2.45], [0, 2.95], [.45, 2.45], [.9, 2.75], [.9, 2.15]].map((q) => A(...q))) + pp([[-.45, 1.65], [.45, 1.65], [.45, .95], [0, .55], [-.45, .95]].map((q) => A(...q)));
    } else { // fachada poente: janela geminada, balcão coberto, frestas
      t += courses(W, 0, W.L, [6.6, 8, 9.4], r, [3, 6]) + courses(W, 0, 3.4, [11.4, 12.8, 14.2], r, [3, 5]) + courses(W, 8.6, W.L, [12.6, 14], r, [3, 5]);
      t += rope(W, 0, W.L, 15.75, .55, .08);
      t += twin(W, 5.9, 16.75, 2.1, 1.55);
      const u = 5.9, y0 = 10.9, o = 1;
      for (const m of [-1, 0, 1]) t += prism(W, [[u + m * 1.15 - .24, y0 - 1.1], [u + m * 1.15 + .24, y0 - 1.1], [u + m * 1.15 + .24, y0], [u + m * 1.15 - .24, y0]], .7, 0, { min: 90 });
      t += prism(W, [[u - 1.5, y0], [u + 1.5, y0], [u + 1.5, y0 + 2.9], [u - 1.5, y0 + 2.9]], o, 0) + twin(W, u, y0 + 1.25, 1.95, 1.35, o).replace(/^<path[^>]*>/, '');
      t += pp(W.q(u - 1.5, y0, u + 1.5, y0 + 1.15, o)) + [-1, 1].map((m) => ln([W(u + m * .72 - .4, y0 + .3, o), W(u + m * .72 + .4, y0 + .85, o)], 2) + ln([W(u + m * .72 + .4, y0 + .3, o), W(u + m * .72 - .4, y0 + .85, o)], 2)).join('');
      t += pp([W(u - 1.7, y0 + 2.9, o + .15), W(u + 1.7, y0 + 2.9, o + .15), W(u + .5, y0 + 4.1, .3), W(u - .5, y0 + 4.1, .3)]);
      for (const [a, b] of [[9.6, 16.8], [9.6, 10.6]]) t += pp(W.arch(a, b, .85, 1.35));
    }
    t += pp(W.q(-.2, -2, W.L + .2, .9, .3));
    // cachorrada e merlões com escudos
    for (let i = 0, n = 8; i < n; i++) { const u = lerp(.1, W.L - .7, i / (n - 1)); t += prism(W, [[u, T1 - .95], [u + .7, T1 - .95], [u + .7, T1], [u, T1]], .6, 0, { min: 400 }); }
    t += pp([[-.8, T1], [W.L + .8, T1], [W.L + .8, T1 + .7], [-.8, T1 + .7]].map(([a, b]) => W(a, b, .8)));
    t += shields(W, T1 + .7, .8, -.8, W.L + .8);
  }
  // guaritas a meia altura nos cantos norte da torre
  t += guarita(fr(-.1, 12), 4.4, 1.4, 2.9, { win: [.1] });
  s += guarita(fr(15, 1), 3.4, 1.2, 2);
  s += t;
  // ---------- baluarte ----------
  const B = [[-4, 1.5], [-6.2, -11], [1, -20.5], [10, -20.5], [17, -11], [15, 1]].map((q) => fr(...q)), BH = 6.6;
  // nicho da Virgem e pináculos do claustro, por cima do parapeito
  const spire = (c, y, h, w) => { const q = (a, b) => { const [x, yy] = P(c[0], y + b * h, c[1]), k = K.F / depth(...c); return [x + a * w * k, yy]; }; return pp([q(-1, 0), q(1, 0), q(1, .42), q(-1, .42)]) + pp([q(-1.25, .42), q(1.25, .42), q(1.25, .5), q(-1.25, .5)]) + pp([q(-.9, .5), q(.9, .5), q(.12, .94), q(-.12, .94)]) + ln([q(-.7, .62), q(.55, .7)]) + ln([q(-.5, .74), q(.35, .82)]) + circle(...q(0, 1), w * K.F / depth(...c) * .45); };
  for (const [a, b, h] of [[11, -5, 6.2], [6.4, -14, 7.4]]) s += spire(fr(a, b), 6, h, .55);
  const walls = [[0, 1], [1, 2], [2, 3]].map(([i, j]) => wall(B[i], B[j], 0)).filter((W) => W.vis());
  for (const W of walls) {
    s += pp(W.q(0, -2, W.L, BH)) + courses(W, 0, W.L, [.8, 1.8], r, [3, 5.5]) + courses(W, 0, W.L, [4.1, 5.2], r, [3, 5.5]);
    const n = Math.max(2, Math.round(W.L / 4)); for (let i = 0; i < n; i++) { const u = W.L * (i + .5) / n; s += pp(W.q(u - .8, 2.2, u + .8, 3.6)) + pp(W.q(u - .4, 2.5, u + .4, 3.3), { fill: '#000' }); }
    s += rope(W, 0, W.L, 5.35, .62, .2) + pp(W.q(0, 5.97, W.L, BH, .15)) + shields(W, BH, .15, .9, W.L - .9);
    s += pp(W.q(-.18, -2, W.L + .18, .8, .35)); // embasamento
  }
  s += guarita(B[0], 3.1, 1.3, 2.2) + guarita(B[3], 3.1, 1.3, 2.2) + guarita(B[1], 3.1, 1.35, 2.3) + guarita(B[2], 3.1, 1.38, 2.3);
  // ---------- rio ----------
  /** Fiada de ondas: cristas com espuma enrolada; x0, y = início, w/h = dimensão da onda. */
  const waves = (y, w, h, x0, seed) => {
    const q = rng(seed); let x = x0, d = `M${x0} ${y}`, low = '', cr = '';
    while (x < 1010) { const W2 = w * q.range(.8, 1.2), H = h * q.range(.75, 1.2), X = (u) => f(x + u * W2), Y = (v) => f(y - v * H);
      d += `C${X(.24)} ${Y(-.05)} ${X(.36)} ${Y(1)} ${X(.66)} ${Y(1)}C${X(.86)} ${Y(1)} ${X(.94)} ${Y(.7)} ${X(.87)} ${Y(.5)}C${X(.83)} ${Y(.4)} ${X(.75)} ${Y(.46)} ${X(.75)} ${Y(.58)}C${X(.7)} ${Y(.2)} ${X(.82)} ${Y(0)} ${X(1)} ${Y(0)}`;
      low += `M${X(.1)} ${f(y + h * .3)}C${X(.3)} ${f(y + h * .25)} ${X(.4)} ${Y(.46)} ${X(.6)} ${Y(.5)}C${X(.66)} ${Y(.1)} ${X(.72)} ${Y(-.2)} ${X(.94)} ${Y(-.32)}`; x += W2; }
    return shape(d + `V1010H${x0}Z`) + line(low);
  };
  const rip = (x, y, w) => line(`M${x - w / 2} ${y}q${w * .25} ${-w * .07} ${w * .5} 0t${w * .5} 0`, 2.2);
  s += rip(90, 712, 60) + rip(150, 742, 70) + rip(970, 716, 50) + rip(944, 748, 60);
  // canoa do Tejo de vela latina
  s += put(line('M-6 -10L-14 -128', 4) + shape('M-62 -46C-30 -96 6 -148 44 -176C36 -120 40 -70 62 -34C24 -46 -22 -52 -62 -46Z') + line('M-30 -90C-2 -92 20 -92 41 -90M-48 -66C-14 -72 22 -72 48 -62', 2.4) + shape('M-66 -44L46 -182L50 -179L-62 -40Z') +
    shape('M-20 -12C-24 -26 -16 -34 -8 -34C0 -34 6 -26 4 -12Z') + circle(-8, -42, 8) + shape('M-20 -45Q-8 -58 4 -45Z') +
    shape('M-84 -28C-60 -14 40 -12 86 -32C82 -8 66 12 52 18C10 24 -40 24 -62 16C-76 4 -82 -12 -84 -28Z') + line('M-80 -12C-50 0 36 2 78 -12') + circle(58, -4, 4.5), 106, 818, .74, SW);
  s += waves(838, 104, 24, -30, 3) + waves(872, 128, 30, -80, 8);
  // golfinhos do Tejo
  const dolphin = (x, y, k, rot, m = 1) => put(shape('M-96 34C-70 -20 -20 -52 40 -44C64 -40 80 -28 92 -16C108 -14 118 -8 122 -2C114 6 100 8 88 4C70 12 50 14 34 12C-10 8 -50 18 -78 44Z') + shape('M-22 -42C-22 -62 -12 -76 6 -84C2 -68 8 -56 20 -46Q0 -48 -22 -42Z') + shape('M30 10C24 30 10 42 -8 46C-6 30 0 16 8 8Z') + shape('M-84 40C-104 34 -122 40 -132 54C-114 54 -104 58 -98 66C-88 64 -80 54 -78 44Z') + line('M92 -16C84 -8 74 -4 66 -4M-60 14C-20 -12 30 -14 66 -4', 2.4) + `<circle cx="70" cy="-16" r="3.4" fill="#000" stroke="none"/>`, x, y, k, SW, rot, m);
  s += dolphin(800, 878, .84, 4) + dolphin(612, 890, .66, -8);
  s += waves(916, 150, 34, -120, 5) + waves(962, 176, 36, -60, 12);
  save('monumentos-belem', page(inside(rrect(34, 34, 932, 932, 30), s, { sw: 5 }), SW));
}

// =====================================================================================
// 4. PALÁCIO DA PENA   (1 unidade = 10 unidades da página à distância z = 0)
// =====================================================================================
/** Janela de moldura clara. o.arch, o.sill */
function win(W, u, v, w, h, o = {}) {
  const e = .45, q = o.out ?? 0; let s = o.arch === false ? pp(W.q(u - w / 2 - e, v - e, u + w / 2 + e, v + h + e, q)) + pp(W.q(u - w / 2, v, u + w / 2, v + h, q)) : pp(W.arch(u, v - e, w, h + e, q, e)) + pp(W.arch(u, v, w, h, q));
  if (o.bar !== false) s += ln([W(u, v, q), W(u, v + h, q)], 1.8);
  return s;
}
/** Cachorrada de arquinhos sob uma cornija. */
function corbels(W, a, b, v, h, n, out = 0) {
  const w = (b - a) / n; let pts = [W(a, v + h, out), W(a, v, out)];
  for (let i = 0; i < n; i++) pts.push(...W.arc(a + w * (i + .5), v, w * .36, h * .62, Math.PI, 0, out, 8), W(a + w * (i + 1), v, out));
  return pp([...pts, W(b, v + h, out)]);
}
/** Cunhais: silhares alternados na aresta. */
const quoins = (W, u, dir, y0, y1, st = 1.25) => { let s = ''; for (let v = y0, i = 0; v + st <= y1 + .01; v += st, i++) { const w = i % 2 ? 1.5 : .9; s += pp(W.q(Math.min(u, u + dir * w), v, Math.max(u, u + dir * w), v + st)); } return s; };
const ringPt = (c) => { const ph = Math.atan2(K.z - c[1], K.x - c[0]); return (r, y, a) => P(c[0] + r * Math.cos(ph - a), y, c[1] + r * Math.sin(ph - a)); };
/** Janela em arco sobre um cilindro, centrada no ângulo a. */
function winC(c, R0, a, y, w, h, e = .45) {
  const p = ringPt(c), q = (m, b) => [p(R0, y - b, a - (w / 2 + m) / R0), p(R0, y - b, a + (w / 2 + m) / R0), ...Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return p(R0, y + h - w / 2 + Math.sin(t) * (w / 2 + m), a + Math.cos(t) * (w / 2 + m) / R0); })];
  return pp(q(e, e)) + pp(q(0, 0)) + ln([p(R0, y, a), p(R0, y + h, a)], 1.8);
}
/** Ameias à volta de um cilindro. */
function merlonsC(c, R0, y, n, w, h, shp = PENT) {
  const p = ringPt(c); let s = ''; const A = Array.from({ length: n }, (_, i) => lerp(-1.38, 1.38, i / (n - 1))).sort((a, b) => Math.abs(b) - Math.abs(a));
  for (const a of A) s += pp(shp(w, h).map(([x, v]) => p(R0, y + v, a + (x - w / 2) / R0))); return s;
}
const TREFOIL = (w, h) => [[0, 0], [w, 0], [w, h * .5], [w * .78, h * .62], [w * .7, h * .9], [w * .5, h], [w * .3, h * .9], [w * .22, h * .62], [0, h * .5]];
const ROUND = (w, h) => [[0, 0], [w, 0], [w, h * .5], [w * .86, h * .82], [w * .5, h], [w * .14, h * .82], [0, h * .5]];
/** Banda de arquinhos à volta de um cilindro. */
function corbelsC(c, R0, y, h, n) { const p = ringPt(c), A = 1.5, w = 2 * A / n; const up = [], lo = []; for (let i = 0; i <= 24; i++) up.push(p(R0, y + h, lerp(A, -A, i / 24))); for (let i = 0; i < n; i++) { const a = -A + w * i; lo.push(p(R0, y, a)); for (let j = 0; j <= 6; j++) lo.push(p(R0, y + Math.sin(j / 6 * Math.PI) * h * .62, a + w * (.15 + .7 * j / 6))); } lo.push(p(R0, y, A)); return pp([...up, ...lo]); }

function palacio(r, SW) {
  const fr = frame(1, 0, -.2); let s = '';
  const box = (x0, z0, x1, z1, y0, y1, o = {}) => faces(fr, x0, z0, x1, z1, y0).map((W) => { const H = y1 - y0; let t = pp(W.q(0, 0, W.L, H)); if (o.det) t += o.det(W, H) ?? ''; if (o.corb) t += prism(W, [[-.5, H - 1.7], [W.L + .5, H - 1.7], [W.L + .5, H], [-.5, H]], .5, 0) + corbels(W, 0, W.L, H - 3, 1.35, Math.max(2, Math.round(W.L / 2)), .3); if (o.m) t += merlons(W, H, { w: 1.5, g: 1, h: 2, t: .6, min: 60, out: o.corb ? .5 : 0, a: o.corb ? -.5 : 0, b: W.L + (o.corb ? .5 : 0), ...o.m }); return t; }).join('');
  const lantern = (c, y, k) => rev(c, [[1.5 * k, y], [1.5 * k, y + .7 * k], [1 * k, y + .7 * k], [1 * k, y + 2.3 * k], [1.4 * k, y + 2.4 * k], [1.4 * k, y + 2.9 * k]]) + dome(c, [[1.25 * k, y + 2.9 * k], [1.15 * k, y + 3.7 * k], [.5 * k, y + 4.4 * k], [.1 * k, y + 5.3 * k]], 3) + ln([P(c[0], y + 5.2 * k, c[1]), P(c[0], y + 7.4 * k, c[1])]) + circle(...P(c[0], y + 6 * k, c[1]), 3.4 * k);

  // ---------- torre do relógio (vermelha) ----------
  const CT = [32.5, 8, 41.3, 16.8];
  s += box(...CT, 0, 28, { det: (W, H) => (W.side ? '' : quoins(W, 0, 1, 12, H - 1) + quoins(W, W.L, -1, 12, H - 1)) + pp(W.q(0, 19.6, W.L, 20.8, .3)) + win(W, W.L / 2 - .95, 22.2, 1.3, 3.2, { bar: false }) + win(W, W.L / 2 + .95, 22.2, 1.3, 3.2, { bar: false }) + win(W, W.L / 2, 14.6, 1.5, 3) });
  const pin = ([a, b]) => { const c = fr(a, b); return rev(c, [[.3, 36.6], [1.2, 38], [1.2, 42.4], [1.45, 42.6], [1.45, 43.3]]) + dome(c, [[1.45, 43.3], [.95, 45], [.4, 46.6], [.05, 48]], 2);; };
  s += pin([CT[2], CT[3]]) + pin([CT[0], CT[3]]);
  s += box(CT[0], CT[1], CT[2], CT[3], 28, 40, { corb: true, m: { w: 1.3, g: .9, h: 1.8, a: 1.5, b: 7.3 }, det: (W) => prism(W, [[-.7, -1], [W.L + .7, -1], [W.L + .7, .4], [-.7, .4]], .7, 0) + pp(W.q(W.L / 2 - 2.9, 1.2, W.L / 2 + 2.9, 8, .2)) + pp(W.arc(W.L / 2, 4.6, 2.65, 2.65, 0, TAU, .2, 28)) + (W.side === 0 ? Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, c = Math.cos(a), d = Math.sin(a); return ln([W(W.L / 2 + c * 2, 4.6 + d * 2, .2), W(W.L / 2 + c * 2.4, 4.6 + d * 2.4, .2)], 1.6); }).join('') + ln([W(W.L / 2, 4.6, .2), W(W.L / 2 + .15, 5.85, .2)], 2.6) + ln([W(W.L / 2, 4.6, .2), W(W.L / 2 + .75, 4.4, .2)], 2.6) : ln([W(W.L / 2, 4.6, .2), W(W.L / 2, 6.2, .2)]) + ln([W(W.L / 2, 4.6, .2), W(W.L / 2 + .9, 4.5, .2)])) });
  s += pin([CT[2], CT[1]]) + pin([CT[0], CT[1]]);

  // ---------- torreão amarelo com a grande cúpula ----------
  s += box(-16.5, 9, -10.5, 14.5, 0, 33, { corb: true, m: { w: 1.2, g: .8, h: 1.7 }, det: (W) => win(W, W.L / 2, 25.5, 1.4, 2.8) });
  const BC = fr(-22, 5), BR = 8.6;
  s += dome(BC, [[7.3, 32], [7.45, 34.4], [6.5, 38], [4.2, 41], [1.4, 42.6]], 9);
  { const p = ringPt(BC); for (const [q, y] of [[7.42, 35], [6.1, 38.7]]) s += ln(Array.from({ length: 25 }, (_, i) => p(q, y, lerp(-1.52, 1.52, i / 24)))); }
  s += lantern(BC, 42, .95);
  s += rev(BC, [[BR, -2], [BR, 8.4], [BR + .4, 8.6], [BR + .4, 9.6], [BR, 9.8], [BR, 18.4], [BR + .4, 18.6], [BR + .4, 19.6], [BR, 19.8], [BR, 28.4], [BR + .55, 28.6], [BR + .55, 30.4]]);
  s += corbelsC(BC, BR + .3, 26.6, 1.9, 13) + merlonsC(BC, BR + .55, 30.4, 11, 1.7, 2.1);
  for (const a of [-1.05, -.42, .24, .86]) s += winC(BC, BR, a, 21.4, 1.8, 3.6);
  for (const a of [-1.05, -.42, .24, .86]) s += winC(BC, BR, a, 11.6, 1.8, 3.8);
  for (const a of [-.42, .24]) s += winC(BC, BR, a, 2.4, 1.8, 3.6);

  // ---------- corpo revestido a azulejo ----------
  const tile = (W, a, b, y0, y1, c) => { let t = ''; const nu = Math.round((b - a) / c), nv = Math.round((y1 - y0) / c), cu = (b - a) / nu, cv = (y1 - y0) / nv; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) t += ln([W(a + i * cu, y0 + j * cv), W(a + (i + 1) * cu, y0 + (j + 1) * cv)], 1.9) + ln([W(a + (i + 1) * cu, y0 + j * cv), W(a + i * cu, y0 + (j + 1) * cv)], 1.9); return t; };
  s += box(-13.2, 0, 12, 12, 0, 23.5, { corb: true, det: (W, H) => {
    if (W.side !== 0) return '';
    let t = tile(W, 0, W.L, 0, H - 3, 2.38) + pp(W.q(0, 9.6, W.L, 10.6, .2));
    for (const u of [3.5, 22.2]) t += win(W, u, 2.6, 2.2, 4.6) + win(W, u, 12.4, 2.2, 4.6);
    return t; } });
  // corpo do Tritão: arco, figura, janela saliente e ameias
  { const [x0, x1] = [-7.3, 6.5]; s += box(x0, -2.2, x1, 0, 0, 25.6, { corb: true, m: { w: 1.5, g: .9, h: 2, shp: TREFOIL }, det: (W, H) => W.side === 0 ? tritao(W, W.L / 2, SW) : '' });
    for (const x of [x0, x1]) { const c = fr(x, -2.2); s += rev(c, [[1.5, 0], [1.5, 9.4], [1.75, 9.6], [1.75, 10.5], [1.5, 10.6], [1.5, 20], [1.75, 20.2], [1.75, 21.1], [1.5, 21.2], [1.5, 27], [1.8, 27.2], [1.8, 28.2]]) + dome(c, [[1.6, 28.2], [1.7, 29.2], [1.2, 30.6], [.2, 31.6]], 3) + circle(...P(c[0], 32, c[1]), 4); } }

  // ---------- torreões de cúpula dourada ----------
  for (const [x, z, h] of [[20.4, 7.5, 28], [14.6, 1.6, 26.5]]) { const c = fr(x, z), R0 = 3; s += rev(c, [[R0, 0], [R0, h - 9], [R0 + .3, h - 8.8], [R0 + .3, h - 7.8], [R0, h - 7.6], [R0, h - 1], [R0 + .5, h - .8], [R0 + .5, h + .5]]);
    for (const a of [-.62, .5]) s += winC(c, R0, a, h - 6.2, 1.3, 3.2, .4); for (const a of [-.62, .5]) s += winC(c, R0, a, h - 14.6, 1.3, 3.4, .4);
    s += merlonsC(c, R0 + .5, h + .5, 6, 1.2, 1.3, ROUND) + dome(c, [[2.7, h + 1.6], [2.85, h + 2.9], [2.1, h + 4.7], [.4, h + 5.7]], 6) + rev(c, [[.4, h + 5.6], [.6, h + 6.1], [.2, h + 6.5]]) + circle(...P(c[0], h + 6.9, c[1]), 3.6); }

  // ---------- ala vermelha do convento ----------
  s += box(18.6, 2, 38, 10, 0, 17, { corb: true, m: { w: 1.4, g: .9, h: 1.9 }, det: (W, H) => { if (W.side !== 0) return ''; let t = ''; for (const u of [2.6, 7, 11.4, 15.8]) t += win(W, u, 9.4, 1.9, 3.6); return t; } });
  s += box(37.2, .6, 43.2, 9, 0, 20, { corb: true, m: { w: 1.3, g: .9, h: 1.9 }, det: (W, H) => W.side ? '' : quoins(W, 0, 1, 1, H - 3.2) + quoins(W, W.L, -1, 1, H - 3.2) + win(W, W.L / 2, 11.4, 1.8, 3.6) + win(W, W.L / 2, 4, 1.8, 3.6) });
  { const c = fr(43.2, .6); s += rev(c, [[.3, 12], [1.2, 14], [1.2, 22.4], [1.5, 22.6], [1.5, 23.2]]) + dome(c, [[1.4, 23.2], [.9, 25.2], [.3, 27], [.05, 28.2]], 3); }
  // galeria de arcos do Terraço da Rainha
  s += box(20, -1.6, 36.4, 2, 0, 7.6, { det: (W, H) => { if (W.side !== 0) return ''; let t = pp(W.q(-.3, H - 1.1, W.L + .3, H, .3)); const n = 6, p = W.L / n; for (let i = 0; i < n; i++) { const u = p * (i + .5); t += pp(W.arch(u, 1.1, p * .68, 4.7)) + pp(W.q(p * i - .34 + (i ? 0 : .34), 1.1, p * i + .34 + (i ? 0 : .34), 4.4)); } t += pp(W.q(W.L - .7, 1.1, W.L, 4.4)); return t + pp(W.q(-.2, 0, W.L + .2, 1.1, .2)); } });
  { const W = wall(fr(19.8, -1.8), fr(36.6, -1.8), 7.6); s += pp(W.q(0, 0, W.L, 1.7)); for (let i = 0; i < 8; i++) s += pp(W.arc((i + .5) * W.L / 8, .85, .6, .6, 0, TAU, 0, 14)); }

  // ---------- portal de pontas de diamante e barbacã amarela ----------
  s += box(-32.5, -1, -26, 6, -6, 13.5, { corb: true, m: { w: 1.4, g: .9, h: 2, shp: ROUND }, det: (W) => W.side ? '' : win(W, W.L / 2, 10.6, 1.7, 3.6) });
  { const W = wall(fr(-43.8, -7), fr(-30.2, -7), -9), H = 14.6; s += box(-43.8, -7, -30.2, -2, -9, H - 9);
    const u0 = W.L / 2; let t = ''; const st = 1.86; for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { const a = i * st + .3, b = 1 + j * st; t += pp([[a, b + st / 2], [a + st / 2, b], [a + st, b + st / 2], [a + st / 2, b + st]].map(([u, v]) => W(u, v))); }
    s += t + pp(W.arch(u0, 0, 5.4, 8.6, 0, 1.8)); for (let i = 1; i < 11; i++) { const a = i / 11 * Math.PI, c = Math.cos(a), d = Math.sin(a), y = 8.6 - 2.7; s += ln([W(u0 + c * 2.7, y + d * 2.7), W(u0 + c * 4.5, y + d * 4.5)]); }
    for (const m of [-1, 1]) for (const v of [2, 4]) s += ln([W(u0 + m * 2.7, v), W(u0 + m * 4.5, v)]);
    s += pp(W.arch(u0, 0, 5.4, 8.6)) + ln([W(u0, 0), W(u0, 8.6)]) + ln([W(u0 - 2.7, 5.9), W(u0 + 2.7, 5.9)]) + pp(W.q(-.3, 12.4, W.L + .3, H, .3)) + merlons(W, H, { w: 1.9, g: .8, h: 2.3, t: .5, shp: ROUND, out: .3, a: 1.8, b: W.L - 1.8, min: 60 });
    for (const x of [-43.8, -30.2]) { const c = fr(x, -7); s += guaritaD(c, .8, 1.75, 5.2); } }
  return s;
}
/** Guarita de pontas de diamante com capacete canelado. */
function guaritaD(c, y, R0, h) {
  const p = ringPt(c); let s = rev(c, [[.3, y - 1.6], [R0 * .9, y + .6], [R0 * 1.2, y + .8], [R0 * 1.2, y + 1.6], [R0, y + 1.7], [R0, y + 1.7 + h], [R0 * 1.25, y + 1.9 + h], [R0 * 1.25, y + 2.7 + h]]);
  for (let j = 0; j < 3; j++) for (let i = 0; i <= 1; i++) { const a = i - .5, b = y + 1.8 + (j + .5) * h / 3, d = h / 6, e = .5; s += pp([p(R0, b - d, a), p(R0, b, a + e), p(R0, b + d, a), p(R0, b, a - e)]); }
  const t = y + 2.7 + h; return s + dome(c, [[R0 * 1.1, t], [R0 * 1.1, t + 1], [R0 * .6, t + 2.3], [.12, t + 3.2]], 4) + circle(...P(c[0], t + 3.6, c[1]), 4.2);
}
/** Alegoria da Criação do Mundo: Tritão sentado na concha, a segurar a janela coberta de videira. */
function tritao(W, u0, SW) {
  const o = 0; let s = '';
  // arco de corais e porta
  s += pp(W.arch(u0, 0, 5, 6, o, 1.5)); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI, y = 3.5; const [x, yy] = W(u0 + Math.cos(a) * 3.25, y + Math.sin(a) * 3.25); s += circle(x, yy, 6.4); }
  for (const m of [-1, 1]) for (const v of [.7, 2.1]) { const [x, y] = W(u0 + m * 3.25, v); s += circle(x, y, 6.4); }
  s += pp(W.arch(u0, 0, 5, 6)) + ln([W(u0, 0), W(u0, 6)]) + ln([W(u0 - 2.5, 3.5), W(u0 + 2.5, 3.5)]);
  // janela saliente
  const y0 = 16.6, q = 1.6, C = [[-3.3, 0], [-1.9, q], [1.9, q], [3.3, 0]], face = (i, a, b) => { const [A, B] = [C[i], C[i + 1]], pt = (t, v) => W(u0 + lerp(A[0], B[0], t), y0 + v, lerp(A[1], B[1], t)); return { pt, d: pp([pt(0, a), pt(1, a), pt(1, b), pt(0, b)]) }; };
  for (const i of [0, 2, 1]) { const F = face(i, 0, 5.4); s += F.d + face(i, 0, 1.1).d + face(i, 4.6, 5.4).d; const n = i === 1 ? 2 : 1; for (let k = 0; k < n; k++) { const a = (k + .16) / n, b = (k + .84) / n, m = (a + b) / 2; s += pp([F.pt(a, 1.4), F.pt(b, 1.4), F.pt(b, 3.5), F.pt(m, 4.3), F.pt(a, 3.5)]); } }
  // concha, caudas, tronco, braços e cabeça (desenhados em centésimos, a partir do centro)
  const [cx, cy] = W(u0, 9.6, 1.2), k = .6, both = (d, g) => d + `<g transform="scale(-1 1)">${g ?? d}</g>`;
  s += put(
    shape('M-62 36C-72 8 -56 -8 -34 -10C-18 -20 18 -20 34 -10C56 -8 72 8 62 36C40 48 -40 48 -62 36Z') + both(line('M34 -10L28 42M12 -14L10 45', 2)) +
    // caudas de peixe enroladas, com barbatana e escamas
    both(shape('M58 -26C70 -44 88 -46 96 -40C90 -34 90 -30 92 -24C84 -26 80 -22 76 -12Z') + shape('M4 2C22 -12 46 -8 58 8C68 4 66 -14 56 -20C62 -30 74 -26 80 -16C90 6 74 32 52 28C38 26 34 16 22 16C14 16 8 20 2 20Z') + line('M24 -4Q18 6 24 15M38 -4Q32 8 40 22M52 4Q46 14 54 27M66 6Q62 14 70 22', 2)) +
    // braços erguidos a suportar a janela
    both(shape('M18 -50C36 -54 44 -66 40 -84C36 -94 38 -106 46 -112L60 -106C56 -98 58 -92 60 -82C64 -58 46 -36 22 -32Z')) +
    shape('M-28 -56C-34 -36 -20 -18 -18 4Q0 14 18 4C20 -18 34 -36 28 -56Q0 -66 -28 -56Z') + line('M-10 -16H-3M3 -16H10M0 -10V-4', 2) +
    // cabeleira revolta, rosto e barba em mechas
    shape('M-20 -62C-34 -62 -36 -74 -28 -78C-38 -86 -32 -98 -22 -96C-22 -110 -6 -114 0 -106C6 -114 22 -110 22 -96C32 -98 38 -86 28 -78C36 -74 34 -62 20 -62Z') +
    shape('M-16 -78C-18 -98 18 -98 16 -78L14 -62H-14Z') + shape('M-18 -70C-12 -74 -6 -74 0 -70C6 -74 12 -74 18 -70C24 -56 18 -44 14 -36C10 -42 8 -42 6 -40C6 -32 2 -26 0 -22C-2 -26 -6 -32 -6 -40C-8 -42 -10 -42 -14 -36C-18 -44 -24 -56 -18 -70Z') + line('M-6 -62Q0 -58 6 -62M0 -52V-40', 2) +
    line('M-12 -85L-4 -82M12 -85L4 -82', 2.4) + '<circle cx="-7" cy="-79" r="2.2" fill="#000" stroke="none"/><circle cx="7" cy="-79" r="2.2" fill="#000" stroke="none"/>', cx, cy, k, 2);
  // folhas de videira à volta da janela
  for (const [a, b] of [[-4.2, 1.2], [-4.4, 3.2], [-3.6, 5], [-1.9, 6], [0, 6.2], [1.9, 6], [3.6, 5], [4.4, 3.2], [4.2, 1.2]]) { const [x, y] = W(u0 + a, y0 + b, 1.2); s += clump(x, y, 9, 8.4, 7, rng(Math.round(a * 10 + b * 100 + 500)), 0); }
  return s;
}

function pena() {
  const SW = 2.4, r = rng(101);
  cam({ x: 0, y: -22, z: -160, yaw: 0, F: 1600, u: 500, v: 800 });
  let s = '';
  // ---------- céu ----------
  s += circle(196, 150, 52);
  const swirl = (x, y, k, m = 1) => put(shape('M-150 30C-186 28 -196 -14 -160 -22C-168 -60 -116 -78 -92 -52C-78 -98 -6 -100 6 -54C34 -84 88 -66 80 -26C112 -40 146 -10 128 16C160 12 190 22 212 34C150 44 -60 44 -150 30Z') + line('M-160 -22C-140 -26 -126 -12 -134 0C-140 8 -152 4 -150 -4M-92 -52C-70 -50 -56 -30 -66 -12C-74 0 -94 -4 -92 -18M6 -54C14 -34 4 -10 -18 -12C-34 -14 -36 -34 -22 -36M80 -26C78 -6 58 4 44 -4C34 -12 42 -26 52 -22M128 16C112 22 96 16 98 6', 2), x, y, k, SW, 0, m);
  s += swirl(560, 116, .76) + swirl(140, 214, .5) + swirl(880, 118, .4, -1) + swirl(690, 214, .42);
  // ---------- serra e Castelo dos Mouros ao longe ----------
  s += shape(spline([[0, 402], [60, 372], [120, 352], [190, 372], [260, 420], [420, 470], [600, 440], [760, 400], [900, 372], [1000, 396]]) + 'V800H0Z');
  const mur = (pts) => { let t = ''; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(2, Math.round((b[0] - a[0]) / 11)); let d = `M${f(a[0])} ${f(a[1] + 13)}L${f(a[0])} ${f(a[1])}`; for (let j = 0; j < n; j++) { const y = (u) => f(lerp(a[1], b[1], (j + u) / n)), x = (u) => f(lerp(a[0], b[0], (j + u) / n)); d += `L${x(.5)} ${y(.5)}l0 5L${x(1)} ${f(+y(1) + 5)}${j < n - 1 ? 'l0 -5' : ''}`; } t += shape(d + `L${f(b[0])} ${f(b[1] + 13)}Z`); } return t + pts.map(([x, y], i) => i % 2 === 0 ? shape(`M${x - 9} ${y + 15}V${y - 14}h5v5h4v-5h4v5h4v-5h5V${y + 15}Z`) : '').join(''); };
  s += mur([[44, 366], [84, 348], [122, 340], [158, 350], [196, 366]]);
  s += shape(spline([[0, 470], [80, 432], [170, 444], [260, 490], [420, 520], [600, 500], [760, 486], [880, 452], [1000, 470]]) + 'V800H0Z');
  const C2 = (x, y, a, b, q = 15, m = 2) => clump(x, y, a, b, q, r, m, 1.8);
  for (const q of [[56, 486, 44, 32], [128, 498, 46, 34], [196, 520, 42, 34], [252, 540, 40, 36]]) s += C2(...q, 13);
  s += conifer(228, 566, 150, 62, rng(5), 1.8) + conifer(924, 560, 150, 60, rng(8), 1.8) + C2(964, 510, 46, 40, 14);
  s += palacio(r, SW);
  // ---------- muralha exterior com caminho de ronda ----------
  const fr = frame(1, 0, -.2), O = [[-25, -7], [-13, -12], [2, -11], [15, -15], [31, -12], [46, -6]].map((q) => fr(...q));
  for (let i = O.length - 2; i >= 0; i--) { const W = wall(O[i], O[i + 1], -14); s += pp(W.q(0, 0, W.L, 11)) + pp(W.q(0, 9.6, W.L, 11, .3)) + merlons(W, 11, { w: 1.9, g: .9, h: 2.1, t: .5, shp: ROUND, out: .3, min: 90 });
    for (const [u, v, w] of [[.18, 6.6, 1.9], [.18, 5.3, 1.3], [.52, 7.6, 1.9], [.72, 5.2, 2], [.8, 6.5, 1.6]]) s += pp(W.q(W.L * u, v, W.L * u + w, v + 1.25), { sw: 2 }); }
  for (const q of [O[1], O[3], O[5]]) s += rev(q, [[.3, -9.6], [1.9, -7], [2.2, -6.8], [2.2, -5.8], [1.9, -5.7], [1.9, -1.4], [2.3, -1.2], [2.3, -.3]]) + winC(q, 1.9, 0, -4.4, 1.1, 2.3, .3) + dome(q, [[2.1, -.3], [2.2, .8], [1.5, 2.6], [.2, 3.7]], 4) + circle(...P(q[0], 4.2, q[1]), 4);
  // ---------- penedia ----------
  const B2 = (x, y, w, h, m = 1) => boulder(x, y, w, h, r, 1.9, { m });
  s += shape(spline([[0, 660], [120, 662], [230, 668], [420, 700], [600, 706], [800, 694], [1000, 664]]) + 'V1010H0Z');
  s += C2(296, 660, 40, 32) + C2(970, 650, 46, 46, 15) + C2(906, 676, 48, 38, 15);
  s += B2(420, 736, 170, 92) + B2(560, 742, 190, 118, -1) + B2(716, 740, 176, 104) + B2(842, 736, 150, 84, -1) + B2(640, 758, 116, 58) + B2(492, 760, 110, 54, -1) + B2(790, 762, 110, 50);
  // ---------- parque: patamares, caminho, árvores ----------
  s += shape(spline([[0, 700], [140, 706], [320, 742], [520, 764], [720, 768], [880, 748], [1000, 730]]) + 'V1010H0Z');
  const L = [[70, 652], [96, 690], [180, 716], [318, 744], [392, 772], [330, 806], [222, 842], [214, 896], [320, 956], [380, 1010]], Rr = [[140, 654], [156, 680], [230, 702], [372, 728], [470, 768], [420, 818], [318, 852], [330, 890], [450, 944], [540, 1010]];
  s += shape(spline(L) + 'L' + spline([...Rr].reverse()).slice(1) + 'Z');
  { const A = walk(sample(L, 12), 26, rng(2)), B = walk(sample(Rr, 12), 26, rng(3)); // orla de pedras do caminho
    for (const Q of [A, B]) for (let i = 1; i < Q.length - 1; i++) { const [x, y] = Q[i], k = lerp(.62, 1.1, (y - 650) / 340); s += ellipse(x, y, 11 * k, 7.4 * k, 0, { sw: 2 }); } }
  // lajes no caminho
  for (const [x, y, w] of [[300, 722, 34], [420, 762, 34], [372, 800, 40], [340, 918, 60], [420, 962, 70]]) s += ellipse(x, y, w * .5, w * .2, 6, { sw: 2 });
  s += C2(34, 742, 46, 40, 16) + C2(100, 768, 54, 44, 17) + C2(24, 806, 50, 46, 17) + C2(560, 792, 52, 36, 16) + C2(640, 800, 48, 34, 15) + C2(500, 812, 44, 32, 15);
  s += conifer(958, 800, 236, 104, rng(12), 1.9) + conifer(870, 806, 190, 84, rng(14), 1.9);
  s += C2(760, 806, 56, 38, 16) + C2(826, 818, 44, 30, 15);
  // arbustos nas fendas da rocha, hortênsias e erva junto ao caminho
  s += C2(486, 688, 30, 22, 11, 1) + C2(640, 704, 30, 20, 11, 1) + C2(764, 700, 34, 22, 12, 1);
  for (const [x, y, k, m] of [[150, 812, .5, 1], [262, 780, .42, -1], [452, 862, .5, 1], [400, 868, .42, -1], [184, 760, .4, 1]]) s += tuft(x, y, k, SW, m);
  // ---------- lago com a Casa dos Patos ----------
  s += shape(spline([[610, 880], [690, 846], [800, 836], [900, 846], [1010, 872], [1010, 1010], [650, 1010], [600, 940]], true, .9));
  s += shape(spline([[634, 890], [706, 860], [800, 850], [896, 860], [1010, 890], [1010, 990], [676, 990], [622, 940]], true, .9));
  for (const [x, y, w] of [[700, 890, 50], [930, 900, 60], [900, 948, 60], [690, 944, 44], [776, 958, 50]]) s += line(`M${x - w / 2} ${y}q${w * .25} -5 ${w * .5} 0t${w * .5} 0`, 1.8);
  { let t = shape('M-34 0V-74H34V0Q0 12 -34 0Z') + shape('M-40 -74V-86H40V-74Q0 -66 -40 -74Z'); for (let i = 0; i < 5; i++) t += shape(`M${-40 + i * 17.2} -86V-100H${-40 + i * 17.2 + 11}V-86Z`);
    t += shape('M-12 4V-22Q0 -38 12 -22V4Q0 7 -12 4Z') + shape('M-6 -46V-58Q0 -66 6 -58V-46Z') + shape('M-24 -46V-56Q-19 -63 -14 -56V-46Z') + shape('M14 -46V-56Q19 -63 24 -56V-46Z') + line('M-34 -36H-16M16 -36H34', 1.8);
    s += ellipse(818, 893, 62, 13) + put(t, 818, 888, 1.02, SW); }
  const duck = (x, y, k, m = 1) => put(shape('M-36 -8C-44 -16 -46 -22 -44 -26C-34 -20 -20 -22 -8 -20C6 -20 10 -24 10 -34C8 -48 32 -50 32 -34C32 -26 26 -20 28 -10C30 4 14 12 -6 12C-22 12 -34 4 -36 -8Z') + shape('M31 -38C40 -38 46 -34 48 -31C42 -28 36 -28 32 -30Z') + shape('M-26 -8C-16 -18 4 -16 14 -10C8 2 -14 6 -26 -8Z') + '<circle cx="22" cy="-37" r="2.2" fill="#000" stroke="none"/>' + line('M10 -26Q20 -20 29 -24', 1.8), x, y, k, SW, 0, m);
  s += duck(724, 926, .86) + duck(906, 928, .72, -1) + duck(856, 936, .5, -1);
  // ---------- fetos arbóreos ----------
  const frond = (x, y, len, wid, a, bend, m = 9) => { // folha recortada, arqueada
    const cl = Array.from({ length: m * 2 + 1 }, (_, i) => { const t = i / (m * 2); return [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + bend * t * t]; }), q = sample(cl, 1), up = [], lo = [];
    for (let i = 0; i <= m * 2; i++) { const t = i / (m * 2), [X, Y, g] = q[Math.min(i, q.length - 1)], w = wid * Math.sin(Math.PI * Math.min(1, .16 + t * .84)) * (i % 2 ? 1 : .42) + .6, bk = i % 2 ? len * .035 : 0, P2 = (sg) => [X + Math.cos(g) * bk - Math.sin(g) * w * sg, Y + Math.sin(g) * bk + Math.cos(g) * w * sg]; up.push(P2(-1)); lo.unshift(P2(1)); }
    return shape(spline([...up, ...lo], true, .7)) + line(spline(cl.slice(0, -2).filter((_, i) => i % 2 === 0)), 1.8);
  };
  const treeFern = (x, y, h, L, seed) => { const q = rng(seed); let t = '', tr = shape(`M${x - 13} ${y + 4}C${x - 8} ${y - h * .3} ${x - 9} ${y - h * .7} ${x - 8} ${y - h}H${x + 9}C${x + 9} ${y - h * .7} ${x + 8} ${y - h * .3} ${x + 15} ${y + 4}Q${x} ${y + 9} ${x - 13} ${y + 4}Z`);
    for (let v = 14; v < h - 8; v += 15) tr += line(`M${x - 10} ${f(y - v)}Q${x} ${f(y - v + 7)} ${x + 10} ${f(y - v)}`, 1.8);
    for (const [a, l] of [[-1.5, .74], [-2.25, .92], [-.85, .92], [-2.85, 1], [-.3, 1], [-3.4, .84], [.26, .84]]) t += frond(x + 1, y - h, L * l * q.range(.95, 1.05), L * .19, a, L * l * (.3 + .34 * Math.abs(Math.cos(a))), 6);
    return tr + t + circle(x + 1, y - h, 7); };
  s += treeFern(128, 950, 146, 138, 7);
  s += treeFern(556, 968, 140, 128, 19);
  // ---------- cameleiras em flor ----------
  const lf = (x, y, l, a) => put(shape('M0 0C12 -16 34 -16 48 0C34 16 12 16 0 0Z') + line('M4 0H36', 1.8), x, y, l / 48, SW, a);
  const cam2 = (x, y, k, a) => put(flower([[6, 37, 34], [5, 25, 25]], 8, { rot: a }), x, y, k, SW);
  const camellia = (x, y, k) => { let t = ''; for (const [a, b, l, g] of [[-52, 8, 34, 160], [-46, -26, 34, 205], [-14, -48, 34, 260], [26, -44, 34, 300], [54, -14, 34, 345], [50, 18, 34, 25], [16, 40, 34, 80], [-26, 38, 34, 110]]) t += lf(x + a * k * .5, y + b * k * .5, l * k, g); return t; };
  s += C2(66, 940, 60, 40, 17, 1) + C2(204, 956, 56, 34, 16, 1);
  s += camellia(66, 912, 1.25) + cam2(66, 912, 1.1, 10) + camellia(196, 930, 1.1) + cam2(196, 930, 1, 40) + camellia(128, 952, 1) + cam2(128, 954, .92, 0);
  s += C2(690, 992, 60, 30, 15, 0) + camellia(660, 966, 1) + cam2(660, 966, .95, 20) + camellia(930, 984, 1.2) + cam2(930, 972, 1.05, 14) + camellia(738, 984, .9) + cam2(744, 974, .82, 50);
  // ---------- raposa no caminho ----------
  s += put(shape('M-30 0C-62 6 -86 -14 -80 -44C-78 -58 -68 -64 -62 -72C-60 -56 -48 -48 -46 -34C-44 -20 -34 -14 -22 -14Z') + line('M-80 -44C-72 -50 -62 -50 -56 -54', 1.8) +
    shape('M-30 2C-44 -20 -34 -50 -10 -62L16 -66C28 -48 26 -20 28 2Q24 8 14 4L10 -20L4 4Q-4 8 -8 4Q-20 8 -30 2Z') + line('M2 -50L8 -38L14 -30L18 -40', 1.8) +
    shape('M-14 -76L-16 -106L4 -94C10 -96 18 -96 24 -94L40 -108L40 -78C44 -70 40 -62 30 -56L14 -46L-2 -56C-12 -62 -16 -68 -14 -76Z') + line('M-14 -74C-6 -74 2 -66 14 -48C24 -66 32 -74 40 -76', 1.8) + '<circle cx="2" cy="-76" r="2.6" fill="#000" stroke="none"/><circle cx="25" cy="-76" r="2.6" fill="#000" stroke="none"/><path d="M9 -51H19L14 -45Z" fill="#000" stroke="none"/>', 284, 926, .78, SW, 0, -1);
  save('monumentos-pena', page(inside(rrect(30, 30, 940, 940, 20), s, { sw: 4.5 }), SW));
}

// =====================================================================================
// Acabamento: fecha a tinta as lascas de papel demasiado pequenas para pintar (mesma regra da app).
// =====================================================================================
async function acabamento(ids, min = 200) {
  const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await b.newPage();
  for (const id of ids) {
    const url = new URL(`../../paginas/${id}.svg`, import.meta.url), svg = readFileSync(url, 'utf8');
    const d = await p.evaluate(async ([svg, min]) => {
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
        if (px.length >= min) continue;
        const rows = new Map(); for (const q of px) { const y = Math.floor(q / N), X = q % N, r = rows.get(y) ?? [X, X]; rows.set(y, [Math.min(r[0], X), Math.max(r[1], X)]); }
        const k = 1000 / N, g = (v) => Math.round(v * 10) / 10;
        for (const [y, [a, z]] of rows) if (y % 2 === 0 || rows.size < 3) d += `M${g(a * k)} ${g((y + .5) * k)}h${g((z - a + 1) * k)}`;
      }
      return d;
    }, [svg, min]);
    if (d) writeFileSync(url, svg.replace(/<\/g><\/svg>$/, `<path d="${d}" stroke-width="1.6"/></g></svg>`));
  }
  await b.close();
}

const all = { evora, guimaraes, belem, pena };
const want = process.argv.slice(2), ids = Object.keys(all).filter((k) => !want.length || want.includes(k));
for (const k of ids) all[k]();
for (const k of ids) await acabamento([`monumentos-${k}`], { evora: 900 }[k] ?? 200);
