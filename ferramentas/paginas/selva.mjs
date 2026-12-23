// Tema SELVA E SAVANA: tucano (1), camaleão (2), leão (3), elefante (4).
// Uso: node ferramentas/paginas/selva.mjs [id ...]   (sem argumentos gera todas)
import { createRequire } from 'node:module';
import { spline, poly, sample, shape, line, circle, ellipse, place, ink, inside, leaf, flower, page, save, rng, lerp, f, TAU } from '../kit.mjs';

// ---------- Ferramentas locais ----------
/** Contorno fechado: spline suave que parte em bico nos pontos marcados com um terceiro valor (x, y, 1). */
function cs(pts, closed = true, k = 1) {
  const c = pts.findIndex((p) => p[2]);
  if (c < 0) return spline(pts, closed, k);
  const q = closed ? [...pts.slice(c), ...pts.slice(0, c), pts[c]] : pts;
  let d = '', from = 0;
  for (let i = 1; i < q.length; i++) if (q[i][2] || i === q.length - 1) {
    const s = spline(q.slice(from, i + 1), false, k);
    d += from ? s.slice(s.indexOf('C')) : s; from = i;
  }
  return d + (closed ? 'Z' : '');
}
const F = (pts, o) => shape(cs(pts), o);          // forma cheia
const L = (pts, sw) => line(cs(pts, false), sw);  // linha aberta
const dot = (x, y, r) => circle(x, y, r, { fill: '#000', sw: .1 });
/** Fita de largura variável ao longo de uma curva: { d, a, b, s } (contorno, lados, amostras). w(u) = largura. */
function tube(pts, w, per = 5) {
  const s = sample(pts, per), n = s.length - 1, a = [], b = [];
  s.forEach(([x, y, t], i) => {
    const h = (typeof w === 'function' ? w(i / n) : w) / 2;
    a.push([x + Math.sin(t) * h, y - Math.cos(t) * h]); b.push([x - Math.sin(t) * h, y + Math.cos(t) * h]);
  });
  const A = a.map((p) => [...p]), B = [...b].reverse().map((p) => [...p]);
  A[0][2] = 1; A[n][2] = 1; B[0][2] = 1; B[n][2] = 1;
  return { d: cs([...A, ...B]), a, b, s };
}
/** Costela-de-adão: pega em 0,0, ponta em +x. Lóbulos arredondados com fendas em gota até perto da nervura. */
function monstera(len, wid, n = 4, o = {}) {
  const { depth = .62, vein = 1, gap = .02, holes = 0 } = o;
  const side = (g) => {
    const H = sample([[0, 0], [-.1 * len, -.13 * wid], [-.13 * len, -.32 * wid], [0, -.5 * wid], [.25 * len, -.56 * wid], [.52 * len, -.46 * wid], [.76 * len, -.27 * wid], [.92 * len, -.09 * wid], [len, 0]].map(([x, y]) => [x, y * g]), 24);
    const N = H.length - 1, at = (t) => H[Math.max(0, Math.min(N, Math.round(t * N)))], out = [[0, 0, 1]], v = [];
    const cuts = Array.from({ length: n }, (_, i) => lerp(.42, .85, i / (n - 1)) + (g > 0 ? .012 : -.012));
    let t0 = 0;
    cuts.forEach((t, i) => {
      const p = at(t), dp = depth * (1 - i / n * .3), m = [p[0] - .2 * len, 0], q = [lerp(p[0], m[0], dp), lerp(p[1], m[1], dp)];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1]), ux = (p[0] - q[0]) / l, uy = (p[1] - q[1]) / l, w = len * gap * 1.25;
      const s1 = -uy * g < 0 ? 1 : -1, nx = uy * g * s1 * -1 * w, ny = -ux * g * s1 * -1 * w; // normal virada para o lóbulo anterior
      const a0 = i ? t0 + .035 : .07, a1 = t - gap - .025, k = i ? 2 : 5;
      for (let j = 0; j <= k; j++) out.push(at(lerp(a0, a1, j / k)).slice(0, 2));
      const A = at(t - gap), B = at(t + gap), z = (e, c) => [lerp(e[0], c[0], .16), lerp(e[1], c[1], .16)];
      const sg = Math.sign((A[0] - B[0]) * nx + (A[1] - B[1]) * ny) || 1;
      out.push(z(A, q), [q[0] + sg * nx, q[1] + sg * ny], [q[0] - ux * w * 1.2, q[1] - uy * w * 1.2], [q[0] - sg * nx, q[1] - sg * ny], z(B, q));
      const c = at((i ? t0 + t : .5) / 2 + (i ? 0 : .06)), mx = Math.max(.03 * len, c[0] - .2 * len);
      v.push([[mx, 0], [lerp(mx, c[0], .4), c[1] * .45], [lerp(mx, c[0], .72), c[1] * .74]]);
      t0 = t + gap;
    });
    out.push(at(t0 + .035).slice(0, 2), at((t0 + 1) / 2 + .01).slice(0, 2));
    return [out, v];
  };
  const [a, va] = side(1), [b, vb] = side(-1);
  let s = shape(cs([...a, [len, 0, 1], ...b.slice(1).reverse()])) + line(`M0 0Q${len * .5} ${wid * .02} ${len} 0`);
  if (vein) s += [...va, ...vb].map((p) => L(p)).join('');
  if (holes) for (let i = 1; i < n; i++) for (const g of [1, -1]) { const x = len * lerp(.08, .55, i / n); s += ellipse(x + len * .05, g * wid * .1, len * .035, wid * .02, -g * 48); }
  return s;
}
/** Pena de ponta redonda de p a q, com curvatura. */
function pena(p, q, w, o = {}) {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI, b = (o.bend ?? 0) * l, r = o.base ?? .5;
  const d = cs([[0, -w * r / 2, 1], [l * .4, -w * .48 + b], [l * .8, -w * .5 + b * .8], [l * .96, -w * .27 + b * .2], [l, 0], [l * .95, w * .28 + b * .2], [l * .78, w * .5 + b * .8], [l * .4, w * .48 + b], [0, w * r / 2, 1]]);
  return place(shape(d) + (o.shaft ? line(`M${f(l * (o.from ?? .3))} ${f(b * .9)}Q${f(l * .6)} ${f(b)} ${f(l * .84)} ${f(b * .5)}`) : ''), p[0], p[1], a);
}
/** Hibisco: cinco pétalas onduladas e estame comprido. */
function hibisco(R, rot = 0, o = {}) {
  let s = '';
  for (let i = 0; i < 5; i++) s += `<g transform="rotate(${f(rot + i * 72)})">` + F([[0, 0, 1], [R * .32, -R * .3], [R * .68, -R * .5], [R * .93, -R * .36], [R * .98, -R * .12], [R * 1.04, R * .08], [R * .94, R * .33], [R * .7, R * .42], [R * .34, R * .2]]) + L([[R * .3, -R * .02], [R * .52, -R * .06], [R * .74, -R * .03]]) + '</g>';
  const a = (rot + 36 + (o.st ?? 0)) * Math.PI / 180, e = [Math.cos(a) * R * .74, Math.sin(a) * R * .74];
  s += shape(tube([[0, 0], [e[0] * .5 - e[1] * .06, e[1] * .5 + e[0] * .06], e], (u) => R * (.15 - .05 * u), 4).d) + circle(0, 0, R * .17);
  for (const [t, k] of [[.78, .13], [.9, -.14], [1.1, .02]]) s += circle(e[0] * t - e[1] * k, e[1] * t + e[0] * k, R * .075);
  return s;
}
/** Folha comprida (bananeira/estrelícia) ao longo de uma curva, com nervura dupla e gomos. */
function blade(pts, w, o = {}) {
  const { ribs = 5, rib = 9, peak = .42, slant = .11 } = o;
  const prof = (u) => w * Math.pow(Math.sin(Math.PI * Math.pow(u, Math.log(.5) / Math.log(peak))), .75) + .5;
  const T = tube(pts, prof, 8), n = T.s.length - 1; let v = '';
  for (let i = 1; i <= ribs; i++) {
    const u = lerp(.06, .8, i / (ribs + .5)), j = Math.round(u * n), k = Math.min(n, Math.round((u + slant) * n));
    for (const e of [T.a, T.b]) { const c = T.s[j], q = e[k], m = [lerp(c[0], q[0], .5) - (T.s[k][0] - c[0]) * .12, lerp(c[1], q[1], .5) - (T.s[k][1] - c[1]) * .12]; v += line(`M${f(c[0])} ${f(c[1])}Q${f(m[0])} ${f(m[1])} ${f(q[0])} ${f(q[1])}`); }
  }
  const R = rib ? shape(tube(pts, (u) => rib * (1 - u) + 1.5, 4).d) : L(pts);
  return inside(T.d, v + R);
}

/** Passa a tinta as lascas demasiado pequenas para pintar (cantos entre madeixas, folhas, etc.), como faria um aparo. */
let nav;
async function entintar(svg, max = 199) {
  nav ??= await createRequire(import.meta.url)('playwright').chromium.launch();
  const p = await nav.newPage();
  const d = await p.evaluate(async ([svg, max]) => {
    const N = 2048, img = new Image();
    await new Promise((ok) => { img.onload = ok; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
    const px = x.getImageData(0, 0, N, N).data, seen = new Uint8Array(N * N), st = []; let d = '';
    for (let i = 0; i < N * N; i++) if ((235 - px[i * 4]) * 255 / 175 > 100) seen[i] = 1;
    for (let i = 0; i < N * N; i++) {
      if (seen[i]) continue;
      const reg = []; let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; st.push(i); seen[i] = 1;
      while (st.length) { const q = st.pop(), X = q % N, Y = (q - X) / N; n++; if (n <= max) reg.push(q); sx += X; sy += Y; sxx += X * X; syy += Y * Y; sxy += X * Y;
        for (const [k, ok] of [[q - 1, X > 0], [q + 1, X < N - 1], [q - N, Y > 0], [q + N, Y < N - 1]]) if (ok && !seen[k]) { seen[k] = 1; st.push(k); } }
      if (n > max) continue;
      const a = sxx / n - (sx / n) ** 2, b = syy / n - (sy / n) ** 2, m = sxy / n - sx / n * sy / n, D = Math.sqrt((a - b) ** 2 / 4 + m * m), e = Math.sqrt(((a + b) / 2 + D + .1) / ((a + b) / 2 - D + .1));
      if (n > 40 && e < 1.35) continue; // bolinhas propositadas ficam
      reg.sort((p, q) => p - q);
      for (let j = 0; j < reg.length;) { let k = j; while (reg[k + 1] === reg[k] + 1) k++; const X = reg[j] % N, Y = (reg[j] - X) / N; d += `M${((X + .3) / 2.048).toFixed(1)} ${((Y + .5) / 2.048).toFixed(1)}h${((k - j + .4) / 2.048).toFixed(1)}`; j = k + 1; }
    }
    return d;
  }, [svg, max]);
  await p.close();
  return svg.replace('</g></svg>', `<path d="${d}" stroke-width="1.1" fill="none"/></g></svg>`);
}

/** O tucano sem cauda; q multiplica a espessura do contorno (para o usar em ponto pequeno). */
function ave(q = 1) {
  let s = '';
  // corpo
  s += F([[462, 178, 1], [505, 150], [562, 143], [616, 162], [654, 208], [672, 270], [690, 340], [724, 430], [752, 540], [754, 650], [716, 730], [640, 772], [556, 768], [478, 716], [426, 630], [404, 530], [418, 440], [462, 376, 1]], { sw: 7 * q });
  s += L([[590, 150], [628, 220], [634, 310], [604, 400], [544, 470], [478, 504], [406, 512]]);
  s += L([[600, 500], [540, 540], [470, 560], [411, 566]]);
  s += L([[596, 660], [560, 690], [525, 712]]);
  // asa: primárias, coberteiras, ombro
  for (const [q, w, b] of [[[820, 836], 80, .02], [[786, 806], 76, .05], [[742, 768], 78, .06], [[694, 722], 78, .07], [[648, 664], 76, .08]]) s += pena([690, 480], q, w, { bend: -b, base: .5 });
  for (const [p, q, w] of [[[700, 440], [774, 602], 66], [[690, 420], [736, 600], 68], [[664, 410], [690, 590], 70], [[640, 410], [640, 566], 70]]) s += pena(p, q, w, { base: .9 });
  s += F([[648, 316, 1], [690, 352], [728, 420], [752, 500], [730, 522], [704, 502], [682, 524], [654, 500], [628, 512], [604, 484], [600, 420], [616, 360]]);
  // patas
  for (const [x, y] of [[548, 764], [636, 748]]) for (const k of [1, 0]) {
    const X = x + k * 34, Y = y - k * 5;
    s += F([[X - 16, Y - 8], [X + 4, Y - 18], [X + 20, Y - 4], [X + 20, Y + 34], [X + 10, Y + 58], [X - 8, Y + 58], [X - 18, Y + 34]]) + F([[X - 9, Y + 50, 1], [X + 1, Y + 45], [X + 11, Y + 49, 1], [X + 6, Y + 68], [X - 4, Y + 82, 1], [X - 9, Y + 66]]);
  }
  // bico
  s += F([[468, 172, 1], [390, 140], [290, 144], [196, 192], [126, 280], [96, 384], [106, 402], [140, 374], [214, 366], [330, 382], [472, 388, 1], [486, 280]], { sw: 7 * q });
  s += L([[474, 296], [360, 280], [240, 298], [140, 374]]);
  s += L([[474, 222], [380, 196], [290, 206], [214, 252], [180, 300]]);
  s += L([[128, 278], [168, 288], [194, 330]]);
  s += F([[462, 168, 1], [488, 176], [502, 280], [486, 384], [460, 390, 1], [472, 280]]);
  // olho
  s += F([[497, 214, 1], [540, 196], [590, 214], [608, 262], [594, 312], [552, 338], [498, 326, 1]]);
  s += circle(550, 264, 32) + dot(550, 264, 20) + circle(543, 256, 6.5, { sw: .1 });
  return s;
}

// ---------- 1. Tucano ----------
function tucano() {
  let s = '';
  s += circle(486, 500, 446);
  // folhagem de fundo
  s += place(monstera(430, 400, 4), 1010, 60, 148);
  s += blade([[150, 850], [100, 740], [62, 610], [52, 440]], 150, { ribs: 2, rib: 0 });
  s += blade([[700, 1040], [830, 960], [930, 870], [975, 750]], 190, { ribs: 2, rib: 0, peak: .55 });
  // cauda
  s += pena([735, 690], [850, 960], 84);
  s += pena([700, 690], [778, 978], 88, { shaft: 1, from: .5 });
  s += pena([660, 700], [700, 960], 84, { shaft: 1, from: .5 });
  // ramo
  const br = tube([[-20, 868], [160, 822], [330, 806], [520, 780], [700, 752], [860, 705], [1020, 668]], (u) => 78 - 14 * u);
  s += shape(br.d);
  s += L([[330, 822], [400, 812], [460, 806]]) + L([[850, 708], [910, 690], [960, 680]]);
  s += ave();
  // flor à frente
  s += place(leaf(190, 96, 0, 10), 190, 850, -28) + place(leaf(178, 90, -1, 8), 160, 850, 188);
  s += place(hibisco(122, -20, { st: 28 }), 190, 842);
  return page(s, 5.5);
}

// ---------- Motivos ----------
/** Borboleta de asas abertas, cabeça para -y, envergadura ~2*R. fino = mais pormenor. */
function borboleta(R, fino = 1) {
  let w = F([[0, R * .02, 1], [R * .3, R * .02], [R * .68, R * .14], [R * .78, R * .42], [R * .58, R * .74], [R * .36, R * .82], [R * .2, R * .5]]);
  w += F([[0, -R * .08, 1], [R * .3, -R * .5], [R * .74, -R * .74], [R * 1.02, -R * .66], [R * .98, -R * .3], [R * .76, R * .02], [R * .4, R * .12], [0, R * .06, 1]]);
  w += F([[R * .16, -R * .12, 1], [R * .42, -R * .44], [R * .72, -R * .54], [R * .74, -R * .28], [R * .5, -R * .04]]);
  if (fino) w += L([[R * .16, -R * .12], [R * .44, -R * .22], [R * .74, -R * .3]]) + circle(R * .87, -R * .55, R * .06) + circle(R * .87, -R * .33, R * .055);
  w += F([[R * .22, R * .2, 1], [R * .46, R * .22], [R * .56, R * .42], [R * .42, R * .58]]);
  return w + `<g transform="scale(-1 1)">${w}</g>` + L([[R * .03, -R * .3], [R * .12, -R * .56], [R * .28, -R * .72]]) + L([[-R * .03, -R * .3], [-R * .12, -R * .56], [-R * .28, -R * .72]])
    + ellipse(0, R * .06, R * .085, R * .36) + circle(0, -R * .28, R * .1);
}

// ---------- 2. Camaleão ----------
function camaleao() {
  let s = '';
  // horizonte e sol
  s += circle(612, 300, 236);
  s += F([[-20, 590, 1], [120, 540], [300, 552], [520, 590], [760, 470], [900, 420], [1020, 440, 1], [1020, 1020, 1], [-20, 1020, 1]]);
  // folhagem de fundo
  s += place(monstera(420, 400, 4), 1010, -10, 140);
  s += blade([[640, -40], [520, 24], [400, 52], [262, 36]], 120, { ribs: 3, rib: 0 });
  s += blade([[440, 1030], [480, 920], [560, 838], [664, 796]], 130, { ribs: 4, rib: 0 });
  s += blade([[330, 1030], [350, 910], [400, 820], [486, 756]], 116, { ribs: 3, rib: 0 });
  // ramo
  const ramo = (u) => 62 - 10 * u;
  s += shape(tube([[-20, 742], [150, 712], [320, 712], [520, 690], [720, 664], [880, 612], [1020, 580]], ramo).d);
  s += L([[60, 726], [110, 716], [150, 712]]) + L([[440, 708], [500, 700], [560, 696]]) + L([[800, 640], [850, 624], [880, 612]]);
  // pata: duas pinças que agarram o ramo
  const pe = (x, y, a = 0) => place(
    [[-25, 44], [25, 44]].map(([u, v]) => F([[u - 12, v - 6, 1], [u + 12, v - 6, 1], [u + 6, v + 14], [u - 2, v + 30, 1], [u - 8, v + 14]])).join('')
    + F([[4, -14], [26, -8], [38, 14], [38, 42], [24, 52], [10, 40], [4, 14]]) + F([[-4, -14], [-24, -8], [-36, 14], [-36, 42], [-22, 52], [-8, 40], [-2, 14]]), x, y, a);
  const perna = (pts, w0, w1, listas = 0) => {
    const T = tube(pts, (u) => lerp(w0, w1, Math.min(1, u * 1.25))), n = T.s.length - 1, [x, y, t] = T.s[0], c = (k, a) => [x + Math.cos(t + a) * w0 * k, y + Math.sin(t + a) * w0 * k];
    let o = shape(cs([...T.b].reverse().map((p, i) => i ? p : [...p, 1]).concat([c(.62, 2.5), c(.66, Math.PI), c(.62, -2.5)], T.a.map((p, i) => i === n ? [...p, 1] : p))));
    for (let i = 0; i < listas; i++) { const j = n - 3 - i * 2, a = T.a[j], b = T.b[j], m = T.s[j]; o += line(`M${f(a[0])} ${f(a[1])}Q${f(m[0] + Math.cos(m[2]) * 12)} ${f(m[1] + Math.sin(m[2]) * 12)} ${f(b[0])} ${f(b[1])}`); }
    return o;
  };
  // patas de trás (lado de lá)
  s += perna([[330, 480], [262, 570], [212, 690]], 66, 36) + pe(208, 694, -4);
  s += perna([[710, 480], [772, 570], [752, 646]], 80, 34) + pe(752, 650, -8);
  // crista dorsal
  const dorso = [[352, 268], [400, 288], [450, 262], [530, 236], [620, 252], [696, 322], [752, 404], [820, 452]];
  const cr = sample(dorso, 6);
  for (let i = 9; i < cr.length - 2; i += 2) { const [x, y, t] = cr[i], h = 26 * Math.sin(Math.PI * Math.min(.9, i / cr.length + .1)) + 8; s += F([[x - Math.cos(t) * 17, y - Math.sin(t) * 17 + 8, 1], [x + Math.sin(t) * h - 2, y - Math.cos(t) * h, 1], [x + Math.cos(t) * 17, y + Math.sin(t) * 17 + 8, 1]]); }
  // silhueta: corpo + cauda em espiral
  const C = [796, 800], cauda = [[720, 470], [800, 492], [872, 556], [920, 650]];
  for (let i = 0; i <= 15; i++) { const u = i / 15, a = -.18 + u * TAU * 1.72, R = lerp(146, 24, Math.pow(u, .92)); cauda.push([C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R]); }
  const T = tube(cauda, (u) => 12 + 104 * Math.pow(1 - u, 1.5), 4), n = T.a.length;
  const corpo = [[112, 428], [142, 380], [198, 332], [262, 262], [312, 200], [342, 180], [364, 206], [380, 250], [392, 290, 1], [450, 262], [530, 236], [620, 252], [696, 322], [748, 400], ...T.a.slice(5, n - 1), T.s[n - 1].slice(0, 2), ...[...T.b].reverse().slice(1, n - 17), [899, 766], [888, 700], [852, 636], [804, 598], [742, 578], [690, 572], [620, 606], [520, 622], [430, 598], [352, 548], [280, 530], [205, 520], [142, 482]];
  const D = cs(corpo);
  let p = '';
  // faixas do corpo
  const faixa = (x0, x1, b, body) => inside(cs([[x0, 200, 1], [x0 + b, 410], [x0 - 10, 650, 1], [x1 - 10, 650, 1], [x1 + b, 410], [x1, 200, 1]]), body);
  const col = (x, b, fn, y0 = 240, y1 = 620, dy = 40) => { let o = ''; for (let y = y0, i = 0; y <= y1; y += dy, i++) o += fn(x + b * (1 - ((y - 410) / 220) ** 2), y, i); return o; };
  p += faixa(418, 470, 26, col(444, 26, (x, y, i) => ellipse(x, y, 13, 13), 240, 520));
  p += faixa(506, 562, 26, col(534, 26, (x, y) => F([[x, y - 26, 1], [x + 21, y], [x, y + 26, 1], [x - 21, y]]) + circle(x, y, 8), 250, 620, 56));
  p += faixa(598, 652, 22, col(625, 22, (x, y) => ellipse(x, y, 13, 13), 240, 460));
  p += faixa(686, 726, 18, '');
  // anéis da cauda
  for (let i = 12; i < n - 24; i += i < 26 ? 5 : 6) {
    const j = i + 2, A = T.a, B = T.b, m = T.s;
    const q = (k, h) => [m[k][0] + Math.cos(m[k][2]) * h, m[k][1] + Math.sin(m[k][2]) * h];
    p += F([[...A[i], 1], q(i, 9), [...B[i], 1], [...B[j], 1], q(j, 9), [...A[j], 1]]);
    if (i < 34) p += circle(...q(i + 3.5 | 0, 12), 9 - i * .04);
  }
  s += inside(D, p, { sw: 5.5 });
  // cabeça
  s += L([[392, 290], [412, 370], [398, 460], [352, 548]]);
  s += L([[114, 442], [168, 462], [240, 474], [300, 462], [338, 428]]);
  s += F([[348, 206, 1], [354, 270], [340, 330], [300, 352], [286, 318], [300, 256]]);
  s += L([[288, 300], [318, 296], [352, 286]]) + L([[318, 246], [334, 246], [352, 238]]);
  s += circle(238, 392, 58);
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .1; s += line(`M${f(238 + Math.cos(a) * 38)} ${f(392 + Math.sin(a) * 38)}L${f(238 + Math.cos(a) * 58)} ${f(392 + Math.sin(a) * 58)}`); }
  s += circle(238, 392, 38) + circle(234, 390, 20) + dot(231, 389, 11.5) + circle(227, 385, 3.6, { sw: .1 });
  s += dot(142, 408, 5);
  for (const [x, y, q] of [[196, 496, 8], [228, 502, 10], [262, 504, 11], [298, 504, 12], [336, 502, 13]]) s += circle(x, y, q);
  s += circle(352, 392, 15) + circle(374, 432, 12) + circle(368, 352, 11);
  s += circle(700, 452, 22) + circle(700, 452, 10);
  // patas deste lado
  s += perna([[396, 460], [440, 575], [396, 694]], 74, 38, 3) + circle(396, 452, 14) + circle(414, 488, 10) + pe(394, 696, 2);
  s += perna([[694, 470], [596, 570], [640, 666]], 96, 40, 2) + circle(706, 458, 19) + circle(668, 488, 14) + circle(636, 517, 10) + pe(642, 668, -6);
  // flor e folhas à frente
  s += place(leaf(230, 100, 3, 14), 160, 860, -24) + place(leaf(200, 96, 3, -12), 150, 880, 40) + place(leaf(200, 96, 3, 10), 130, 850, 200) + place(leaf(170, 90, 3, 10), 140, 880, 120);
  s += place(hibisco(120, -8, { st: 28 }), 150, 860);
  s += place(borboleta(96, 0), 132, 176, -26);
  return page(s, 4);
}

// ---------- 3. Leão ----------
/** Caminho que sai de (x, y) na direção ang, roda turn radianos e, no fim, volta para trás (flick). */
function fluxo(x, y, ang, len, turn, flick = .5, N = 7) {
  const c = [[x, y]]; let X = x, Y = y;
  for (let i = 1; i <= N; i++) { const u = (i - .5) / N, q = Math.min(1, u / .7), a = ang + turn * q * q * (3 - 2 * q) - turn * flick * Math.max(0, u - .62) / .38 * 1.5; X += Math.cos(a) * len / N; Y += Math.sin(a) * len / N; c.push([X, Y]); }
  return c;
}
/** Madeixa fechada, larga a meio e em bico, dividida em mechas que morrem na borda. */
function madeixa(c, w, fios = 2) {
  const T = tube(c, (u) => w * (u < .4 ? lerp(.55, 1, Math.sin(u / .4 * Math.PI / 2)) : Math.pow(Math.cos((u - .4) / .6 * Math.PI / 2), .85)) + .01, 2), n = T.s.length - 1;
  let g = shape(cs([[...T.a[0], 1], ...T.a.slice(1, n), [...T.s[n].slice(0, 2), 1], ...T.b.slice(1, n).reverse(), [...T.b[0], 1]]));
  const fio = (h0, h1, e) => L(T.a.slice(0, e + 1).map((p, i) => { const h = lerp(h0, h1, Math.pow(i / e, 2.2)); return [lerp(p[0], T.b[i][0], h), lerp(p[1], T.b[i][1], h)]; }));
  if (fios === 'folha') { // a madeixa vira folha: nervura e gomos
    g += fio(.5, .5, n);
    for (const u of [.18, .32, .46, .6, .73]) for (const [E, h] of [[T.a, 0], [T.b, 1]]) { const m = T.s[Math.round(u * n)], q = E[Math.min(n, Math.round((u + .13) * n))]; g += line(`M${f(m[0])} ${f(m[1])}Q${f(lerp(m[0], q[0], .6) - Math.cos(m[2]) * 4)} ${f(lerp(m[1], q[1], .6) - Math.sin(m[2]) * 4)} ${f(q[0])} ${f(q[1])}`); }
    return g;
  }
  if (fios === 'contas') { // fila de contas a diminuir
    let S = sample(c, 24), acc = 0, prox = w * .5;
    for (let i = 1; i < S.length; i++) { acc += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); const u = i / (S.length - 1), R = w * .2 * (u < .4 ? 1 : Math.cos((u - .4) / .6 * Math.PI / 2)); if (acc > prox && R > 5) { g += circle(S[i][0], S[i][1], R); prox = acc + R * 2 + 7; } }
    return g;
  }
  if (fios > 0) g += fio(.36, 0, Math.round(n * .72));
  if (fios > 1) g += fio(.68, 1, Math.round(n * .84));
  return g;
}
/** Raminho com folhas alternadas ao longo de um caminho e folha na ponta. */
function raminho(c, l, w, o = {}) {
  const S = sample(c, 6), n = S.length - 1, k = o.pares ?? 4; let g = L(c, o.sw);
  for (let i = 0; i < k; i++) { const u = lerp(o.de ?? .3, .88, i / (k - 1)), [x, y, t] = S[Math.round(u * n)], q = l * (1 - u * .3); for (const e of [1, -1]) g += place(leaf(q, w * (1 - u * .2), -1, 0) + line(`M0 0L${f(q * .62)} 0`), x, y, t * 180 / Math.PI + e * (58 - 14 * u)); }
  return g + place(leaf(l * .95, w, -1) + line(`M0 0L${f(l * .6)} 0`), S[n][0], S[n][1], S[n][2] * 180 / Math.PI);
}
/** Flor redonda de pétalas largas com miolo de sementes. */
const margarida = (R, n = 9, rot = 0) => flower([[n, R, R * .42]], R * .34, { rot, crease: 1 }) + circle(0, 0, R * .17);
function leao() {
  const r = rng(23); let s = '';
  const cx = 500, cy = 400, rot = -4;
  const caminho = (g, k, len, j = 0) => { // g em graus: 0 = direita, 90 = baixo
    const a = g * Math.PI / 180, x = cx + Math.cos(a) * 175 * k, y = cy + 45 + Math.sin(a) * 235 * k, dir = Math.cos(a) >= 0 ? 1 : -1;
    const alvo = dir > 0 ? Math.PI / 2 - a : Math.PI / 2 - a, turn = alvo * .52;
    return fluxo(x, y, a, len, turn + dir * .12 + j, .75);
  };
  const camada = (gs, k, len, w, fios) => gs.map((g) => [Math.sin(g * Math.PI / 180), g]).sort((p, q) => q[0] - p[0]).map(([v, g]) => {
    return madeixa(caminho(g + r.range(-3, 3), k, len * (1 + .12 * v) * r.range(.86, 1.14), r.range(-.12, .12)), w * r.range(.9, 1.15), Array.isArray(fios) ? fios[Math.floor(r() * fios.length)] : fios);
  }).join('');
  const arco = (n, off = 0) => { const o = []; for (let i = 0; i < n; i++) { const u = (i + .5 + off) / n; o.push(-90 + 6 + u * 172, 270 - 6 - u * 172); } return o; };
  // folhas grandes atrás de tudo
  for (const [x, y, a, l, w] of [[210, 210, 222, 270, 150], [800, 210, 318, 280, 150], [860, 720, 40, 260, 150], [130, 720, 140, 260, 150], [150, 430, 186, 220, 130], [860, 470, -6, 220, 130]]) s += place(leaf(l, w, 4, r.range(-22, 22)), x, y, a);
  for (const g of [-62, -20, 28, 200, 158, 243]) s += raminho(caminho(g, 1.2, 330), 74, 42);
  s += camada(arco(9), 1.1, 330, 94, ['folha', 2, 'folha', 2]);
  s += camada(arco(9, .45), .95, 260, 86, [2, 'contas', 2, 2, 'folha']);
  // topete
  for (const [g, l, t, w] of [[-104, 250, -.5, 84], [-74, 262, .55, 84], [-92, 290, .28, 92]]) s += madeixa(fluxo(cx + Math.cos(g * Math.PI / 180) * 110, 270, g * Math.PI / 180, l, t, 1.5), w, 2);
  for (const [g, l, t, w] of [[-118, 190, -.75, 76], [-60, 190, .75, 76], [-84, 200, -.4, 80]]) s += madeixa(fluxo(cx + Math.cos(g * Math.PI / 180) * 130, 290, g * Math.PI / 180, l, t, 1.4), w, 2);
  // orelhas
  const par = (g) => g + `<g transform="scale(-1 1)">${g}</g>`;
  let c = par(F([[104, -90, 1], [118, -176], [158, -228], [214, -240], [258, -206], [262, -148], [210, -70, 1]], { sw: 4 }) + F([[136, -96, 1], [148, -166], [182, -200], [220, -194], [232, -152], [196, -84, 1]]) + F([[140, -80, 1], [154, -134], [172, -168, 1], [182, -138], [206, -162, 1], [204, -120], [184, -74, 1]]));
  s += place(c, cx, cy, rot);
  s += camada(arco(8, .25), .8, 180, 70, 1);
  for (const [x, a, t, l] of [[-70, -128, -1, 130], [74, -52, 1, 130], [-34, -108, -.7, 130], [40, -72, .7, 130], [4, -94, .5, 140]]) s += madeixa(fluxo(cx + x - 10, 262 + Math.abs(x) * .2, a * Math.PI / 180, l, t, 1.2), 60, 1);
  // cara
  c = '';
  // contorno: testa lisa com tufos no cimo, faces em tufos compridos que caem para a juba
  const lado = [[0, -172, 1], [10, -182], [36, -200, 1], [36, -178], [54, -158, 1], [72, -176], [104, -182, 1], [98, -160], [110, -138, 1], [142, -98], [158, -48], [166, -6], [170, 30, 1],
    [196, 52], [214, 100, 1], [194, 86], [176, 86, 1], [204, 112], [220, 170, 1], [196, 150], [172, 148, 1], [196, 176], [204, 238, 1], [180, 212], [152, 208, 1], [170, 238], [166, 298, 1], [148, 272], [120, 264, 1], [130, 296], [114, 344, 1], [104, 320], [80, 312, 1], [80, 340], [56, 376, 1], [50, 350], [30, 336, 1], [22, 366], [0, 396, 1]];
  c += F([...lado, ...lado.slice(1, -1).reverse().map(([x, y, k]) => [-x, y, k])], { sw: 4.5 });
  // testa
  c += par(F([[10, -78, 1], [34, -112], [74, -130], [112, -116, 1], [84, -90], [46, -74]]) + F([[14, -124, 1], [36, -146], [62, -154], [92, -142, 1], [60, -130]]));
  c += F([[0, -62, 1], [-18, -94], [0, -134, 1], [18, -94]]) + circle(0, -95, 7.5) + circle(0, -148, 10);
  // arcada
  c += par(F([[24, -22, 1], [40, -48], [82, -66], [130, -58], [160, -26, 1], [126, -40], [84, -42], [50, -22]]));
  // olhos: íris grande, pálpebra pesada, risca lacrimal
  const olho = cs([[36, 36, 1], [50, 4], [76, -17], [108, -18], [140, -2, 1], [122, 20], [96, 30], [64, 28]]);
  c += par(inside(olho, circle(90, 4, 32) + dot(90, 3, 14.5), { sw: 7 }) + ink([[37, 34], [34, 60], [44, 96]], 10, { start: .8, end: .1, peak: .2 }));
  c += circle(95, -5, 5, { sw: .1 }) + circle(-83, -5, 5, { sw: .1 });
  // cana do nariz
  c += par(L([[24, -24], [28, 6], [36, 36]]) + L([[42, 84], [50, 118], [66, 146]]));
  c += F([[0, -34, 1], [-13, 20], [0, 112, 1], [13, 20]]);
  // queixo, almofadas, nariz
  c += F([[-60, 268, 1], [-54, 306], [-28, 328], [0, 332], [28, 328], [54, 306], [60, 268, 1]]);
  c += par(F([[0, 190, 1], [44, 156], [88, 150], [130, 172], [150, 214], [134, 258], [90, 280], [42, 272], [0, 244, 1]], { sw: 3.8 }));
  c += F([[-72, 146, 1], [-38, 132], [0, 140], [38, 132], [72, 146, 1], [72, 168], [48, 194], [18, 206], [0, 214], [-18, 206], [-48, 194], [-72, 168]], { sw: 4.2 });
  c += par(shape(cs([[24, 184, 1], [38, 166], [58, 164], [64, 172], [48, 186]]), { fill: '#000' }));
  c += par([[74, 200], [100, 194], [124, 204], [66, 222], [94, 220], [120, 230], [84, 244]].map(([x, y]) => dot(x, y, 3.8)).join(''));
  // maçãs do rosto
  c += par(F([[62, 106, 1], [102, 102], [138, 78], [160, 38, 1], [162, 84], [134, 118], [94, 126]]) + L([[62, 106], [108, 114], [142, 92]]) + circle(128, 140, 7.5) + circle(148, 126, 6.5));
  s += place(c, cx, cy, rot);
  // flores
  s += place(leaf(130, 66, 3), 210, 760, 160) + place(leaf(130, 66, 3), 250, 820, 70) + place(hibisco(104, 10, { st: 0 }), 236, 760);
  s += place(margarida(56, 9), 336, 862) + place(margarida(42, 8, 10), 138, 650);
  s += place(leaf(130, 64, 3), 870, 190, -75) + place(leaf(130, 64, 3), 890, 240, 12) + place(hibisco(84, 40, { st: 28 }), 856, 236) + place(margarida(46, 8, 10), 792, 318);
  return page(s, 3);
}

// ---------- 4. Elefante ----------
/** Contas ao longo de uma curva, espaçadas pelo comprimento. */
function contas(pts, R, passo, fn = (x, y) => circle(x, y, R)) {
  const S = sample(pts, 40); let g = '', acc = 0, prox = passo / 2;
  for (let i = 1; i < S.length; i++) { acc += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); if (acc >= prox) { g += fn(...S[i]); prox += passo; } }
  return g;
}
const gota = (l, w) => F([[0, 0, 1], [l * .55, -w * .5], [l * .9, -w * .34], [l, 0], [l * .9, w * .34], [l * .55, w * .5]]);
const sino = (x, y, q = 1) => circle(x, y + 3 * q, 3.4 * q) + F([[x - 4 * q, y + 7 * q], [x + 4 * q, y + 7 * q], [x + 8 * q, y + 18 * q], [x + 11 * q, y + 24 * q, 1], [x - 11 * q, y + 24 * q, 1], [x - 8 * q, y + 18 * q]]) + circle(x, y + 27 * q, 3.6 * q);
/** Paisley com gota interior e contas. */
const paisley = (q) => F([[0, 46], [-26, 34], [-32, 6], [-16, -18], [6, -30], [18, -48], [10, -62, 1], [36, -50], [40, -18], [36, 18], [24, 38]].map(([x, y, k]) => [x * q, y * q, k])) + F([[0, 30], [-14, 20], [-16, 4], [-4, -10], [12, -16], [20, -4], [18, 18]].map(([x, y]) => [x * q, y * q])) + circle(2 * q, 10 * q, 7 * q);
/** Folha de palmeira: folíolos compridos dos dois lados da nervura. */
function palma(pts, n, l, w, o = {}) {
  const S = sample(pts, 12), N = S.length - 1; let g = '';
  for (let i = n; i >= 0; i--) { const u = lerp(o.de ?? .16, .97, i / n), [x, y, t] = S[Math.round(u * N)], q = l * Math.pow(Math.sin(Math.PI * lerp(.22, .9, u)), .7); for (const e of [1, -1]) g += place(leaf(q, w, -1, e * -6) , x, y, t * 180 / Math.PI + e * lerp(66, 26, u)); }
  return g + shape(tube(pts, (u) => 8 * (1 - u) + 2, 5).d);
}
/** Folha em coração com faixa interior. */
function coracao(R, v = 3) {
  const c = (q) => [[-R * .02 * q, 0, 1], [-R * .2 * q, -R * .26 * q], [-R * .1 * q, -R * .52 * q], [R * .2 * q, -R * .56 * q], [R * .6 * q, -R * .3 * q], [R * q, 0, 1], [R * .6 * q, R * .3 * q], [R * .2 * q, R * .56 * q], [-R * .1 * q, R * .52 * q], [-R * .2 * q, R * .26 * q]];
  let g = ''; for (let i = 0; i < v; i++) { const x = R * (.02 + i * .2); for (const e of [1, -1]) g += line(`M${f(x)} 0Q${f(x + R * .05)} ${f(e * R * .18)} ${f(x + R * .22)} ${f(e * R * .5)}`); }
  return F(c(1)) + place(inside(cs(c(.74)), g + line(`M0 0H${f(R)}`)), R * .07, 0) + line(`M0 0H${f(R * .1)}`);
}
/** Ave-do-paraíso: bico horizontal com pétalas em leque. */
function estrelicia(q = 1) {
  const g = [[-150, 62], [-122, 76], [-92, 80], [-62, 70]].map(([a, l]) => place(leaf(l * q, 24 * q, 0), 4 * q, -6 * q, a)).join('');
  return shape(tube([[0, 160 * q], [4 * q, 70 * q], [0, 0]], 10 * q).d) + g + F([[-26 * q, 4 * q, 1], [0, -14 * q], [36 * q, -12 * q], [96 * q, -22 * q, 1], [52 * q, 10 * q], [10 * q, 20 * q]]) + L([[-26 * q, 4 * q], [20 * q, 2 * q], [70 * q, -14 * q]]);
}
function macaco() { // cabeça em 0,0; as mãos agarram um ramo que passa em y ~ 74
  let g = shape(tube([[30, 80], [64, 120], [58, 176], [20, 190], [4, 160], [26, 146]], (u) => 15 - 6 * u).d);
  g += F([[-40, 30], [-46, 80], [-30, 112], [0, 120], [34, 112], [50, 78], [40, 30]]) + F([[-20, 50], [-24, 84], [0, 100], [24, 84], [20, 50]]);
  for (const e of [-1, 1]) g += circle(e * 44, 0, 15) + circle(e * 45, 1, 8);
  g += F([[-40, 4], [-34, -28], [-14, -42], [-4, -52, 1], [4, -42], [30, -32], [40, 2], [30, 30], [0, 42], [-30, 30]], { sw: 3.2 });
  g += F([[0, -20, 1], [16, -28], [30, -14], [26, 8], [30, 24], [14, 34], [0, 35], [-14, 34], [-30, 24], [-26, 8], [-30, -14], [-16, -28]]);
  for (const e of [-1, 1]) g += circle(e * 13.5, -5, 10) + dot(e * 12.5, -5, 6) + circle(e * 12.5 - 2, -7.5, 2.6, { sw: .1 });
  return g + dot(-3.5, 11, 1.9) + dot(3.5, 11, 1.9) + L([[-15, 20], [-6, 27], [6, 27], [15, 20]]) ;
}
const maos = () => [-1, 1].map((e) => F([[e * 26, 36, 1], [e * 48, 40], [e * 62, 56], [e * 64, 76], [e * 60, 92], [e * 46, 97], [e * 35, 88], [e * 39, 70], [e * 34, 58], [e * 20, 50, 1]], { sw: 2.8 }) + L([[e * 52, 82], [e * 52, 94]]) + L([[e * 43, 82], [e * 42, 94]])).join('');
function tigre(q = 1) { // cara a espreitar
  const P = (a) => a.map(([x, y, k]) => [x * q, y * q, k]), par = (h) => h(1) + h(-1);
  let g = par((e) => circle(e * 40 * q, -42 * q, 18 * q) + circle(e * 40 * q, -42 * q, 9 * q));
  g += F(P([[0, -54], [34, -48], [56, -20], [58, 8], [70, 24, 1], [54, 28], [56, 44, 1], [34, 48], [0, 58], [-34, 48], [-56, 44, 1], [-54, 28], [-70, 24, 1], [-58, 8], [-56, -20], [-34, -48]]), { sw: 3.2 });
  g += par((e) => F(P([[e * 57, -14, 1], [e * 38, -12], [e * 34, -4, 1], [e * 46, -1], [e * 59, 3, 1]])) + F(P([[e * 60, 12, 1], [e * 40, 14], [e * 36, 20, 1], [e * 48, 23], [e * 58, 25, 1]])) + F(P([[e * 6, -53, 1], [e * 7, -38], [e * 16, -30, 1], [e * 20, -40], [e * 20, -53, 1]])));
  g += par((e) => F(P([[e * 9, -2, 1], [e * 18, -14], [e * 32, -10, 1], [e * 26, 0], [e * 16, 2]])) + dot(e * 20 * q, -6 * q, 5 * q));
  g += par((e) => F(P([[0, 22, 1], [e * 14, 16], [e * 28, 24], [e * 26, 38], [e * 12, 42], [0, 34, 1]])));
  return g + F(P([[-11, 12, 1], [0, 8], [11, 12, 1], [0, 24, 1]]), { fill: '#000' });
}
function sapo() { // sentado, de frente
  const par = (h) => h(1) + h(-1);
  let g = par((e) => F([[e * 26, 40], [e * 52, 14], [e * 68, 32], [e * 60, 56], [e * 34, 62]]) + F([[e * 40, 62, 1], [e * 60, 54], [e * 78, 64, 1], [e * 70, 68], [e * 72, 76, 1], [e * 56, 72], [e * 44, 78, 1]]));
  g += F([[-34, 0], [-40, 34], [-26, 62], [0, 68], [26, 62], [40, 34], [34, 0]], { sw: 3 }) + F([[-20, 26], [-24, 46], [0, 60], [24, 46], [20, 26], [0, 22]]);
  g += par((e) => F([[e * 30, 34, 1], [e * 34, 56], [e * 26, 70], [e * 34, 80, 1], [e * 20, 77], [e * 8, 80, 1], [e * 16, 66], [e * 20, 44, 1]]));
  g += F([[-48, -2], [-40, -22], [0, -30], [40, -22], [48, -2], [32, 18], [0, 24], [-32, 18]], { sw: 3 });
  g += par((e) => circle(e * 27, -26, 15, { sw: 3 }) + circle(e * 27, -26, 9) + dot(e * 27, -26, 6) + circle(e * 27 - 2, -28.5, 2.6, { sw: .1 }) + dot(e * 5, -10, 1.6));
  return g + L([[-40, -2], [-20, 10], [0, 13], [20, 10], [40, -2]]);
}
function caracol() {
  let g = F([[-62, 30, 1], [-56, 4], [-50, -8], [-36, -4], [-28, 14], [40, 14], [72, 30, 1]], { sw: 3 });
  g += L([[-54, -2], [-62, -24]]) + L([[-44, -4], [-42, -28]]) + circle(-63, -28, 4.5) + circle(-42, -32, 4.5) + dot(-50, 6, 2) + L([[-58, 16], [-50, 19]]);
  g += circle(8, -8, 34, { sw: 3 });
  const e = []; for (let i = 0; i <= 14; i++) { const u = i / 14, a = 1.3 + u * TAU * 1.6, R = lerp(34, 5, u); e.push([8 + Math.cos(a) * R, -8 + Math.sin(a) * R]); }
  return g + L(e) + L([[-20, 22], [10, 25], [40, 22]]);
}
function osga() { // vista de cima, cabeça para -y
  const par = (h) => h(1) + h(-1), pt = (x, y) => [[-7, -5], [0, -9], [7, -5]].map(([a, b]) => circle(x + a, y + b, 3.6)).join('');
  let g = shape(tube([[0, 34], [8, 70], [-6, 100], [10, 126]], (u) => 17 * (1 - u) + 1).d);
  g += par((e) => shape(tube([[e * 10, -8], [e * 30, -8], [e * 35, -30]], 10).d) + pt(e * 35, -30) + shape(tube([[e * 10, 30], [e * 30, 22], [e * 36, 48]], 10).d) + place(pt(0, 0), e * 36, 50, 180));
  g += F([[0, -62], [15, -50], [17, -34], [11, -22], [18, 6], [13, 34], [0, 44], [-13, 34], [-18, 6], [-11, -22], [-17, -34], [-15, -50]], { sw: 2.8 });
  return g + par((e) => dot(e * 12, -42, 3.4)) + [[0, -8, 6], [0, 10, 7], [0, 27, 5.5]].map(([x, y, q]) => circle(x, y, q)).join('');
}
function cobra(pts, w) {
  const T = tube(pts, (u) => w * (u < .1 ? .8 + 2 * u : Math.pow(1 - (u - .1) / .92, .5)), 6), n = T.s.length - 1; let g = '';
  for (let i = 4; i < n - 3; i += 3) { const A = T.a[i], B = T.b[i], C = T.s[i + 1]; g += line(`M${f(A[0])} ${f(A[1])}L${f(C[0])} ${f(C[1])}L${f(B[0])} ${f(B[1])}`); }
  const [x, y, t] = T.s[0];
  return inside(T.d, g, { sw: 2.8 }) + place(L([[16, 0], [30, 0], [37, -5]]) + L([[30, 0], [37, 5]]) + F([[-16, -9], [-4, -14], [12, -10], [20, 0], [12, 10], [-4, 14], [-16, 9]], { sw: 2.8 }) + dot(5, -6, 2.8) + dot(5, 6, 2.8), x, y, t * 180 / Math.PI + 180);
}
function lagarta(pts, R) { const S = sample(pts, 20); let g = '', acc = 0, px = 0; const c = []; for (let i = 1; i < S.length; i++) { acc += Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); if (acc >= px) { c.push(S[i]); px += R * 1.45; } }
  for (const [x, y] of c) g += circle(x, y, R); const [x, y] = c.at(-1); return g + L([[x - 3, y - R], [x - 8, y - R - 12]]) + L([[x + 4, y - R], [x + 10, y - R - 11]]) + circle(x, y, R * 1.2) + dot(x - 3, y - 2, 2) + dot(x + 5, y - 2, 2) + L([[x - 3, y + 4], [x + 1, y + 6], [x + 6, y + 3]]); }

function fundo() {
  let s = '';
  // sol-mandala que emoldura o elefante
  const [X, Y] = [540, 410];
  for (let i = 0; i < 44; i++) s += place(F([[0, -27, 1], [36, -22], [58, 0, 1], [36, 22], [0, 27, 1]]) + F([[0, -13, 1], [22, -10], [36, 0, 1], [22, 10], [0, 13, 1]]), X + Math.cos(i / 44 * TAU) * 346, Y + Math.sin(i / 44 * TAU) * 346, i / 44 * 360);
  s += circle(X, Y, 352) + circle(X, Y, 334);
  // colinas e chão
  s += F([[-20, 700, 1], [100, 660], [240, 680], [400, 730], [560, 700], [740, 730], [900, 680], [1020, 700, 1], [1020, 1020, 1], [-20, 1020, 1]]);
  s += F([[-20, 800, 1], [160, 772], [380, 800], [600, 780], [820, 800], [1020, 770, 1], [1020, 1020, 1], [-20, 1020, 1]]);
  s += F([[-20, 850, 1], [240, 836], [560, 832], [820, 838], [1020, 850, 1], [1020, 1020, 1], [-20, 1020, 1]]);
  // árvore à direita
  s += F([[930, -20, 1], [944, 150], [936, 320], [950, 500], [940, 680], [914, 800], [890, 850, 1], [1020, 850, 1], [1020, -20, 1]], { sw: 3.4 });
  for (const p of [[[960, 20], [972, 160], [962, 300]], [[984, 240], [992, 380], [982, 520]], [[966, 520], [962, 640], [946, 740]]]) s += L(p);
  // copa: cantos de cima
  s += palma([[-30, 60], [60, 90], [150, 170], [190, 290]], 10, 92, 24);
  s += palma([[250, -40], [240, 40], [270, 110], [330, 160]], 9, 74, 22);
  s += place(monstera(210, 200, 4, { gap: .024 }), -20, -20, 42) + place(monstera(190, 180, 4, { gap: .024 }), 170, -40, 62);
  s += palma([[1020, 40], [900, 40], [800, 90], [740, 170]], 10, 88, 24);
  s += place(monstera(200, 190, 4, { gap: .024 }), 1010, -10, 128) + place(coracao(120), 800, -10, 96) + place(coracao(110), 420, -16, 84) + place(leaf(130, 56, 4), 690, -20, 80) + place(leaf(130, 56, 4), 560, -24, 108);
  // cipó e cobra
  s += shape(tube([[330, -10], [430, 70], [560, 92], [690, 66], [780, -10]], 13).d);
  s += cobra([[592, 138], [560, 128], [570, 100], [612, 76], [640, 100], [664, 92], [676, 50], [708, 44], [728, 70], [752, 46]], 21);
  // lado esquerdo
  s += blade([[-10, 560], [40, 470], [100, 400], [170, 372]], 74, { ribs: 7, rib: 0 }) + blade([[-10, 640], [50, 560], [100, 500], [150, 470]], 66, { ribs: 7, rib: 0 });
  s += place(coracao(120), -10, 700, -30) + place(leaf(140, 60, 5), -20, 420, -52);
  // ramo do tucano
  s += shape(tube([[-20, 300], [70, 290], [150, 262], [214, 226]], (u) => 24 - 12 * u).d) + place(leaf(56, 28, 2), 206, 232, -60) + place(leaf(56, 28, 2), 210, 230, 14) + place(leaf(50, 26, 2), 160, 262, 58);
  s += `<g transform="translate(-14 86) scale(.245)" stroke-width="9.4">${pena([720, 690], [800, 960], 90) + pena([670, 700], [716, 966], 90) + ave(1.7)}</g>`;
  // macaco
  s += place(macaco(), 872, 178);
  s += shape(tube([[1020, 290], [930, 262], [850, 256], [800, 230]], (u) => 24 - 10 * u).d) + place(maos(), 872, 178) + place(leaf(54, 28, 2), 806, 232, 200) + place(leaf(50, 26, 2), 818, 240, 110);
  // osga no tronco, tigre atrás das folhas
  s += place(osga(), 962, 432, 12);
  s += place(leaf(150, 62, 5), 1010, 640, 196) + place(tigre(.92), 956, 726) + place(leaf(124, 58, 4), 1024, 800, 188);
  // borboletas
  s += place(borboleta(42, 0), 56, 372, 24) + place(borboleta(38, 0), 466, 142, -22);
  return s;
}
function frente() {
  let s = '';
  // base: tudo nasce abaixo da página
  s += palma([[-30, 960], [30, 860], [110, 800], [200, 790]], 9, 72, 22);
  s += palma([[1030, 980], [990, 880], [930, 820], [850, 800]].map(([x, y]) => [x + 34, y + 34]), 8, 62, 21);
  s += place(estrelicia(.8), 206, 880) ;
  s += place(monstera(190, 180, 4, { gap: .026 }), 330, 1030, -112) + place(monstera(180, 170, 4, { gap: .026 }), 700, 1040, -72);
  s += place(leaf(150, 66, 5), 430, 1010, -62) + place(leaf(140, 60, 5), 480, 1020, -104) + place(coracao(120), 590, 1010, -98) + place(leaf(140, 60, 5), 640, 1020, -48);
  s += place(coracao(140), 60, 1010, -70) + place(coracao(120), 190, 1010, -112) + place(leaf(150, 66, 5), 800, 1020, -110) + place(leaf(150, 66, 5), 850, 1020, -62) + place(coracao(130), 960, 1010, -108);
  s += place(sapo(), 92, 900) + place(caracol(), 556, 918);
  s += place(hibisco(56, 14, { st: 0 }), 260, 948) + place(margarida(34, 9), 330, 968) + place(hibisco(52, -10, { st: 28 }), 766, 944) + place(margarida(34, 9, 12), 696, 966) + place(margarida(30, 8), 434, 972) + place(margarida(30, 8), 900, 966);
  s += lagarta([[884, 906], [908, 892], [936, 900], [962, 884]], 9);
  s += place(leaf(80, 40, 3), 0, 1000, -20) + place(leaf(80, 40, 3), 500, 1010, -24) + place(leaf(80, 40, 3), 640, 1010, -160) + place(leaf(80, 40, 3), 1000, 1000, -160);
  return s;
}
function elefante() {
  const CO = 5; // contorno principal
  let s = fundo();
  const anel = (y, x0, x1, h = 13, curva = 9) => { // argola de tornozelo, com contas
    const c = (yy) => [[x0 - 4, yy], [(x0 + x1) / 2, yy + curva], [x1 + 4, yy]];
    return F([...c(y).map((p, i) => i === 1 ? p : [...p, 1]), ...c(y + h).reverse().map((p, i) => i === 1 ? p : [...p, 1])], { sw: 2.8 });
  };
  const tornozelo = (x0, x1, y) => anel(y, x0, x1, 11) + anel(y + 30, x0 - 2, x1 + 2, 11) + contas([[x0 - 2, y + 20.5], [(x0 + x1) / 2, y + 29.5], [x1 + 2, y + 20.5]], 7, 16.5);
  const unhas = (xs, y, w) => xs.map((x) => F([[x - w, y, 1], [x - w * .8, y - w * 1.3], [x, y - w * 1.7], [x + w * .8, y - w * 1.3], [x + w, y, 1]])).join('');
  // cauda
  s += shape(tube([[806, 330], [868, 366], [902, 462], [893, 560]], (u) => lerp(26, 11, u)).d, { sw: 3.5 });
  s += F([[884, 548, 1], [872, 590], [880, 640], [898, 676, 1], [914, 630], [916, 584], [902, 548, 1]], { sw: 3.5 }) + L([[893, 556], [890, 600], [897, 644]]) + anel(546, 886, 902, 9, 2);
  // patas do lado de lá
  s += F([[430, 560, 1], [446, 660], [470, 730], [474, 800], [470, 838], [480, 846, 1], [566, 846, 1], [572, 832], [566, 780], [560, 700], [566, 580, 1]], { sw: CO }) + unhas([488, 510, 534], 845, 10) + tornozelo(474, 566, 764);
  s += F([[610, 560, 1], [612, 660], [600, 740], [594, 800], [586, 838], [594, 846, 1], [686, 846, 1], [694, 832], [696, 770], [716, 690], [740, 580, 1]], { sw: CO }) + unhas([604, 628, 652], 845, 10.5) + tornozelo(597, 695, 764);
  // corpo e patas de cá
  const corpo = cs([[430, 226, 1], [490, 194], [570, 178], [670, 184], [768, 226], [836, 300], [866, 400], [872, 500], [868, 590], [872, 670], [890, 750], [908, 820], [910, 848], [896, 858, 1], [796, 858, 1], [784, 846], [778, 790], [752, 730], [710, 670], [660, 626, 1], [600, 648], [530, 648], [462, 622, 1], [436, 690], [402, 760], [386, 820], [384, 848], [372, 858, 1], [266, 858, 1], [254, 846], [268, 780], [288, 690], [298, 600], [300, 500], [320, 380]]);
  s += shape(corpo, { sw: CO });
  s += unhas([278, 304, 332], 857, 12) + unhas([808, 834, 862], 857, 12) + tornozelo(267, 394, 770) + tornozelo(777, 896, 770);
  s += L([[710, 670], [744, 628], [780, 610]], 2.8) + L([[462, 622], [452, 590], [456, 560]], 2.8) + L([[312, 716], [336, 726], [362, 722]]) + L([[308, 738], [330, 746], [352, 742]]) + L([[796, 726], [822, 732], [850, 722]]) + L([[804, 748], [828, 753], [854, 744]])
    + place(flower([[9, 27, 17], [6, 16, 12]], 6), 372, 646) + place(leaf(34, 18, 0), 346, 640, 200) + place(leaf(34, 18, 0), 399, 652, 18) + circle(372, 684, 5) + circle(372, 699, 3.8)
    + place(flower([[9, 28, 18], [6, 17, 13]], 6), 822, 656) + place(leaf(30, 17, 0), 800, 646, 212) + place(leaf(28, 17, 0), 845, 666, 30) + circle(824, 690, 4.6);
  // manta de festa
  const M = [[470, 190], [462, 330], [462, 450], [474, 560]], Mr = [[792, 229], [812, 330], [820, 440], [806, 556]];
  const manta = cs([[...M[0], 1], [570, 168], [672, 174], [...Mr[0], 1], Mr[1], Mr[2], [...Mr[3], 1], [700, 588], [580, 590], [...M[3], 1], M[2], M[1]]);
  // franjas por baixo da manta
  s += contas([[474, 560], [580, 590], [700, 588], [806, 556]], 0, 24, (x, y) => circle(x, y + 10, 5) + F([[x - 5, y + 16, 1], [x + 5, y + 16, 1], [x + 9, y + 42], [x, y + 46], [x - 9, y + 42]]) + L([[x, y + 24], [x, y + 44]]));
  const mix = (a, b, t) => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);
  const topo = [[474, 199], [570, 178], [670, 184], [784, 238]], base = [[474, 560], [580, 590], [700, 588], [806, 556]];
  const mold = (d) => { const l = M.map(([x, y]) => [x + d, y]), R = Mr.map(([x, y]) => [x - d, y]); return [l, R, topo.map(([x, y]) => [x, y + d]), base.map(([x, y]) => [x, y - d])]; };
  let m = '';
  const rect = (d) => { const [l, R, , b] = mold(d); const k = R.findIndex(() => true); return cs([[l[0][0], 100, 1], [R[0][0], 100, 1], R[1], R[2], [R[3][0], b[3][1] - d * .1, 1], b[2], b[1], [l[3][0], b[0][1], 1], l[2], l[1]]); };
  const [l1, r1, , b1] = mold(13);
  m += contas([...l1], 8, 19) + contas([...r1], 8, 19) + contas([b1[0], b1[1], b1[2], b1[3]], 8, 19);
  m += shape(rect(26));
  const borda = mold(44), pet = (x, y, t, k) => place(gota(27, 21), x - Math.sin(t) * 14 * k, y + Math.cos(t) * 14 * k, t * 180 / Math.PI - 90 * k);
  m += contas(borda[0], 0, 23, (x, y, t) => pet(x, y, t, 1)) + contas(borda[1], 0, 23, (x, y, t) => pet(x, y, t, -1)) + contas([[540, 541], [580, 547], [700, 545], [752, 536]], 0, 23, (x, y, t) => pet(x, y, t, 1).replace(/^/, ''));
  m += shape(rect(62)) + shape(rect(72));
  // campo: medalhão, paisleys, contas
  m += place(flower([[16, 80, 24], [12, 60, 26], [8, 40, 24]], 15), 641, 366) + circle(641, 366, 7);
  m += contas([[602, 238], [640, 232], [684, 240]], 8, 25) + circle(641, 262, 9);
  for (const [x, y, q, a, e] of [[572, 484, .6, 8, -1], [712, 484, .6, -8, 1], [562, 262, .5, 172, 1], [722, 272, .5, 188, -1]]) m += `<g transform="translate(${x} ${y}) rotate(${a}) scale(${e} 1)">${paisley(q)}</g>`;
  m += place(flower([[8, 20, 13]], 7), 643, 490) + circle(612, 500, 6) + circle(674, 500, 6);
  s += inside(manta, m, { sw: 4 });
  // colar com guizos
  const col = [[476, 280], [490, 400], [460, 516], [392, 578], [316, 562]];
  s += contas(col, 0, 31, (x, y, t) => y > 470 && x < 462 ? place(sino(0, 6, 1.05), x, y, ((t * 180 / Math.PI + 360) % 360 - 180) * .45) : '');
  const cT = tube(col, 27, 5); s += inside(cT.d, contas(col, 8.6, 21), { sw: 3 });
  // tromba (atrás da presa) e cabeça num só contorno
  const tr = [[228, 388], [198, 470], [186, 560], [172, 640], [134, 694], [84, 690], [62, 640], [80, 592]];
  const T = tube(tr, (u) => lerp(118, 30, Math.pow(u, .72)), 4), n = T.a.length - 1;
  const cab = cs([[470, 260], [430, 224], [384, 200], [336, 200], [296, 220], [258, 256], [226, 306], [196, 350], ...T.b.slice(3, n), [T.b[n][0], T.b[n][1]], [T.s[n][0] + 8, T.s[n][1] - 10], [T.a[n][0], T.a[n][1]], ...T.a.slice(5, n).reverse(), [262, 492], [292, 510], [340, 500], [400, 480], [460, 400]]);
  let k = '';
  for (let i = 5; i < n - 1; i += 1) { const A = T.a[i], B = T.b[i], C = T.s[i]; if (i > 6) k += line(`M${f(A[0])} ${f(A[1])}Q${f(C[0] + Math.cos(C[2]) * 9)} ${f(C[1] + Math.sin(C[2]) * 9)} ${f(B[0])} ${f(B[1])}`); }
  s += inside(cab, k, { sw: CO });
  // toucado da testa
  const touc = cs([[392, 199, 1], [336, 197], [294, 219], [256, 256], [224, 306], [196, 352], [186, 392, 1], [206, 424], [228, 446, 1], [238, 410], [240, 376, 1], [252, 348], [270, 322, 1], [288, 306], [312, 290, 1], [336, 276], [360, 262, 1], [380, 236]]);
  let h = L([[186, 392], [212, 400], [240, 376]].slice(0, 0).concat([[210, 384], [226, 350], [252, 308], [284, 272], [318, 246], [376, 226]]));
  h += contas([[199, 380], [217, 340], [244, 298], [275, 262], [308, 236], [342, 220], [384, 214]], 7.2, 17.5);
  h += contas([[224, 404], [235, 362], [261, 318], [298, 281], [344, 251]], 0, 29, (x, y, t) => place(F([[-13, 0, 1], [0, -8.5], [13, 0, 1], [0, 8.5]]), x, y, t * 180 / Math.PI));
  s += inside(touc, h, { sw: 3 });
  s += contas([[240, 376], [270, 322], [312, 290], [360, 262]], 0, 38, (x, y) => y > 316 || y < 280 ? '' : circle(x + 5, y + 10, 5) + place(gota(20, 13), x + 7, y + 14, 60));
  s += place(gota(24, 16), 229, 446, 100);
  // olho
  s += F([[262, 384, 1], [272, 368], [290, 364], [306, 374], [314, 386, 1], [300, 396], [280, 397]], { sw: 3 }) + circle(287, 381, 13) + dot(287, 381, 8.5) + circle(284, 377.5, 3, { sw: .1 });
  s += L([[256, 372], [270, 354], [292, 350], [314, 362]]) + L([[268, 406], [286, 409], [304, 404]]) + L([[274, 418], [288, 420], [302, 416]]);
  // orelha
  const or = [[366, 250, 1], [410, 232], [456, 246], [490, 292], [500, 356], [486, 424], [456, 486], [420, 536], [396, 548], [380, 524], [366, 470], [348, 420], [338, 360], [344, 300]];
  const cent = [420, 370], enc = (q) => cs(or.map(([x, y, z]) => [lerp(cent[0], x, q), lerp(cent[1], y, q), z]));
  let o = shape(enc(.84));
  const lado = or.map(([x, y]) => [lerp(cent[0], x, .92), lerp(cent[1], y, .92)]);
  const meio = contas([...lado.slice(1, 11)], 6.6, 17.5);
  o = shape(enc(1)) + meio + shape(enc(.83)) ;
  o += place(flower([[10, 34, 19], [7, 21, 15]], 7.5), 430, 330) + place(leaf(46, 24, 0), 440, 366, 70) + place(leaf(42, 22, 0), 422, 366, 112) + place(leaf(30, 18, 0), 428, 292, -80);
  for (const [x, y, q] of [[425, 432, 8], [418, 456, 6.5], [410, 476, 5.6]]) o += circle(x, y, q);
  s += inside(enc(1), o, { sw: 4.2 });
  // brinco
  s += circle(398, 552, 9) + place(flower([[8, 19, 13]], 7), 398, 578) + [-14, 0, 14].map((x) => place(gota(24, 11), 398 + x, 594 - Math.abs(x) * .3, 90 - x * 1.2)).join('');
  // pintura da tromba
  s += place(leaf(28, 16, 0), 203, 506, 104) + place(flower([[7, 21, 17]], 7.5), 207, 492) + circle(194, 546, 5);
  // presa com argolas
  const pz = tube([[270, 462], [238, 520], [184, 556], [120, 552], [88, 528]], (u) => lerp(40, 6, Math.pow(u, 1.2)), 6);
  let z = ''; for (const i of [7, 9, 15, 17]) z += line(`M${f(pz.a[i][0])} ${f(pz.a[i][1])}L${f(pz.b[i][0])} ${f(pz.b[i][1])}`);
  z += circle(pz.s[8][0], pz.s[8][1], 5) + circle(pz.s[16][0], pz.s[16][1], 4);
  s += inside(pz.d, z, { sw: 3.6 });
  s += F([[250, 456, 1], [262, 446], [286, 450], [298, 468, 1], [290, 486], [268, 488], [250, 478]], { sw: 3 });
  s += frente();
  return page(s, 2.3);
}

const PAGES = { 'selva-tucano': tucano, 'selva-camaleao': camaleao, 'selva-leao': leao, 'selva-elefante': elefante };
const want = process.argv.slice(2);
for (const [id, fn] of Object.entries(PAGES)) if (!want.length || want.some((w) => id.includes(w))) save(id, await entintar(fn()));
await nav?.close();
