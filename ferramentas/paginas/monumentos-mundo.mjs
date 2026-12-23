// Tema MONUMENTOS DO MUNDO: Gizé (1), Taj Mahal (2), Coliseu (3), Notre-Dame de Paris (4).
// Uso: node ferramentas/paginas/monumentos-mundo.mjs [gize|taj|coliseu|notredame ...]   (sem argumentos gera todas)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { TAU, f, lerp, rng, spline, poly, sample, shape, line, circle, ellipse, place, inside, ink, page, save } from '../kit.mjs';

// ---------- Utilitários comuns ----------
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const FRAME = rrect(36, 36, 928, 928, 26);
const box = (x, y, w, h, o) => shape(`M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`, o);
const seg = (x0, y0, x1, y1, sw) => line(`M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`, sw);
const pp = (q, o) => shape(poly(q), o), ln = (q, sw) => line(poly(q, false), sw);
const BLK = { fill: '#000' };
/** Silhueta única a partir de várias formas sobrepostas (contorno só por fora). */
const union = (ds, sw) => ds.map((d) => `<path d="${d}" fill="#000" stroke-width="${f(sw * 2)}"/>`).join('') + ds.map((d) => `<path d="${d}" fill="#fff" stroke="none"/>`).join('');
const disc = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
/** Curva à mão: pontos [x, y] suaves; [x, y, 1] é um canto. */
function cv(pts, closed = true, k = 1) {
  let p = pts;
  if (closed) { const i = pts.findIndex((q) => q[2]); if (i < 0) return spline(pts, true, k); p = [...pts.slice(i), ...pts.slice(0, i), pts[i]]; }
  let d = '', cur = [p[0]];
  for (let i = 1; i < p.length; i++) { cur.push(p[i]); if (p[i][2] || i === p.length - 1) { const t = spline(cur, false, k); d += d ? t.replace(/^M[^C]*/, '') : t; cur = [p[i]]; } }
  return d + (closed ? 'Z' : '');
}
const S = (pts, o) => shape(cv(pts), o), L = (pts, sw) => line(cv(pts, false), sw);
/** Terreno: tapa tudo para baixo da linha, mas só a linha leva traço. */
const land = (pts, sw) => shape(cv(pts, false) + 'V1100H' + f(pts[0][0]) + 'Z', { extra: 'stroke="none"' }) + L(pts, sw);
/** Coloca um desenho escalado sem engrossar nem afinar o traço sw. */
const put = (body, x, y, k, sw, rot = 0, m = 1) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${Math.round(k * 1000) / 1000 * m} ${Math.round(k * 1000) / 1000})" stroke-width="${f(sw / k)}">${body}</g>`;
/** Nuvem de base quase plana. lobes = [u, v, r] em frações de w, h, h. */
function cloud(x, y, w, h, lobes, sw, arcs = []) {
  const a = lobes[0], b = lobes.at(-1);
  const ds = lobes.map((l) => disc(x + l[0] * w, y - Math.max(l[1], l[2]) * h, l[2] * h));
  ds.push(poly([...lobes.map((l) => [x + l[0] * w, y - Math.max(l[1], l[2]) * h - h * .1]), [x + b[0] * w, y], [x + a[0] * w, y]]));
  let s = union(ds, sw / 1);
  for (const [u, v, r, a0, a1] of arcs) { const X = x + u * w, Y = y - v * h, R = r * h; s += line(`M${f(X + Math.cos(a0) * R)} ${f(Y + Math.sin(a0) * R)}A${f(R)} ${f(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(X + Math.cos(a1) * R)} ${f(Y + Math.sin(a1) * R)}`); }
  return s;
}

// =====================================================================================
// 1. GIZÉ
// Marcos: Quéfren ao centro parece a maior (terreno mais alto) e guarda o revestimento liso no topo; Quéops sem
// revestimento e de ponta truncada; Miquerinos pequena com as pirâmides das rainhas; Esfinge virada a nascente,
// de nemes, sem nariz, corpo de leão em estratos, patas estendidas com a Estela do Sonho entre elas.
// =====================================================================================
function gize() {
  const SW = 5.5; let s = '';
  // céu
  s += circle(778, 206, 84) + circle(778, 206, 54);
  s += cloud(872, 266, 200, 62, [[-.42, 0, .32], [-.12, .56, .5], [.18, .44, .44], [.42, 0, .3]], SW);
  s += cloud(392, 178, 170, 54, [[-.42, 0, .32], [-.16, .5, .46], [.14, .46, .5], [.42, 0, .3]], SW);

  // pirâmide: contorno em degraus largos, aresta voltada para nós, fiadas de blocos
  const pyr = (ax, ay, lx, rx, ex, yl, yr, ye, o = {}) => {
    const P = (a, t) => [lerp(ax, a[0], t), lerp(ay, a[1], t)], A = [lx, yl], B = [rx, yr], E = [ex, ye];
    const t0 = o.cut ?? 0, ts = o.ts ?? [];
    let body = '', d = pp([P(A, t0), ...(t0 ? [P(E, t0), P(B, t0)] : []), B, E, A]);
    ts.forEach((t) => { body += ln([P(A, t), P(E, t), P(B, t)]); });
    return d + ln([P(E, t0), E]) + body;
  };
  // Miquerinos e as três pirâmides das rainhas
  s += pyr(150, 400, 30, 262, 176, 560, 560, 590);
  // Quéops, à direita
  s += pyr(880, 296, 610, 1130, 940, 590, 560, 640, { cut: .045, ts: [.5] });
  // Quéfren com o barrete de revestimento
  s += pyr(560, 92, 268, 850, 622, 580, 580, 640, { ts: [.62] });
  s += S([[560, 92, 1], [664, 266, 1], [646, 280], [632, 262], [614, 292], [598, 304, 1], [580, 282], [556, 296], [534, 262], [512, 278], [492, 262], [457, 264, 1]]) + seg(560, 92, 598, 304);
  // dunas ao longe
  s += land([[0, 566], [90, 548], [220, 566], [360, 604], [500, 640]]);
  s += land([[430, 660], [560, 610], [700, 588], [860, 600], [1010, 566]]);

  s += esfinge(SW);

  // areia da frente
  s += S([[0, 838, 1], [90, 822], [200, 824], [330, 836], [500, 840], [660, 822], [820, 786], [930, 776], [1010, 784, 1], [1010, 1010, 1], [0, 1010, 1]]);
  s += L([[1010, 872], [900, 878], [760, 906], [610, 926], [440, 910], [250, 893], [120, 870]]);
  s += camelo(806, 928, 1, SW);
  s += palmeira(118, 926, 676, SW) + land([[0, 906], [90, 890], [210, 900], [340, 930], [470, 1000]], SW);
  save('monumentos-gize', page(inside(FRAME, s, { sw: 7 }), SW));
}

function esfinge(sw) {
  let s = '';
  // corpo: dorso, garupa e estratos da rocha
  s += S([[430, 530, 1], [500, 520], [590, 536], [680, 538], [752, 548], [806, 590], [828, 664], [824, 790, 1], [330, 790, 1], [340, 620, 1]]);
  s += L([[474, 588], [560, 594], [640, 582], [716, 572]]) + L([[490, 656], [560, 662], [648, 648]]);
  // coxa e pata traseira
  s += S([[826, 792, 1], [604, 792, 1], [588, 772], [606, 748], [650, 740, 1], [640, 684], [672, 620], [736, 602], [796, 636], [830, 712]]);
  // perna dianteira do lado de lá
  s += S([[350, 690, 1], [262, 704], [196, 706], [172, 722], [172, 744], [190, 756, 1], [380, 770, 1]]);
  // peito
  s += S([[345, 524, 1], [333, 570], [328, 620], [334, 670], [350, 760, 1], [470, 760, 1], [504, 640], [500, 500, 1]]);
  s += L([[342, 598], [390, 632], [440, 640]]);
  // estela do sonho
  s += S([[296, 790, 1], [296, 706, 1], [306, 682], [325, 674], [344, 682], [354, 706, 1], [354, 790, 1]]);
  // perna dianteira de cá, do ombro aos dedos
  s += S([[520, 806, 1], [250, 806, 1], [220, 800], [210, 776], [230, 756], [290, 748], [372, 736], [420, 704], [440, 650], [476, 616], [516, 640], [536, 700], [534, 770]]);
  s += L([[244, 753], [256, 774], [250, 804]]);
  return s + put(esfCabeca(), 412, 432, 1.28, sw);
}
function esfCabeca() {
  let s = '';
  // vista quase de frente, sereno: cúpula do nemes com as duas abas a cair sobre o peito
  s += S([[-54, -70, 1], [-86, -34], [-108, 26], [-122, 92], [-112, 122], [-70, 130, 1], [-44, 60, 1]]);
  s += L([[-92, -16], [-74, -22], [-60, -20]]) + L([[-107, 30], [-84, 22], [-60, 26]]) + L([[-119, 84], [-88, 74], [-54, 78]]);
  s += shape('M-46 54H50V112H-46Z', { extra: 'stroke="none"' }) + L([[-46, 62], [-48, 92], [-58, 118]]) + L([[48, 62], [50, 100]]);
  s += S([[-60, -66, 1], [-52, -106], [-18, -130], [28, -132], [68, -110], [92, -62], [114, -4], [134, 62], [142, 108], [118, 130], [72, 134, 1], [46, 104], [44, 66], [52, 0], [48, -60, 1]]);
  s += L([[54, -20], [82, -26], [105, -24]]) + L([[50, 26], [90, 20], [123, 28]]) + L([[45, 78], [92, 72], [137, 84]]);
  // rosto oval e cheio
  s += S([[-58, -64, 1], [-62, -30], [-60, 6], [-54, 40], [-36, 68], [-6, 80], [24, 68], [43, 40], [50, 6], [51, -30], [48, -60, 1], [-6, -70]]);
  // fita da testa e ureu
  s += S([[-61, -54, 1], [-6, -62], [51, -50, 1], [50, -74, 1], [-6, -88], [-60, -78, 1]]);
  s += S([[-18, -60, 1], [-22, -86], [-8, -110], [6, -86], [4, -60, 1]]);
  // sobrancelhas baixas e compridas, olhos amendoados semicerrados
  s += ink([[-51, -24], [-36, -34], [-15, -27]], 5) + ink([[4, -27], [25, -34], [41, -24]], 5);
  const olho = (x, k) => S([[x - 17 * k, -10, 1], [x - 2 * k, -19], [x + 16 * k, -8, 1], [x, -3]]) + ink([[x - 18 * k, -10], [x - 2 * k, -20], [x + 21 * k, -7]], 5) + circle(x - k, -10.5, 3.6, { fill: '#000' });
  s += olho(-33, -1) + olho(23, 1);
  // cana do nariz e ponta partida
  s += L([[-13, -12], [-14, 8]]) + L([[3, -12], [4, 8]]);
  s += S([[-15, 8, 1], [-8, 13], [-3, 7], [5, 9, 1], [13, 22], [4, 28], [-5, 26], [-15, 28], [-23, 22]]);
  // boca larga e tranquila
  s += S([[-27, 45, 1], [-14, 39], [-5, 42], [4, 39], [18, 45, 1], [8, 55], [-5, 58], [-17, 55]]) + L([[-27, 45], [-5, 48], [18, 45]]);
  return s;
}

/** Dromedário de perfil, virado para a esquerda; pés em (x, y), altura cerca de 300. */
function camelo(x, y, k, sw) {
  let s = '';
  const leg = (p) => S(p);
  // patas do lado de lá
  s += leg([[-66, -130, 1], [-54, -96], [-44, -72], [-38, -40], [-28, -12], [-32, 0, 1], [8, 0, 1], [-4, -14], [-12, -46], [-14, -78], [-20, -128, 1]]);
  s += leg([[56, -130, 1], [42, -92], [44, -70], [30, -40], [12, -10], [6, 0, 1], [44, 0, 1], [46, -14], [58, -42], [74, -76], [96, -130, 1]]);
  // cauda
  s += S([[114, -196, 1], [134, -180], [138, -140], [144, -112], [134, -98], [124, -112], [122, -150], [112, -170, 1]]);
  // patas de cá
  s += leg([[-110, -150, 1], [-112, -104], [-118, -76], [-116, -42], [-124, -10], [-134, 6, 1], [-90, 6, 1], [-94, -12], [-92, -44], [-84, -78], [-62, -114]]);
  s += leg([[60, -146], [68, -106], [88, -76], [88, -42], [84, -10], [76, 6, 1], [120, 6, 1], [112, -12], [112, -46], [116, -80], [124, -134]]);
  // pescoço, corpo, bossa
  s += S([[-200, -232], [-190, -248], [-164, -262], [-138, -270], [-114, -262], [-106, -242], [-112, -212], [-108, -178], [-92, -166], [-70, -182], [-40, -204], [-14, -238], [14, -248], [40, -232], [62, -206], [100, -200], [124, -178], [126, -140], [108, -120], [60, -108], [0, -100], [-50, -108], [-92, -120], [-124, -146], [-140, -184], [-144, -210], [-162, -208], [-186, -208], [-198, -218]]);
  // cabeça: orelha, olho, narina, boca
  s += S([[-126, -258, 1], [-122, -282], [-106, -288], [-102, -268], [-110, -250, 1]]);
  s += ellipse(-142, -248, 5, 6, 0, BLK) + L([[-152, -254], [-142, -260], [-132, -254]]) + ellipse(-188, -234, 2.5, 2, 0, BLK);
  // cabresto
  s += L([[-166, -262], [-170, -236], [-166, -208]]) + L([[-168, -234], [-136, -228], [-108, -226]]);
  // manta e sela
  s += S([[-56, -200, 1], [-40, -204], [-14, -240], [14, -250], [42, -234], [66, -204, 1], [74, -130, 1], [4, -118], [-60, -132, 1]]);
  return put(s, x, y, k, sw);
}

/** Palmeira: tronco anelado e palmas em arco, lisas por cima e franjadas por baixo. */
function palmeira(x, y, h, sw) {
  const tx = x + 40, ty = y - h; let s = '';
  const q = sample([[x, y], [x - 6, y - h * .35], [x + 10, y - h * .7], [tx, ty]], 6);
  const wd = (i) => lerp(25, 13, i / (q.length - 1)) + (i < 3 ? (3 - i) * 3 : 0), side = (m) => q.map((p, i) => [p[0] - Math.sin(p[2]) * wd(i) * m, p[1] + Math.cos(p[2]) * wd(i) * m]);
  const a = side(1), b = side(-1);
  s += S([[...a[0], 1], ...a.slice(1, -1), [...a.at(-1), 1], [...b.at(-1), 1], ...b.slice(1, -1).reverse(), [...b[0], 1], [x, y + 9]]);
  for (let i = 3; i < q.length - 5; i += 6) s += L([a[i], [q[i][0], q[i][1] + 9], b[i]]);
  // palma: arco liso por cima, dentes largos por baixo; [rotação, escala, espelho]
  const palma = S([[0, 0, 1], [34, -40], [92, -44], [142, -8], [170, 66, 1], [152, 48], [138, 34, 1], [140, 62], [134, 92, 1], [116, 62], [106, 28, 1], [104, 58], [92, 84, 1], [78, 52], [72, 20, 1], [64, 42], [48, 62, 1], [40, 36], [40, 14, 1], [20, 14]]);
  for (const [q, k, m] of [[-66, .92, 1], [64, .84, -1], [-24, 1.04, 1], [2, .78, -1], [36, 1, 1], [-50, .92, -1]]) s += put(palma, tx, ty, k, sw, q, m);
  s += circle(tx - 13, ty + 10, 14) + circle(tx + 14, ty + 8, 14) + S([[tx - 14, ty + 22, 1], [tx + 2, ty + 16], [tx + 17, ty + 20, 1], [tx + 21, ty + 40], [tx + 5, ty + 74, 1], [tx - 11, ty + 42]]);
  return s;
}

// =====================================================================================
// 2. TAJ MAHAL
// Marcos: plinto quadrado com um minarete em cada canto (três varandas e chattri no topo); corpo de cantos
// chanfrados; pishtaq central mais alto que as alas, com dois arcos sobrepostos de cada lado e mais dois em cada
// chanfro; guldastas nas arestas; cúpula em bolbo sobre tambor, com lótus e crescente; quatro chattris à volta.
// =====================================================================================
/** Arco mogol de quatro centros, com bico. (x, y) = meio da base; w, h = vão e altura total. */
const mogol = (x, y, w, h) => { const a = w / 2, s = y - h + a * .95; return `M${f(x - a)} ${f(y)}V${f(s)}C${f(x - a)} ${f(s - a * .5)} ${f(x - a * .45)} ${f(s - a * .68)} ${f(x)} ${f(y - h)}C${f(x + a * .45)} ${f(s - a * .68)} ${f(x + a)} ${f(s - a * .5)} ${f(x + a)} ${f(s)}V${f(y)}Z`; };
/** Cúpula em bolbo; (x, y) = meio da base, r = raio do bojo, h = altura até ao bico. */
const bolbo = (x, y, r, h) => `M${f(x - r * .86)} ${f(y)}C${f(x - r * 1.12)} ${f(y - h * .24)} ${f(x - r * 1.06)} ${f(y - h * .5)} ${f(x - r * .72)} ${f(y - h * .68)}C${f(x - r * .42)} ${f(y - h * .83)} ${f(x - r * .12)} ${f(y - h * .87)} ${f(x)} ${f(y - h)}C${f(x + r * .12)} ${f(y - h * .87)} ${f(x + r * .42)} ${f(y - h * .83)} ${f(x + r * .72)} ${f(y - h * .68)}C${f(x + r * 1.06)} ${f(y - h * .5)} ${f(x + r * 1.12)} ${f(y - h * .24)} ${f(x + r * .86)} ${f(y)}Z`;
/** Chattri: quiosque de colunas com cúpula pequena. w = largura do beirado. */
function chattri(x, y, w, h, n = 3) {
  const e = w * .4, yc = y - h * .36; let s = box(x - e, yc, 2 * e, y - yc);
  for (let i = 0; i < n; i++) s += shape(mogol(x - e + (2 * e) * (i + .5) / n, y, 2 * e / n * .99, (y - yc) * .9));
  s += shape(bolbo(x, yc - h * .07, w * .37, h * .46)) + pp([[x - e, yc - h * .08], [x + e, yc - h * .08], [x + w / 2, yc], [x - w / 2, yc]]);
  return s + seg(x, yc - h * .53, x, y - h) + circle(x, y - h * .96, 2.4, BLK);
}

const flowerR = () => Array.from({ length: 5 }, (_, i) => `<g transform="rotate(${i * 72})">${S([[0, 0, 1], [18, -24], [40, -20], [42, 2], [38, 20], [16, 18]])}</g>`).join('') + circle(0, 0, 11);

function taj() {
  const SW = 4, X = 500, G = 612, PL = 566; let s = ''; // G = chão, PL = topo do plinto
  // ---------- céu ----------
  s += union([[20, 440, 60], [100, 420, 52], [180, 446, 48], [262, 400, 56], [350, 420, 60], [650, 420, 60], [736, 432, 50], [810, 408, 56], [900, 436, 50], [980, 410, 60]].map((q) => disc(...q)).concat(['M0 440H1000V620H0Z']), SW);
  s += circle(790, 168, 66);
  s += cloud(850, 214, 190, 58, [[-.42, 0, .32], [-.12, .56, .5], [.18, .44, .44], [.42, 0, .3]], SW, [[-.12, .56, .28, 2.8, 5.6]]);
  s += cloud(232, 158, 190, 58, [[-.42, 0, .3], [-.16, .5, .46], [.14, .56, .5], [.42, 0, .3]], SW, [[.14, .56, .28, 2.8, 5.6]]);

  // arvoredo ao fundo
  const bush = (l) => union(l.map((q) => disc(...q)), SW);
  s += bush([[40, 560, 46], [92, 540, 40], [134, 568, 38], [20, 520, 34], [70, 590, 40]]) + bush([[960, 560, 46], [908, 540, 40], [866, 568, 38], [984, 520, 34], [930, 590, 40]]);

  // ---------- minaretes ----------
  const minar = (x, y, h, r0) => {
    const r = (v) => lerp(r0, r0 * .76, v), Y = (v) => y - h * v; let m = '';
    m += pp([[x - r(0), y], [x + r(0), y], [x + r(.8), Y(.8)], [x - r(.8), Y(.8)]]);
    for (const v of r0 > 15 ? [.4] : []) m += line(`M${f(x - r(v))} ${f(Y(v))}Q${x} ${f(Y(v) + 5)} ${f(x + r(v))} ${f(Y(v))}`);
    m += chattri(x, Y(.815), r0 * 2.3, h * .19, 2);
    for (const v of [.27, .535, .8]) { const R = r(v), y1 = Y(v); m += (r0 < 15 ? '' : pp([[x - R, y1 + h * .028], [x + R, y1 + h * .028], [x + R * 1.55, y1 + 2], [x - R * 1.55, y1 + 2]])) + box(x - R * 1.6, y1 - h * .024, R * 3.2, h * .024 + 2); }
    return m;
  };
  s += minar(X - 268, PL, 276, 13.5) + minar(X + 268, PL, 276, 13.5); // os de trás
  // ---------- cúpula ----------
  const D = 276;
  s += box(X - 84, D - 6, 168, 60);
  s += box(X - 100, D - 16, 200, 13);
  s += shape(bolbo(X, D - 16, 106, 156));
  s += line(`M${X - 97} ${D - 34}Q${X} ${D - 20} ${X + 97} ${D - 34}`);
  // lótus invertido e remate com crescente
  s += S([[X, D - 172, 1], [X + 12, D - 158], [X + 30, D - 147], [X + 50, D - 136, 1], [X + 32, D - 132], [X + 24, D - 122, 1], [X + 12, D - 130], [X, D - 118, 1], [X - 12, D - 130], [X - 24, D - 122, 1], [X - 32, D - 132], [X - 50, D - 136, 1], [X - 30, D - 147], [X - 12, D - 158]]);
  s += seg(X, D - 168, X, D - 204, 5) + circle(X, D - 180, 8) + line(`M${X - 9} ${D - 209}A10 10 0 1 0 ${X + 9} ${D - 209}`, 4);
  // chattris (os dois da frente; os de trás espreitam entre eles e o tambor)
  s += chattri(X - 142, 392, 74, 122, 3) + chattri(X + 142, 392, 74, 122, 3);

  // ---------- corpo ----------
  const RF = 384, PQ = 314, a0 = 86, a1 = 158, a2 = 216;   // alas e pishtaq (meia largura)
  for (const m of [-1, 1]) {
    const q = (u, v, w2, v2) => [[X + m * u, v], [X + m * w2, v], [X + m * w2, v2], [X + m * u, v2]];
    s += pp(q(a0, PL, a2, RF)) + seg(X + m * a1, RF, X + m * a1, PL);
    for (const [c, w, k] of [[(a0 + a1) / 2, 60, 44], [(a1 + a2) / 2, 47, 32]]) for (const [yb, h] of [[PL - 4, 86], [PL - 90, 78]]) {
      const x = X + m * c;
      s += box(x - w / 2, yb - h, w, h) + shape(mogol(x, yb, k, h - 9)) + (w > 50 && yb < 500 ? shape(mogol(x, yb, k * .5, (h - 9) * .56)) : '');
    }
    for (const u of [a1, a2]) s += box(X + m * u - 4.5, RF - 12, 9, PL - RF + 12) + circle(X + m * u, RF - 20, 7);
  }
  // pishtaq central
  s += box(X - a0, PQ, 2 * a0, PL - PQ);
  s += box(X - a0, PQ, 2 * a0, 16);
  s += shape(`M${X - 68} ${PL}V${PQ + 34}H${X + 68}V${PL}Z`);
  s += shape(mogol(X, PL, 118, 206));
  // meia cúpula de muqarnas e portal interior
  s += line(`M${X - 59} ${PL - 128}L${X - 32} ${PL - 116}V${PL}M${X + 59} ${PL - 128}L${X + 32} ${PL - 116}V${PL}M${X - 32} ${PL - 116}H${X + 32}M${X - 32} ${PL - 116}Q${X - 20} ${PL - 176} ${X} ${PL - 204}Q${X + 20} ${PL - 176} ${X + 32} ${PL - 116}`);
  s += shape(mogol(X, PL - 62, 38, 46)) + shape(mogol(X, PL, 38, 54));
  // florões nos cantos do arco
  for (const m of [-1, 1]) s += put(S([[0, 0, 1], [10, -14], [28, -12], [36, 2, 1], [24, 0], [16, 10], [18, 26, 1], [4, 20]]), X + m * 35, PQ + 50, .66, SW, 0, m);
  for (const m of [-1, 1]) s += box(X + m * a0 - 5.5, PQ - 26, 11, PL - PQ + 26) + shape(bolbo(X + m * a0, PQ - 26, 8, 20));

  // ---------- plinto ----------
  s += box(X - 352, PL, 704, G - PL + 6) + box(X - 356, PL - 5, 712, 11);
  for (const m of [-1, 1]) s += shape(mogol(X + m * 206, G + 6, 58, 33)) + shape(mogol(X + m * 78, G + 6, 48, 33));
  s += box(X - 34, PL + 6, 68, G - PL); for (let y = PL + 21; y < G; y += 15) s += seg(X - 34, y, X + 34, y);
  s += minar(X - 334, PL + 6, 344, 17.5) + minar(X + 334, PL + 6, 344, 17.5); // os da frente

  // ---------- jardim: tudo converge no ponto de fuga (500, 596) ----------
  const HZ = 596, g = (u, y) => [X + u * (y - HZ), y];
  s += land([[-10, G + 6], [500, G + 6], [1010, G + 6]], SW);
  const strip = (u0, u1, y0, y1, o) => pp([g(u0, y0), g(u1, y0), g(u1, y1), g(u0, y1)], o);
  for (const m of [-1, 1]) {
    s += strip(m * .74, m * 1.08, G + 6, 1010);
    for (let y = 634, k = 0; y < 1000; y = HZ + (y - HZ) * 1.5) s += ln([g(m * .74, y), g(m * 1.08, y)]);
  }
  // tanque
  s += strip(-.74, .74, 640, 1010) + strip(-.6, .6, 652, 1010);
  // reflexo no tanque, quebrado por ondulação
  const pool = poly([g(-.6, 652), g(.6, 652), g(.6, 1010), g(-.6, 1010)]);
  let rf = '';
  const wob = (x, y0, y1, d) => { const p = []; for (let y = y0, i = 0; y <= y1; y += 24, i++) p.push([x + (i % 2 ? 4.5 : -4.5) * d, y]); return p; };
  rf += L([...wob(X - 86, 700, 850, 1), [X - 86, 872]]) + L([...wob(X + 86, 700, 850, -1), [X + 86, 872]]);
  rf += L([...wob(X - 54, 640, 780, 1), [X - 46, 806], [X - 22, 826], [X, 850]]) + L([...wob(X + 54, 640, 780, -1), [X + 46, 806], [X + 22, 826], [X, 850]]);
  rf += L([[X - 230, 868], [X - 120, 874], [X, 868], [X + 120, 874], [X + 230, 868]]) + L([[X - 98, 872], [X - 94, 900], [X - 116, 930], [X - 108, 968], [X - 70, 1010]]) + L([[X + 98, 872], [X + 94, 900], [X + 116, 930], [X + 108, 968], [X + 70, 1010]]) + L([[X - 95, 902], [X, 908], [X + 95, 902]]);
  s += inside(pool, rf);
  // canteiros ao longo do passeio e ciprestes, do fundo para a frente
  const cip = (x, y, h, w) => { // coluna de ramos em chama: lóbulos com entalhes, ligeiramente desencontrados
    const P = (u, v, c) => [x + w * u, y - h * v, ...(c ? [1] : [])];
    return S([P(-.1, 0, 1), P(-.36, .08), P(-.5, .27), P(-.45, .4, 1), P(-.47, .52), P(-.36, .66, 1), P(-.34, .75), P(-.16, .9), P(.03, 1, 1), P(.2, .86), P(.3, .74, 1), P(.4, .62), P(.4, .5, 1), P(.52, .38), P(.5, .22), P(.38, .08), P(.1, 0, 1)])
      + L([P(-.06, .84), P(-.18, .62), P(-.14, .44)]) + (h > 90 ? L([P(.14, .58), P(.22, .36), P(.1, .12)]) + L([P(-.24, .32), P(-.24, .2), P(-.14, .08)]) : '');
  };
  for (const m of [-1, 1]) s += L([g(m * 1.95, G + 6), g(m * 1.95, 1010)]);
  for (const y of [678, 744, 846]) for (const m of [-1, 1]) { const k = y - HZ, [x] = g(m * 1.47, y); s += cip(x, y, k * (1.4 + (m > 0 ? .05 : -.03)), k * .36); }
  // roseiras em primeiro plano
  const rose = (x, y, k, q) => put(flowerR(), x, y, k, SW, q), lf = (x, y, k, q) => put(S([[0, 0, 1], [26, -20], [58, -18], [82, 0, 1], [56, 17], [24, 17]]) + seg(4, 0, 58, 0), x, y, k, SW, q);
  for (const [x, y, k, q] of [[60, 900, 1, -80], [120, 930, 1, -50], [150, 960, .9, -12], [40, 880, .9, -110], [196, 966, .8, -60]]) s += lf(x, y, k, q);
  s += rose(72, 880, 1.05, 10) + rose(140, 934, 1.2, -20) + rose(62, 960, .95, 40);
  for (const [x, y, k, q] of [[930, 900, 1, -100], [880, 935, 1, -130], [850, 962, .9, -168], [960, 886, .9, -70]]) s += lf(x, y, k, q);
  s += rose(930, 908, 1.2, 30) + rose(862, 950, .95, 0);
  // periquitos em voo
  const bird = (x, y, k, q, m) => put(S([[34, 2, 1], [70, -8], [118, -2, 1], [76, 10], [34, 12, 1]]) + S([[4, -4, 1], [6, -34], [34, -66, 1], [38, -36], [28, -4, 1]]) + S([[-38, -4, 1], [-28, -14], [-12, -13], [14, -8], [38, 2, 1], [24, 14], [-4, 14], [-24, 6]]) + S([[2, 0, 1], [18, 22], [52, 46, 1], [48, 20], [28, 0, 1]]) + circle(-25, -5, 2.4, BLK), x, y, k, SW, q, m);
  s += bird(292, 244, .74, -12, 1);
  save('monumentos-taj', page(inside(FRAME, s, { sw: 6 }), SW));
}

// =====================================================================================
// 3. COLISEU
// Marcos: elipse de 188 x 156 m; anel exterior de quatro ordens (arcos com meias colunas toscanas, jónicas e
// coríntias; ático cego com pilastras, janela pequena em painéis alternados e mísulas dos mastros); o anel
// exterior só sobrevive a norte e termina no contraforte em rampa de Valadier; daí em diante vê-se o anel
// interior, mais baixo, com duas ordens de arcos e restos do ático.
// Perspetiva real: tudo em metros, projetado por uma só câmara num terraço 9 m acima da base.
// =====================================================================================
/** Fila de arbustos: massas redondas com folhas soltas. */
const bushRow = (l, sw, r) => l.map(([x, y, q]) => union([disc(x - q * .7, y + 4, q * .62), disc(x, y - q * .3, q * .8), disc(x + q * .72, y + 6, q * .6), disc(x, y + q * .4, q * .8)], sw) + line(`M${f(x - q * .5)} ${f(y - q * .3)}q${f(q * .3)} ${f(-q * .4)} ${f(q * .6)} ${f(-q * .1)}M${f(x + q * .1)} ${f(y + q * .2)}q${f(q * .3)} ${f(-q * .35)} ${f(q * .6)} 0`)).join('');
/** Pinheiro manso: tronco bifurcado e copa em chapéu, feita de almofadas sobrepostas. */
function pinheiro(x, y, h, w, sw, v) {
  const tw = Math.max(4, w * .035), yc = y - h * (w > 300 ? .835 : .74), lean = [.03, -.04, .02, .11][v] * w, X = x + lean; let s = '';
  const br = (a, b, c, w0, w1) => S([[a[0] - w0, a[1], 1], [b[0] - (w0 + w1) / 2, b[1]], [c[0] - w1, c[1], 1], [c[0] + w1, c[1], 1], [b[0] + (w0 + w1) / 2, b[1]], [a[0] + w0, a[1], 1]]);
  const J = lerp(x, X, .58); s += br([J - tw * .1, y - h * .5], [X - w * .08, y - h * .62], [X - w * .2, yc - h * .03], tw * .7, tw * .45) + br([J + tw * .1, y - h * .5], [X + w * .1, y - h * .64], [X + w * .24, yc - h * .03], tw * .7, tw * .45);
  s += S([[x - tw * 1.7, y + 3, 1], [x - tw * 1.05, y - h * .1], [lerp(x, X, .5) - tw * 1.1, y - h * .3], [X - tw * .9, yc, 1], [X + tw * .9, yc, 1], [lerp(x, X, .5) + tw * .95, y - h * .3], [x + tw * 1.1, y - h * .08], [x + tw * 1.9, y + 3, 1], [x, y + 7]]);
  if (w > 300) s += L([[x - 8, y - 40], [x + 2, y - h * .14], [x + 16, y - h * .26]]) + L([[X + 4, y - h * .3], [X + 1, y - h * .42], [X + 6, y - h * .53]]);
  const pad = (u, v2, pw, ph, n, sd) => { const q = rng(sd), l = []; for (let i = 0; i < n; i++) { const k = i / (n - 1), e = i === 0 || i === n - 1; l.push([lerp(-.44, .44, k), e ? 0 : .34 + .34 * Math.sin(Math.PI * k) + q.range(-.06, .06), e ? .27 : .36 + q.range(-.03, .05)]); } const arcs = l.slice(1, -1).map((z) => [z[0], z[1], z[2] * .56, 2.7 + q.range(-.2, .3), 5.5 + q.range(-.2, .4)]); const cx = X + u * w, cy = yc - v2 * h, W = pw * w, HH = ph * h, m = n + 1;
    const ds = l.map((z) => disc(cx + z[0] * W, cy - Math.max(z[1], z[2]) * HH, z[2] * HH)); // copa por cima, franja ondulada por baixo
    for (let i = 0; i < m; i++) ds.push(disc(cx + lerp(-.4, .4, i / (m - 1)) * W, cy - .12 * HH + Math.sin(Math.PI * i / (m - 1)) * .05 * HH, W * .8 / (m - 1) * .56));
    ds.push(poly([...l.map((z) => [cx + z[0] * W, cy - Math.max(z[1], z[2]) * HH]), [cx + .42 * W, cy - .1 * HH], [cx - .42 * W, cy - .1 * HH]]));
    return union(ds, sw) + arcs.map(([a, b, c, a0, a1]) => { const x1 = cx + a * W, y1 = cy - b * HH, R = c * HH; return line(`M${f(x1 + Math.cos(a0) * R)} ${f(y1 + Math.sin(a0) * R)}A${f(R)} ${f(R)} 0 0 1 ${f(x1 + Math.cos(a1) * R)} ${f(y1 + Math.sin(a1) * R)}`); }).join(''); };
  if (w > 300) { s += pad(-.02, .12, .62, .13, 6, 3) + pad(-.26, .055, .5, .11, 5, 4) + pad(.27, .05, .5, .115, 5, 6) + pad(.02, -.005, .56, .1, 6, 9); }
  else s += pad(0, .1, .74, .19, 5, v + 11) + pad(-.2, 0, .6, .16, 4, v + 21) + pad(.22, -.01, .58, .16, 4, v + 31);
  return s;
}
/** Capitel coríntio caído, a servir de banco ao gato. */
function capitel(x, y, k, sw) {
  let s = '';
  s += S([[-58, 0, 1], [58, 0, 1], [66, -40], [84, -84, 1], [-84, -84, 1], [-66, -40]]);
  const ac = (a, b, w, h) => S([[a - w * .4, b, 1], [a - w * .62, b - h * .35], [a - w * .4, b - h * .52, 1], [a - w * .6, b - h * .8], [a - w * .2, b - h * .96], [a, b - h * 1.04], [a + w * .2, b - h * .96], [a + w * .6, b - h * .8], [a + w * .4, b - h * .52, 1], [a + w * .62, b - h * .35], [a + w * .4, b, 1]]) + seg(a, b - h * .1, a, b - h * .78);
  for (const a of [-54, -18, 18, 54]) s += ac(a * 1.05, -2, 38, 62);
  for (const a of [-36, 0, 36]) s += ac(a, 0, 38, 42);
  for (const m of [-1, 1]) s += line(`M${m * 30} -66C${m * 40} -86 ${m * 72} -90 ${m * 74} -74C${m * 74} -62 ${m * 58} -62 ${m * 60} -72`);
  s += S([[-92, -84, 1], [92, -84, 1], [88, -92], [92, -104, 1], [-92, -104, 1], [-88, -92]]);
  s += S([[-66, 0, 1], [-68, 14, 1], [68, 14, 1], [66, 0, 1]]);
  return put(s, x, y, k, sw);
}
/** Gato sentado a três quartos, cauda a cair. (x, y) = base. */
function gato(x, y, k, sw, mini) {
  let s = '';
  s += S([[34, -10, 1], [58, -6], [70, 14], [60, 44], [66, 62], [58, 70], [48, 58], [50, 34], [54, 14], [40, 4], [26, 0, 1]]);
  s += L([[49, 40], [56, 42], [62, 38]]) + L([[56, 16], [62, 14], [69, 10]]);
  s += S([[-30, 0, 1], [-32, -30], [-26, -62], [-10, -84], [16, -84], [34, -58], [44, -26], [40, 0, 1]]);
  s += L([[40, 0], [18, -4], [12, -22], [26, -38]]) + L([[34, -58], [24, -56], [18, -50]]) + L([[42, -36], [32, -36], [27, -32]]);
  s += S([[-34, 0, 1], [-34, -8], [-24, -12], [-24, -52], [-14, -56], [-10, -30], [-10, -10], [-6, 0, 1]]) + S([[-10, 0, 1], [-10, -8], [-4, -12], [-2, -48], [8, -50], [10, -26], [8, -10], [14, 0, 1]]);
  s += S([[-34, -94], [-34, -112], [-30, -138, 1], [-14, -124], [4, -125], [20, -138, 1], [24, -112], [22, -92], [6, -78], [-16, -78]]);
  s += pp([[-28, -128], [-27, -116], [-20, -121]], {}) + pp([[18, -128], [17, -116], [10, -121]]);
  for (const a of [-18, 9]) s += mini ? ellipse(a, -102, 2.4, 4.4, 0, BLK) : S([[a - 9, -102, 1], [a, -110], [a + 9, -102, 1], [a, -95]]) + ellipse(a, -102.5, .9, 4.2, 0, BLK);
  s += pp([[-8, -94], [-1, -94], [-4.5, -90]], BLK) + L([[-4.5, -90], [-7, -86], [-12, -87]], sw * .7) + L([[-4.5, -90], [-2, -86], [3, -87]], sw * .7);
  s += L([[-9, -124], [-8, -116]]) + L([[-2, -125], [-2, -116]]);
  return put(s, x, y, k, sw);
}
/** Vespa clássica de perfil, virada para a esquerda. (x, y) = chão junto à roda da frente. */
function vespa(x, y, k, sw) {
  let s = ''; const wheel = (a) => circle(a, -34, 34) + circle(a, -34, 20) + circle(a, -34, 7);
  s += wheel(252);
  s += pp([[150, -16], [158, -20], [146, 0], [138, 0]]);
  // corpo: escudo, estrado e cauda numa só linha
  s += S([[86, -20, 1], [176, -20, 1], [214, -24], [226, -58], [258, -70], [290, -54], [302, -32, 1], [326, -46], [330, -76], [310, -112], [272, -130], [212, -132], [184, -122], [172, -92], [164, -48, 1], [112, -46, 1], [92, -74], [80, -120], [78, -166, 1], [64, -166, 1], [60, -112], [68, -60]]);
  s += line('M92 -33H168');
  // capota lateral do motor
  s += S([[196, -58], [206, -92], [242, -110], [288, -100], [314, -74], [310, -52], [286, -56], [258, -70], [228, -58], [214, -44]]);
  s += line('M232 -92L240 -80M246 -96L254 -84M260 -97L268 -85');
  // roda e guarda-lamas da frente
  s += wheel(36);
  s += S([[70, -100, 1], [66, -58], [76, -30, 1], [64, -26], [46, -56], [16, -56], [-4, -34, 1], [-10, -48], [2, -74], [36, -86], [56, -100, 1]]);
  // coluna, guiador e farol
  s += S([[60, -166, 1], [56, -190], [68, -204], [100, -204], [134, -198], [136, -186], [100, -188], [84, -180], [82, -166, 1]]);
  s += S([[110, -205, 1], [136, -200, 1], [136, -184, 1], [110, -187, 1]]);
  s += circle(58, -188, 16) + circle(58, -188, 9);
  s += line('M88 -204L96 -232') + circle(99, -242, 12);
  // selim e farolim
  s += S([[178, -122, 1], [184, -144], [206, -150], [240, -144], [284, -148], [300, -136], [298, -122, 1], [240, -128]]) + L([[238, -144], [240, -134], [238, -128]]);
  s += S([[318, -98, 1], [332, -96], [336, -80], [328, -74, 1]]);
  return put(s, x, y, k, sw);
}

function coliseu() {
  const SW = 3, r = rng(77); let s = '';
  const CX = 497, HZ = 566, F = 812, EYE = 10.7, ZC = 172, YAW = -.62;
  const P = (x, y, z) => [CX + F * x / z, HZ - F * (y - EYE) / z];
  const A = 94, B = 78, N = 60;
  // ponto da elipse: t em vãos (0..N), y altura, d recuo para dentro
  const E = (t, y, d = 0) => { const a = t / N * TAU, X = (A - d) * Math.cos(a), Z = (B - d) * Math.sin(a), c = Math.cos(YAW), k = Math.sin(YAW); return P(X * c - Z * k, y, ZC + X * k + Z * c); };
  const front = (t, d = 0) => { const a = E(t - .1, 0, d), b = E(t + .1, 0, d); return b[0] - a[0]; }; // >0: parede voltada para nós
  const arc = (t0, t1, y, d, n = 6) => Array.from({ length: n + 1 }, (_, i) => E(lerp(t0, t1, i / n), y, d));
  const quad = (t0, y0, t1, y1, d = 0) => [...arc(t0, t1, y0, d, 3), ...arc(t1, t0, y1, d, 3)];

  // ---------- céu ----------
  s += circle(742, 176, 62) + circle(742, 176, 42);
  s += cloud(842, 236, 180, 56, [[-.42, 0, .32], [-.14, .52, .46], [.16, .48, .5], [.42, 0, .3]], SW, [[.16, .48, .3, 2.8, 5.6], [-.14, .52, .26, 2.8, 5.4]]);
  s += cloud(500, 140, 170, 52, [[-.42, 0, .3], [-.18, .5, .44], [.12, .6, .5], [.42, 0, .32]], SW, [[.12, .6, .3, 2.8, 5.6]]);

  // ---------- vãos ----------
  const H = [0, 12.4, 23.8, 35.2, 48.5];
  /** Vão com arco: abertura, intradorso e coluna. */
  const bay = (t, y0, y1, d, o = {}) => {
    const w = E(t + 1, y0, d)[0] - E(t, y0, d)[0]; let b = '';
    const oh = (y1 - y0) * .7, hw = .285, ys = y0 + oh - hw * 9.7 * .5, base = y0 + (o.ped ?? 0);
    const op = (dd, sh = 0) => { const q = [E(t + .5 - hw + sh, base, dd)]; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); q.push(E(t + .5 + Math.cos(a) * hw + sh, ys + Math.sin(a) * hw * 9.7 * .56, dd)); } q.push(E(t + .5 + hw + sh, base, dd)); return q; };
    const O = op(d);
    b += inside(poly(O), w > 13 ? pp(op(d + 3.2)) : '');
    if (w > 26) { const q = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); q.push(E(t + .5 + Math.cos(a) * hw * 1.3, ys + Math.sin(a) * hw * 9.7 * .72, d)); } b += ln(q); }
    return b;
  };
  const col = (t, y0, y1, d) => { const w = .085, c = 1.1; return pp([E(t - w, y0, d - .8), E(t + w, y0, d - .8), E(t + w, y1 - c, d - .8), E(t - w, y1 - c, d - .8)]) + pp([E(t - w * 1.7, y1 - c, d - .8), E(t + w * 1.7, y1 - c, d - .8), E(t + w * 1.7, y1, d - .8), E(t - w * 1.7, y1, d - .8)]); };
  const wallTier = (t0, t1, y0, y1, d, o = {}) => {
    let b = pp([...arc(t0, t1, y0, d, 40), ...arc(t1, t0, y1, d, 40)]);
    const ent = 1.9;
    for (let t = t0; t < t1; t++) b += bay(t, y0, y1 - ent, d, o);
    for (let t = t0; t <= t1; t++) if (E(t + .5, 0, d)[0] - E(t - .5, 0, d)[0] > 15) b += col(t, y0 + .1, y1 - ent, d);
    b += pp([...arc(t0, t1, y1 - ent, d - .9, 40), ...arc(t1, t0, y1, d - .9, 40)]);
    return b;
  };
  const wide = (t, d) => E(t + .5, 0, d)[0] - E(t - .5, 0, d)[0];
  let T0 = 30, T1 = 62; while (wide(T0, 0) < 9) T0++; while (wide(T1, 12) < 11) T1--;
  const TB = 49; // quebra do anel exterior
  const steps = (l) => { const o = [l[0]]; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = 5; for (let k = 1; k <= n; k++) { const u = k / n + (k < n ? r.range(-.05, .05) : 0); o.push([lerp(a[0], b[0], u - .07), lerp(a[1], b[1], (k - .75) / n)], [lerp(a[0], b[0], u), lerp(a[1], b[1], k / n)]); } } return o; };

  // pinheiros mansos e colina do Palatino ao longe
  s += L([[690, 560], [780, 520], [870, 512], [960, 498], [1010, 502]]);
  s += pinheiro(890, 566, 226, 176, SW, 0) + pinheiro(782, 566, 158, 130, SW, 1);

  s += pp([...arc(T0 - 1.5, T1 + 1.5, 0, -15, 50), ...arc(T1 + 1.5, T0 - 1.5, 3, 4, 50)]);
  // ---------- anel interior, recuado 12 m, com o ático em ruína atrás ----------
  const D = 12, D2 = 17;
  { const top = [], ys = [31, 34, 33.2, 30, 31.4, 29.5, 27, 28.4, 27.4, 28.2, 26.4, 27.2, 26.2, 26.6, 26]; let i = 0;
    for (let t = TB - 3; t <= T1; t += .75, i++) { const y = ys[Math.min(i, ys.length - 1)]; top.push(E(t, y, D2), E(t + .75, y - (i % 3 ? 0 : 1), D2)); }
    const b = [...arc(TB - 3, T1 + .75, 20, D2, 20)].reverse(); let q = '';
    for (let t = TB - 2; t < T1 - 1; t++) q += pp([E(t + .3, 21, D2), E(t + .3, 24, D2), E(t + .4, 25.4, D2), E(t + .5, 25.8, D2), E(t + .6, 25.4, D2), E(t + .7, 24, D2), E(t + .7, 21, D2)]);
    s += pp([...top, ...b]) + (t => q)(0); }
  s += wallTier(TB - 2, T1, 0, 11.6, D) + wallTier(TB - 2, T1, 11.6, 22.6, D);

  // ---------- anel exterior, recortado pela rampa de Valadier ----------
  const edge = steps([[TB + 3, 0], [TB + 2.7, H[1]], [TB + 1.4, H[2]], [TB + .3, H[3]], [TB - 1, H[4] + 1]]).map(([t, y]) => E(t, y, -.9));
  const sil = [...arc(T0 - .8, TB + 3, 0, -.9, 40), ...edge.slice(1), ...arc(TB - 1, T0 - .8, H[4] + 1, -.9, 40)];
  let o = '';
  o += wallTier(T0, TB + 4, H[0], H[1], 0) + wallTier(T0, TB + 3, H[1], H[2], 0, { ped: .7 }) + wallTier(T0, TB + 2, H[2], H[3], 0, { ped: .7 });
  o += pp([...arc(T0, TB + 1, H[3], 0, 40), ...arc(TB + 1, T0, H[4], 0, 40)]);
  for (let t = T0; t <= TB; t++) { const w = wide(t, 0);
    if (w > 11) { const e = .075; o += pp([E(t - e, H[3], -.4), E(t + e, H[3], -.4), E(t + e, H[4] - 1.6, -.4), E(t - e, H[4] - 1.6, -.4)]); }
    if (w > 14 && t < TB) { if ((t - T0) % 2) o += pp(quad(t + .36, H[3] + 3.2, t + .64, H[3] + 6.6)); if (w > 18) for (const u of [.3, .5, .7]) o += pp(quad(t + u - .05, H[3] + 8.4, t + u + .05, H[3] + 9.8, -.9)); } }
  o += pp([...arc(T0, TB + 1, H[4] - 1.6, -.9, 40), ...arc(TB + 1, T0, H[4] + 1, -.9, 40)]);
  s += inside(poly(sil), o, { sw: 4 });

  // ---------- praça e terraço em primeiro plano ----------
  const TY = 9, Q = (x, z, h = 0) => P(x, TY + h, z); // chão do terraço
    s += bushRow([[56, 676, 30], [150, 684, 26], [214, 690, 20], [452, 688, 22], [500, 684, 26], [548, 690, 20], [726, 688, 22], [776, 682, 28], [832, 686, 24], [890, 676, 30], [944, 680, 28]], SW, r);
  const ZE = 8.6; // aresta do terraço
  s += pp([Q(-12, ZE, .38), Q(12, ZE, .38), Q(12, ZE), Q(-12, ZE)]) + pp([Q(-12, ZE + .5, .38), Q(12, ZE + .5, .38), Q(12, ZE, .38), Q(-12, ZE, .38)]);
  for (let x = -6.2; x < 7; x += 1.55) s += ln([Q(x, ZE), Q(x, ZE, .38)]);
  s += pp([Q(-14, ZE), Q(14, ZE), [1300, 1100], [-300, 1100]]);
  const zs = [ZE, 7, 5.8, 4.8, 4.05, 3.4];
  zs.forEach((z, i) => { if (i) s += ln([Q(-14, z), Q(14, z)]); if (i < zs.length - 1) for (let x = -6 + (i % 2) * .75; x < 6.4; x += 1.5) s += ln([Q(x, z), Q(x + r.range(-.03, .03), zs[i + 1])]); });

  // andorinhões
  for (const [x, y, k, q] of [[424, 226, .8, -8], [486, 262, .6, 6], [640, 208, .55, -14]]) s += put(S([[0, -5, 1], [30, -26], [78, -26, 1], [40, -12], [12, 6, 1], [20, 24, 1], [4, 18], [-12, 26, 1], [-10, 6, 1], [-36, -8], [-74, -14, 1], [-30, -24], [-6, -6, 1]]), x, y, k, SW, q);
  s += pinheiro(100, 906, 806, 470, SW, 3);
  s += capitel(300, 930, 1.05, SW) + gato(300, 822, 1.25, SW);
  s += vespa(560, 902, 1.12, SW);
  save('monumentos-coliseu', page(inside(FRAME, s, { sw: 5 }), SW));
}

// =====================================================================================
// 4. NOTRE-DAME DE PARIS (fachada ocidental)
// Marcos, em metros (41 de largura, 69 de altura): quatro contrafortes; três portais em ogiva com tímpano, mainel e
// estátuas (o da esquerda, da Virgem, é o único com empena); galeria com 28 reis; balaustrada da Virgem; rosácea de
// 12 + 24 pétalas entre duas janelas geminadas; galeria de colunelos; quimeras; duas torres sem agulha, a norte
// ligeiramente mais larga, com dois vãos altos de persianas; atrás, a agulha de Viollet-le-Duc.
// =====================================================================================
/** Ogiva: (x, y) = meio da base; w vão, h altura total, q = altura da parte curva. */
const ogiva = (x, y, w, h, q = w * .85) => { const a = w / 2, s = y - h + q; return `M${f(x - a)} ${f(y)}V${f(s)}C${f(x - a)} ${f(s - q * .5)} ${f(x - a * .5)} ${f(s - q * .84)} ${f(x)} ${f(y - h)}C${f(x + a * .5)} ${f(s - q * .84)} ${f(x + a)} ${f(s - q * .5)} ${f(x + a)} ${f(s)}V${f(y)}Z`; };
/** Pontos ao longo da curva de uma ogiva, da esquerda para a direita. */
function ogPts(x, y, w, h, q, n) { const a = w / 2, s = y - h + q, B = (p, t) => { const u = 1 - t; return [0, 1].map((m) => u * u * u * p[0][m] + 3 * u * u * t * p[1][m] + 3 * u * t * t * p[2][m] + t * t * t * p[3][m]); }, l = [[x - a, s], [x - a, s - q * .5], [x - a * .5, s - q * .84], [x, y - h]], o = []; for (let i = 0; i <= n; i++) { const t = i / n * 2; o.push(t <= 1 ? B(l, t) : B(l.map(([X, Y]) => [2 * x - X, Y]), 2 - t)); } return o; }
/** Estátua de pé; (x, y) = pés, h altura, w largura. crown = rei. */
const estatua = (x, y, h, w, crown) => { const hy = y - h * .85, rx = w * .39, ry = Math.min(h * .14, rx * 1.3), q = rx * 1.08;
  const body = `M${f(x - w * .5)} ${f(y)}L${f(x - w * .4)} ${f(y - h * .45)}Q${f(x - w * .56)} ${f(y - h * .72)} ${f(x)} ${f(y - h * .74)}Q${f(x + w * .56)} ${f(y - h * .72)} ${f(x + w * .4)} ${f(y - h * .45)}L${f(x + w * .5)} ${f(y)}Z`;
  if (crown) return shape(body, { sw: 1.2 }) + shape(`M${f(x)} ${f(hy + ry)}C${f(x - q * .9)} ${f(hy + ry)} ${f(x - q)} ${f(hy)} ${f(x - q)} ${f(hy - ry * .4)}L${f(x - q * 1.02)} ${f(hy - ry * 1.5)}L${f(x - q * .5)} ${f(hy - ry * 1.3)}L${f(x)} ${f(hy - ry * 1.8)}L${f(x + q * .5)} ${f(hy - ry * 1.3)}L${f(x + q * 1.02)} ${f(hy - ry * 1.5)}L${f(x + q)} ${f(hy - ry * .4)}C${f(x + q)} ${f(hy)} ${f(x + q * .9)} ${f(hy + ry)} ${f(x)} ${f(hy + ry)}Z`, { sw: 1.2 });
  if (w < 11.5) return union([body, `M${f(x - rx)} ${f(hy)}a${f(rx)} ${f(ry * 1.1)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry * 1.1)} 0 1 0 ${f(-2 * rx)} 0Z`], 1.1);
  return shape(body, { sw: 1.2 }) + ellipse(x, hy, rx, ry, 0, { sw: 1.2 }); };

function notredame() {
  const SW = 2.2, r = rng(163), K = 10.2, X0 = 336, Y0 = 776; let s = '';
  const U = (u) => X0 + u * K, V = (v) => Y0 - v * K;
  const B = (u0, v0, u1, v1, o) => box(U(u0), V(v1), (u1 - u0) * K, (v1 - v0) * K, o);
  const og = (u, v, w, h, q = w * .85, o) => shape(ogiva(U(u), V(v), w * K, h * K, q * K), o);

  // ---------- céu e casario ----------
  s += cloud(196, 210, 210, 70, [[-.42, 0, .3], [-.2, .46, .42], [.06, .62, .5], [.28, .4, .38], [.44, 0, .24]], SW, [[.06, .62, .3, 2.8, 5.6], [-.2, .46, .24, 2.8, 5.4], [.28, .4, .22, 3.2, 6]]);
  s += cloud(120, 330, 170, 52, [[-.42, 0, .3], [-.14, .5, .46], [.16, .5, .44], [.42, 0, .28]], SW, [[-.14, .5, .28, 2.8, 5.6], [.16, .5, .26, 3, 5.8]]);
  s += cloud(842, 420, 170, 56, [[-.42, 0, .3], [-.14, .5, .46], [.16, .5, .44], [.42, 0, .28]], SW, [[-.14, .5, .28, 2.8, 5.6], [.16, .5, .26, 3, 5.8]]);
  s += predio(30, 780, 150, 178, SW, 5, 4) + predio(180, 780, 160, 150, SW, 5, 3);
  s += predio(790, 780, 120, 120, SW, 4, 3) + predio(908, 780, 100, 150, SW, 3, 3);

  for (const [x, y, k, q] of [[270, 96, .62, -8], [176, 74, .5, 8], [262, 306, .55, -14], [96, 122, .5, -4]]) s += put(S([[0, -5, 1], [30, -26], [78, -26, 1], [40, -12], [12, 6, 1], [20, 24, 1], [4, 18], [-12, 26, 1], [-10, 6, 1], [-36, -8], [-74, -14, 1], [-30, -24], [-6, -6, 1]]), x, y, k, SW, q);
  s += cloud(236, 450, 190, 60, [[-.42, 0, .3], [-.16, .52, .46], [.14, .56, .5], [.42, 0, .3]], SW, [[-.16, .52, .28, 2.8, 5.6], [.14, .56, .3, 3, 5.8]]);
  // ---------- agulha, por trás ----------
  { const x = U(20.9), y = V(46), h = 17.2 * K; s += pp([[x - 17, y], [x - 14, y - h * .3], [x + 14, y - h * .3], [x + 17, y]]) + shape(ogiva(x - 6.5, y - 4, 9, 40, 8)) + shape(ogiva(x + 6.5, y - 4, 9, 40, 8));
    s += pp([[x - 16, y - h * .3], [x + 16, y - h * .3], [x + 11, y - h * .36], [x - 11, y - h * .36]]) + pp([[x - 13, y - h * .36], [x + 13, y - h * .36], [x, y - h]]) + seg(x, y - h * .36, x, y - h * .6);
    for (const v of [.5, .64, .77]) { const w = 13 * (1 - (v - .36) / .64) + 3; s += seg(x - w, y - h * v, x + w, y - h * v, 3); }
    s += seg(x, y - h, x, y - h - 13) + seg(x - 4, y - h - 8, x + 4, y - h - 8); }

  // ---------- torres ----------
  const torre = (a, b) => { const c = (a + b) / 2; let q = B(a, 45, b, 66);
    for (const u of [a, b - 1.7, c - .75]) { const w = u === c - .75 ? 1.5 : 1.7; q += B(u, 45, u + w, 65); if (w > 1.6) for (const v of [51, 57, 62]) q += B(u - .15, v, u + w + .15, v + .5); }
    const bw = (b - a - 4.9) / 2; for (const m of [a + 1.7 + bw / 2, b - 1.7 - bw / 2]) {
      q += og(m, 46.6, bw - .2, 17.4, 4) + og(m, 46.6, bw - 1.7, 16, 3.2); const w = bw - 1.7, d = ogiva(U(m), V(46.6), w * K, 16 * K, 3.2 * K);
      let l = ''; for (let v = 48.4; v < 61; v += 1.5) l += pp([[U(m - w / 2), V(v)], [U(m + w / 2), V(v)], [U(m + w / 2), V(v - .5)], [U(m - w / 2), V(v - .5)]], BLK); q += inside(d, l) + og(m, 60.2, w * .5, 0.01, .01); }
    q += B(a - .3, 64.6, b + .3, 65.6) + B(a - .5, 65.6, b + .5, 66.3);
    const n = 9; q += B(a - .2, 66.3, b + .2, 68.2); for (let i = 0; i < n; i++) q += og(lerp(a - .2, b + .2, (i + .5) / n), 66.4, (b - a) / n - .35, 1.5, .8); q += B(a - .4, 68.1, b + .4, 68.6);
    for (const u of [a, b]) q += pp([[U(u) - 5, V(68.5)], [U(u) + 5, V(68.5)], [U(u), V(70.6)]]);
    return q; };
  s += torre(0, 15.2) + torre(26.4, 41);

  // ---------- galeria de colunelos ----------
  s += B(0, 37.6, 41, 45.4);
  { const n = 20; for (let i = 0; i < n; i++) { const u = lerp(.3, 40.7, (i + .5) / n); s += og(u, 38.2, 1.72, 6.3, 1.7) + seg(U(u), V(38.2), U(u), V(42.8), 2.4) + line(`M${f(U(u - .86))} ${f(V(42.6))}Q${f(U(u - .7))} ${f(V(43.4))} ${f(U(u))} ${f(V(42.8))}Q${f(U(u + .7))} ${f(V(43.4))} ${f(U(u + .86))} ${f(V(42.6))}`, 1.6); } }
  s += B(-.3, 37.2, 41.3, 38) + B(-.3, 45, 41.3, 45.8);
  s += B(-.1, 45.8, 41.1, 47.4); for (let i = 0; i < 26; i++) { const u = lerp(-.1, 41.1, (i + .5) / 26); s += circle(U(u), V(46.55), 5.2, { sw: 1.7 }); } s += B(-.3, 47.2, 41.3, 47.7);
  // quimeras empoleiradas nos cantos da balaustrada
  const quimera = (u, m) => put(S([[-6, -14, 1], [-20, -20], [-27, -44, 1], [-16, -38], [-12, -44, 1], [-4, -30], [2, -20]]) + S([[-12, 0, 1], [-13, -14], [-8, -26], [-4, -34], [-6, -46, 1], [2, -41], [8, -48, 1], [11, -38], [19, -32], [17, -26, 1], [11, -25], [9, -17], [14, -10], [15, 0, 1]]) + L([[-4, 0], [-4, -9], [3, -14]]) + circle(8, -34, 1.2, BLK), U(u), V(47.7), 1.05, 1.9, 0, m);
  s += quimera(17.3, 1) + quimera(24.4, -1);

  // ---------- andar da rosácea ----------
  s += B(0, 24, 41, 37.2);
  for (const [a, b] of [[3, 12.6], [29.3, 38.2]]) { const c = (a + b) / 2, w = b - a; s += og(c, 24, w - .4, 12.6, 6) + og(c, 24, w - 2, 11.6, 5.2); s += circle(U(c), V(33.2), 11.5) + circle(U(c), V(33.2), 5.6, { sw: 1.7 }); for (const m of [-1, 1]) { const x = c + m * (w - 2) * .235; s += og(x, 24, (w - 2) * .43, 8.3, 2.6) + og(x, 24, (w - 2) * .43 - 1, 7.5, 2) + seg(U(x), V(24), U(x), V(31)); } }
  { const x = U(20.95), y = V(30.7), Rr = (q) => q * K; // rosácea
    s += shape(`M${x - 53} ${V(24)}V${f(y)}A53 53 0 0 1 ${x + 53} ${f(y)}V${V(24)}Z`) + circle(x, y, 47);
    const pet = (n, r0, r1, off) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU, h = Math.PI / n * .84, p = (R, z) => [x + R * Math.cos(a + z), y + R * Math.sin(a + z)], A = p(r0, -h), C = p(r1 * .9, -h), D = p(r1 * 1.05, 0), E = p(r1 * .9, h), G = p(r0, h); s += shape(`M${A.map(f)}L${C.map(f)}Q${D.map(f)} ${E.map(f)}L${G.map(f)}Z`, { sw: 1.7 }); } };
    pet(24, 29.5, 42.6, .5); s += circle(x, y, 28); pet(12, 10.5, 25.4, 0); s += circle(x, y, 8.6) + circle(x, y, 3.6);
    for (const m of [-1, 1]) s += circle(x + m * 43, V(35.7), 6.4); }
  // contrafortes deste andar
  const BT = [[0, 3], [12.6, 15.7], [26.2, 29.3], [38.2, 41]];
  for (const [a, b] of BT) s += B(a, 24, b, 37.2) + og((a + b) / 2, 25.6, 1.6, 9.8, 1.6) + B(a - .15, 23.9, b + .15, 25);
  // Virgem com dois anjos; Adão e Eva
  s += circle(U(20.95), V(27.5), 10) + estatua(U(20.95), V(24), 42, 13) + estatua(U(18.6), V(24), 32, 11) + estatua(U(23.3), V(24), 32, 11) + estatua(U(7.8), V(24), 32, 10) + estatua(U(33.75), V(24), 32, 10);
  s += B(-.2, 22.8, 41.2, 24.6); for (let i = 0; i < 36; i++) s += og(lerp(-.2, 41.2, (i + .5) / 36), 22.9, .8, 1.5, .5, { sw: 1.6 });

  // ---------- portais ----------
  s += B(0, 0, 41, 18);
  const portal = (a, b, top, gable) => { const c = (a + b) / 2, W = b - a; let q = '';
    if (gable) q += pp([[U(a), V(11)], [U(c), V(17.4)], [U(b), V(11)]]) + circle(U(c), V(15.1), 6);
    const n = 3, st = 1.02, qz = (top - 6.4) * .98, L0 = 5.7;
    for (let i = 0; i < n; i++) { const w = W - .3 - i * 2 * st, h = top - i * 1.1, k = qz - i * 1; q += og(c, 0, w, h, k);
      if (i < n - 1) { const N = 16 - i * 2, o = ogPts(U(c), V(0), w * K, h * K, k * K, N), z = ogPts(U(c), V(0), (w - 2 * st) * K, (h - 1.1) * K, (k - 1) * K, N); for (let j = 0; j <= N; j++) if (j !== N / 2) q += ln([o[j], z[j]], 1.7); } }
    const w = W - .3 - (n - 1) * 2 * st, hw = w / 2; // interior: portas, lintel, tímpano, mainel
    const d = ogiva(U(c), V(0), w * K, (top - (n - 1) * 1.1) * K, (qz - (n - 1)) * K), S2 = L0 + 1.9;
    let t = B(c - hw, L0, c + hw, S2); const m2 = W > 10 ? 5 : 4;
    for (let i = 0; i < m2; i++) t += estatua(U(lerp(c - hw, c + hw, (i + .5) / m2)), V(L0 + .1), 17, 9.5);
    const ty = V(S2), tk = top / 16.2; t += circle(U(c), ty - 21 * tk, 11.5 * tk) + estatua(U(c), ty, 33 * tk, 14) + (gable === undefined && W > 10 ? estatua(U(c - hw * .55), ty, 19, 10) + estatua(U(c + hw * .55), ty, 19, 10) : '');
    for (const m of [-1, 1]) { const x0 = c + (m < 0 ? -hw : .5), wd = hw - .5; t += B(x0, 0, x0 + wd, L0); const xa = U(m < 0 ? x0 : x0 + wd), dr = m < 0 ? 1 : -1, l = wd * K; for (const v of [1.5, 3.9]) t += line(`M${f(xa)} ${f(V(v))}h${f(dr * l * .7)}`, 3); }
    t += B(c - .5, 0, c + .5, 1.3) + B(c - .5, 1.3, c + .5, L0) + estatua(U(c), V(1.4), 38, 9);
    q += inside(d, t);
    for (const m of [-1, 1]) for (let i = 0; i < 2; i++) { const x = c + m * (W / 2 - .15 - (i + .5) * st), x0 = U(x) - st * K / 2; q += box(x0, V(6.4), st * K, 4.2 * K, BLK) + estatua(U(x), V(2.3), 38, 9) + box(x0, V(2.2), st * K, 2.2 * K) + box(x0, V(6.9), st * K, 6); }
    return q; };
  s += portal(3, 12.6, 13.6, true) + portal(15.7, 26.2, 16.2) + portal(29.3, 38.2, 13.6);
  for (const [a, b] of BT) { const c = (a + b) / 2; s += B(a, 0, b, 18) + B(a - .25, 0, b + .25, 1.6) + B(a, 8, b, 8.6); s += og(c, 9.4, 1.9, 5.4, 1.4, BLK) + estatua(U(c), V(9.5), 38, 12) + pp([[U(c - 1.3), V(14.4)], [U(c), V(17.2)], [U(c + 1.3), V(14.4)]]) + og(c, 2.6, 1.7, 4.6, 1.3); }
  // galeria dos reis
  s += B(-.2, 17.4, 41.2, 18.2) + B(0, 18.2, 41, 22.8);
  for (let i = 0; i < 28; i++) { const u = lerp(.1, 40.9, (i + .5) / 28); s += og(u, 18.2, 1.24, 4.35, .9, BLK) + estatua(U(u), V(18.3), 35, 9.8, true); }
  s += B(-.3, 22.3, 41.3, 23);

  // ---------- adro, arvoredo e cais da ilha ----------
  s += land([[0, 776], [500, 776], [1000, 776]], SW);
  s += arvore(286, 790, 150, 120, SW, 3) + arvore(800, 790, 165, 130, SW, 8) + arvore(64, 792, 130, 110, SW, 5) + arvore(912, 792, 140, 110, SW, 6) + arvore(178, 792, 118, 100, SW, 7);
  s += transeuntes(SW);
  const WY = 792, RY = 826; // topo e base do cais
  s += box(-10, WY - 6, 1020, 9) + box(-10, WY + 3, 1020, RY - WY - 3);
  for (let j = 0; j < 2; j++) { const y = WY + 3 + j * 16; if (j) s += seg(0, y, 1000, y); for (let x = 20 + j * 26; x < 1000; x += r.range(44, 60)) s += seg(x, y, x, j ? RY : y + 16); }
  // Sena
  s += land([[0, RY], [1000, RY]], SW);
  const lens = (x, y, w, h) => shape(`M${f(x - w / 2)} ${y}Q${f(x - w * .2)} ${f(y - h)} ${f(x + w * .05)} ${f(y - h * .35)}T${f(x + w / 2)} ${y}Q${f(x + w * .2)} ${f(y + h)} ${f(x - w * .06)} ${f(y + h * .4)}T${f(x - w / 2)} ${y}Z`);
  for (const [x, y, w] of [[630, 886, 110], [700, 846, 60], [496, 884, 50]]) s += lens(x, y, w, 12);
  s += peniche(596, 866, SW);
  s += ponte(SW);

  // ---------- primeiro plano: parapeito, alfarrabista, flores, gato, cerejeira ----------
  const PY = 896;
  s += box(-10, PY + 12, 1020, 120) + box(-10, PY, 1020, 13);
  for (let x = 40; x < 1000; x += 92) s += seg(x, PY, x, PY + 13); for (let x = 0; x < 1000; x += 74) s += seg(x + 10, PY + 13, x + 10, PY + 44) + seg(x + 46, PY + 44, x + 46, 1000); s += seg(0, PY + 44, 1000, PY + 44);
  s += cerejeira(SW);
  s += gato(536, PY + 3, .8, SW, true);
  s += banca(SW, r);
  s += leitor(414, 962, .98, SW);
  for (const [x, k, q] of [[700, 1.3, 1], [902, 1.3, 2]]) s += balde(x, 962, k, SW, q);
  save('monumentos-notredame', page(inside(FRAME, s, { sw: 4.5 }), SW));
}

/** Prédio haussmanniano: n vãos, fl andares, mansarda de zinco com lucarnas e chaminés. */
function predio(x, y, w, h, sw, n, fl) {
  let s = ''; const mh = 44, c = w / n;
  s += box(x + w * .12, y - h - mh - 22, 30, 30) + box(x + w * .7, y - h - mh - 18, 24, 26); for (const a of [.12, .7]) for (let i = 0; i < 3; i++) s += box(x + w * a + 1 + i * 8.5, y - h - mh - (a < .5 ? 32 : 28), 7, 10, { sw: 1.6 });
  s += pp([[x, y - h], [x + 10, y - h - mh], [x + w - 10, y - h - mh], [x + w, y - h]]) + box(x + 6, y - h - mh - 5, w - 12, 6);
  for (let i = 0; i < n; i++) { const X = x + c * (i + .5); s += box(X - 8, y - h - 30, 16, 28) + pp([[X - 11, y - h - 29], [X, y - h - 39], [X + 11, y - h - 29]]); }
  s += box(x, y - h, w, h) + box(x - 3, y - h - 3, w + 6, 7); const fh = (h - 8) / fl;
  for (let j = 0; j < fl; j++) { const Y = y - h + 8 + j * fh; for (let i = 0; i < n; i++) { const X = x + c * (i + .5); s += box(X - 8, Y + 3, 16, fh - 9); s += box(X - 11, Y + fh - 17, 22, 10); } s += seg(x, Y + fh - 2, x + w, Y + fh - 2); }
  return s;
}
/** Plátano: tronco e massas de folhagem sobrepostas. */
function arvore(x, y, h, w, sw, sd) {
  const r = rng(sd); let s = S([[x - 8, y, 1], [x - 5, y - h * .25], [x - 9, y - h * .5, 1], [x + 9, y - h * .5, 1], [x + 5, y - h * .25], [x + 8, y, 1]]);
  for (const [u, v, q] of [[-.05, .84, .26], [-.27, .68, .24], [.26, .7, .25], [0, .62, .26], [-.32, .47, .22], [.32, .48, .22], [.02, .42, .23]]) { const X = x + u * w, Y = y - v * h, R = q * w, n = 7, a0 = r() * 6, ds = [disc(X, Y, R * .82)]; for (let i = 0; i < n; i++) ds.push(disc(X + Math.cos(a0 + i / n * TAU) * R * .66, Y + Math.sin(a0 + i / n * TAU) * R * .56, R * .42)); s += union(ds, sw) + line(`M${f(X - R * .5)} ${f(Y)}q${f(R * .15)} ${f(-R * .4)} ${f(R * .5)} ${f(-R * .2)}M${f(X)} ${f(Y + R * .4)}q${f(R * .2)} ${f(-R * .36)} ${f(R * .55)} ${f(-R * .1)}`, 1.7); }
  return s;
}
/** Pessoas pequenas no adro. */
function transeuntes(sw) {
  let s = ''; for (const [x, h, k] of [[392, 30, 0], [408, 27, 1], [470, 29, 1], [560, 30, 0], [612, 26, 1], [628, 30, 0], [704, 29, 1]]) {
    s += S(k ? [[x - 7, 787, 1], [x - 4, 787 - h * .5], [x - 5, 787 - h * .74], [x, 787 - h * .8], [x + 5, 787 - h * .74], [x + 4, 787 - h * .5], [x + 8, 787, 1]] : [[x - 5, 787, 1], [x - 6, 787 - h * .72], [x, 787 - h * .8], [x + 6, 787 - h * .72], [x + 5, 787, 1]]) + circle(x, 787 - h * .92, 4.8, { sw: 1.5 }); }
  return s;
}
/** Barcaça com vasos de flores. */
function peniche(x, y, sw) {
  let s = S([[x - 116, y - 20, 1], [x + 106, y - 22, 1], [x + 122, y - 30, 1], [x + 112, y - 4], [x + 96, y + 8, 1], [x - 100, y + 8, 1], [x - 114, y - 4]]) + line(`M${x - 114} ${y - 11}L${x + 114} ${y - 14}`);
  s += box(x - 72, y - 40, 130, 20) + box(x - 76, y - 44, 138, 5); for (let i = 0; i < 6; i++) s += box(x - 64 + i * 20, y - 35, 13, 10);
  s += box(x + 66, y - 36, 26, 15); for (let i = 0; i < 3; i++) s += circle(x + 70 + i * 9, y - 39, 6);
  return s;
}
/** Petit-Pont: arco único abatido em cantaria, com balaustrada e candeeiros. */
function ponte(sw) {
  const top = (x) => 798 - 9 * Math.sin((x - 700) / 330 * Math.PI) + (x - 700) * .02; let s = '';
  const xs = Array.from({ length: 13 }, (_, i) => 700 + i * 27);
  s += pp([...xs.map((x) => [x, top(x)]), [1024, 900], [700, 900]]);
  const A = (k) => Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (1 - i / 20); return [864 + Math.cos(a) * (122 + k), 886 - Math.sin(a) * (58 + k * .9)]; });
  const a = A(0), b = A(13); s += pp([...b, [987, 900], [741, 900]].map((p) => p)) + pp([...a, [986, 900], [742, 900]]);
  for (let i = 1; i < 20; i += 1) s += ln([a[i], b[i]], 1.7);
  s += line('M750 893h60M830 888h90M940 894h40', 1.7);
  s += pp([...xs.map((x) => [x, top(x)]), ...[...xs].reverse().map((x) => [x, top(x) + 6])]);
  for (let i = 0; i < 24; i++) { const x = 706 + i * 13.4; s += box(x, top(x) - 16, 6, 16, { sw: 1.7 }); }
  s += pp([...xs.map((x) => [x - 3, top(x) - 21]), ...[...xs].reverse().map((x) => [x - 3, top(x) - 15])]);
  for (const x of [726, 836]) s += box(x - 2, top(x) - 66, 4, 46) + pp([[x - 6, top(x) - 84], [x + 6, top(x) - 84], [x + 4, top(x) - 66], [x - 4, top(x) - 66]]) + pp([[x - 8, top(x) - 84], [x, top(x) - 93], [x + 8, top(x) - 84]]);
  return s;
}
/** Cerejeira em flor à direita: tronco, ramos e flores de cinco pétalas. */
function cerejeira(sw) {
  let s = ''; const lim = (pts, w0, w1) => { const q = sample(pts, 8), n = q.length - 1, W = (i) => lerp(w0, w1, i / n) / 2, a = q.map((p, i) => [p[0] - Math.sin(p[2]) * W(i), p[1] + Math.cos(p[2]) * W(i)]), b = q.map((p, i) => [p[0] + Math.sin(p[2]) * W(i), p[1] - Math.cos(p[2]) * W(i)]).reverse(); return shape(spline(a) + 'L' + spline(b).slice(1) + 'Z'); };
  const G = [[[960, 420], [900, 372], [850, 330], [800, 318]], [[966, 300], [900, 250], [840, 236], [790, 196]], [[970, 190], [910, 150], [860, 96], [800, 84]], [[930, 262], [900, 200], [880, 160]], [[900, 370], [868, 384], [832, 400]]];
  s += lim([[986, 1000], [962, 860], [978, 700], [956, 540], [972, 400], [964, 260], [990, 120]], 54, 26);
  s += L([[980, 840], [986, 740], [968, 640]]) + L([[958, 600], [962, 520], [972, 460]]);
  for (const g of G) s += lim(g, 15, 5);
  const fl = (x, y, k, q) => put(Array.from({ length: 5 }, (_, i) => `<g transform="rotate(${i * 72})">${S([[0, 0, 1], [6, -9], [15, -9], [19, -3], [17, 0, 1], [19, 3], [15, 9], [6, 9]])}</g>`).join('') + circle(0, 0, 5), x, y, k * 1.22, sw, q);
  const lf = (x, y, q, k = 1) => put(shape('M0 0C8 -10 20 -10 32 0C20 9 8 9 0 0Z') + seg(3, 0, 22, 0, 1.6), x, y, k, sw, q);
  for (const [x, y, q] of [[806, 312, 170], [842, 322, 60], [886, 366, 100], [796, 200, 200], [846, 240, 80], [896, 246, -60], [804, 82, 190], [860, 100, 60], [912, 150, 80], [882, 164, -120], [840, 398, 160], [932, 402, -70], [930, 170, -50], [824, 214, -70]]) s += lf(x, y, q);
  for (const [x, y, k, q] of [[790, 318, 1.1, 10], [826, 300, 1, 40], [864, 336, 1.15, 0], [908, 392, 1, 30], [832, 408, .9, 20], [778, 184, 1.05, 25], [812, 222, .95, 0], [870, 226, 1.15, 50], [916, 276, 1.1, 10], [790, 78, 1.05, 0], [836, 74, 1.1, 36], [880, 118, 1.1, 10], [924, 132, 1, 50], [900, 190, 1, 20], [944, 214, 1.1, 0], [944, 330, 1.05, 30], [950, 92, 1.1, 20], [858, 170, .85, 0], [936, 452, 1, 12]]) s += fl(x, y, k, q);
  for (const [x, y, q] of [[770, 268, 20], [778, 372, -30], [792, 440, 40], [770, 130, 60]]) s += put(shape('M0 0C4 -8 14 -8 17 0C14 7 4 7 0 0Z'), x, y, 1, sw, q);
  return s;
}
/** Banca de alfarrabista: caixa verde aberta sobre o parapeito, livros e gravuras. */
function banca(sw, r) {
  let s = ''; const x0 = 62, x1 = 340;
  s += box(x0 + 4, 744, x1 - x0 - 8, 150);
  const fila = (y, a, b, hMax, sd) => { const q = rng(sd); let x = a, t = ''; while (x < b - 9) { const w = Math.min(b - x, q.range(9, 16)), h = q.range(.68, 1) * hMax; if (b - x - w < 7) { t += box(x, y - h, b - x, h); break; } t += box(x, y - h, w, h); if (q() < .6) t += seg(x, y - h * .78, x + w, y - h * .78, 1.7) + seg(x, y - h * .24, x + w, y - h * .24, 1.7); else if (q() < .5 && w > 11) t += box(x + 3, y - h * .74, w - 6, h * .3, { sw: 1.7 }); x += w; } return t; };
  s += fila(808, x0 + 6, 150, 50, 4) + fila(808, 192, x1 - 6, 50, 9) + pp([[152, 808], [152, 758], [190, 758], [190, 808]]) + box(157, 763, 28, 32, { sw: 1.7 }) + shape('M171 767L175 780L179 793H175L173 785H169L167 793H163L167 780Z', { sw: 1.5 });
  s += box(x0, 808, x1 - x0, 7);
  s += fila(878, x0 + 6, 116, 54, 14) + fila(878, 158, 262, 54, 23) + fila(878, 304, x1 - 6, 50, 31);
  s += box(118, 826, 38, 52) + put(flowerR(), 137, 850, .36, 1.8) + box(264, 824, 38, 54) + S([[283, 860, 1], [271, 847], [272, 838], [279, 836], [283, 842, 1], [287, 836], [294, 838], [295, 847]], { sw: 1.7 });
  // tampa aberta, com escoras
  s += seg(x0 + 6, 744, x0 + 6, 878, 3.4) + seg(x1 - 6, 744, x1 - 6, 878, 3.4);
  s += pp([[x0 - 14, 742], [x1 + 14, 742], [x1 - 4, 700], [x0 + 4, 700]]) + box(x0 - 16, 740, x1 - x0 + 32, 8); for (let i = 1; i < 6; i++) s += ln([[lerp(x0 + 4, x1 - 4, i / 6), 700], [lerp(x0 - 14, x1 + 14, i / 6), 740]]);
  s += box(x0 - 6, 878, x1 - x0 + 12, 8) + box(x0 - 2, 886, x1 - x0 + 4, 26);
  // gravuras penduradas
  const pr = (x, q, d) => `<g transform="rotate(${q} ${x} 890)">${box(x - 21, 890, 42, 56) + box(x - 16, 895, 32, 40, { sw: 1.7 })}${d}${box(x - 3, 885, 6, 10)}</g>`;
  s += pr(92, 2, shape('M92 898L95 912L101 934H96L94 925H90L88 934H83L89 912Z', { sw: 1.6 }));
  s += pr(146, -2, circle(146, 916, 10, { sw: 1.7 }) + circle(146, 916, 4, { sw: 1.5 }));
  s += pr(200, 1, S([[188, 934, 1], [189, 916], [192, 906, 1], [197, 910], [204, 910], [209, 906, 1], [210, 916], [212, 934, 1]], { sw: 1.7 }) + circle(196.5, 917, 1.2, BLK) + circle(204.5, 917, 1.2, BLK));
  s += pr(254, -1, shape('M242 924H266L261 932H247Z', { sw: 1.6 }) + shape('M253 922V899L240 920Z', { sw: 1.6 }) + shape('M256 922V903L266 920Z', { sw: 1.6 }));
  s += pr(308, 2, shape('M298 935V914L308 902L318 914V935Z', { sw: 1.6 }) + shape('M304 935V922H312V935Z', { sw: 1.6 }));
  return s;
}
/** Alfarrabista de boina, sentado a ler. (x, y) = chão. */
function leitor(x, y, k, sw) {
  let s = '';
  s += line('M10 -56L44 2M44 -56L10 2', 4.5);
  s += S([[34, -78], [2, -84], [-40, -80], [-54, -68], [-54, -30], [-54, -8, 1], [-34, -8, 1], [-32, -40], [-24, -54], [10, -50], [40, -50]]) + S([[-33, -9, 1], [-55, -9, 1], [-70, -2], [-72, 4, 1], [-32, 4, 1]]);
  s += S([[26, -72], [-6, -78], [-30, -72], [-38, -60], [-32, -30], [-28, -8, 1], [-8, -8, 1], [-10, -40], [-4, -48], [20, -46], [46, -48]]) + S([[-7, -9, 1], [-29, -9, 1], [-44, -2], [-46, 4, 1], [-6, 4, 1]]);
  s += S([[-10, -70], [-20, -104], [-14, -134], [6, -146], [28, -140], [44, -110], [50, -72], [48, -42, 1], [22, -46], [-4, -58, 1]]) + L([[-8, -80], [14, -74], [48, -76]]);
  // livro aberto e braço
  s += pp([[-66, -122], [-42, -112], [-38, -86], [-62, -96]]) + pp([[-42, -112], [-24, -124], [-20, -98], [-38, -86]]) + line('M-60 -112L-46 -106M-58 -104L-44 -98', 1.6);
  s += S([[10, -132], [28, -126], [34, -104], [22, -86], [-8, -80], [-32, -88], [-40, -92], [-38, -100], [-26, -101], [-2, -98], [6, -110]]) + L([[-26, -101], [-24, -94], [-26, -87]]);
  // cabeça
  s += S([[-12, -146], [-20, -152], [-18, -160], [-28, -163], [-21, -173], [-22, -186], [-4, -196], [16, -188], [22, -168], [16, -150], [2, -142]]);
  s += S([[9, -178], [17, -180], [17, -166], [10, -164]]) + circle(-12, -175, 1.6, BLK) + L([[-19, -181], [-13, -184], [-7, -181]]) + S([[-27, -160, 1], [-18, -167], [0, -162, 1], [-8, -154], [-18, -153]]);
  s += S([[-28, -183, 1], [-32, -194], [-12, -210], [18, -206], [34, -190], [22, -178, 1], [0, -186]]) + seg(0, -209, 2, -216, 3);
  s += S([[-16, -146], [2, -140], [20, -150], [27, -140], [8, -127], [-14, -134]]) + S([[14, -138, 1], [28, -140, 1], [36, -112, 1], [22, -108, 1]]);
  return put(s, x, y, k, sw);
}
/** Balde de florista: 0 tulipas, 1 margaridas, 2 rosas. */
function balde(x, y, k, sw, kind) {
  let s = '';
  const lf = (a, b, q, l = 34) => `<g transform="translate(${a} ${b}) rotate(${q})">${shape(`M0 0C${l * .3} -9 ${l * .7} -8 ${l} 0C${l * .7} 8 ${l * .3} 9 0 0Z`)}</g>`;
  for (const [a, q] of [[-14, -150], [14, -30], [-8, -118], [8, -62], [0, -90]]) s += lf(a, -40, q);
  const P = [[-22, -66], [22, -68], [0, -86], [-12, -58], [12, -56]];
  for (const [a, b] of P) s += line(`M${a} ${b}Q${a * .6} -50 ${a * .4} -36`);
  if (kind === 0) for (const [a, b] of P) s += S([[a - 11, b - 13, 1], [a - 5, b - 8], [a, b - 18, 1], [a + 5, b - 8], [a + 11, b - 13, 1], [a + 12, b + 1], [a, b + 10], [a - 12, b + 1]]) + '' ;
  if (kind === 1) for (const [a, b] of P.map(([u, v]) => [u * 1.12, v - 4])) { for (let i = 0; i < 6; i++) s += `<g transform="translate(${a} ${b}) rotate(${i * 60 + a})">${shape('M0 0C5 -9 14 -9 17 0C14 9 5 9 0 0Z')}</g>`; s += circle(a, b, 5.4); }
  if (kind === 2) for (const [a, b] of P) s += circle(a, b, 12.5) + S([[a - 12, b + 1, 1], [a - 2, b + 7], [a + 12, b - 2, 1], [a + 8, b + 9], [a - 6, b + 11]]) + S([[a - 6, b - 2], [a, b - 8], [a + 6, b - 3], [a + 2, b + 3], [a - 4, b + 3]]);
  s += pp([[-22, -40], [22, -40], [16, 0], [-16, 0]]) + pp([[-25, -44], [25, -44], [24, -36], [-24, -36]]) + ln([[-19, -20], [19, -20]]);
  return put(s, x, y, k, sw);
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
        let xa = N, xb = 0; for (const q of px) { const X = q % N; if (X < xa) xa = X; if (X > xb) xb = X; }
        const wd = xb - xa + 1, ht = Math.floor(Math.max(...px) / N) - Math.floor(Math.min(...px) / N) + 1;
        if (Math.min(wd, ht) >= 9 && px.length > wd * ht * .62) continue; // cabeças e pequenos medalhões: compactos, ficam em branco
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

const all = { gize, taj, coliseu, notredame };
const want = process.argv.slice(2), ids = Object.keys(all).filter((k) => !want.length || want.includes(k));
for (const k of ids) all[k]();
await acabamento(ids.map((k) => `monumentos-${k}`));
