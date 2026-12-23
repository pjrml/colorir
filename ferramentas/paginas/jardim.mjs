// Tema JARDINS E FANTASIA. Uso: node ferramentas/paginas/jardim.mjs [id ...]
import { TAU, f, lerp, rng, spline, poly, sample, shape, line, circle, ellipse, place, ink, inside, leaf, flower, page, save } from '../kit.mjs';

// ---------- Ajudas próprias ----------
/** Catmull-Rom em n dimensões: pontos densos com largura interpolada. */
function cr(pts, per = 10) {
  const n = pts.length, at = (i) => pts[Math.max(0, Math.min(n - 1, i))], out = [];
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < per + (i === n - 2 ? 1 : 0); j++) {
    const t = j / per, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push(b.map((_, m) => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t)));
  }
  return out;
}
/** Membro de largura variável. pts = [[x, y, largura], ...]. Devolve contorno d, amostras s e lados a, b. */
function limb(pts, per = 6) {
  const s = cr(pts, per), a = [], b = [];
  s.forEach((p, i) => {
    const q = s[Math.max(0, i - 1)], r = s[Math.min(s.length - 1, i + 1)], t = Math.atan2(r[1] - q[1], r[0] - q[0]);
    p[3] = t; const h = Math.max(.4, p[2] / 2);
    a.push([p[0] + Math.sin(t) * h, p[1] - Math.cos(t) * h]); b.push([p[0] - Math.sin(t) * h, p[1] + Math.cos(t) * h]);
  });
  const d = spline(a) + 'L' + spline([...b].reverse()).slice(1) + 'Z';
  return { d, s, a, b };
}
/** Membro sem traço nas pontas, para encaixar noutra forma. */
const open_ = (l, sw) => `<path d="${l.d}" fill="#fff" stroke="none"/>` + line(spline(l.a) + spline(l.b), sw);
/** Linha que corre dentro de um membro, à fração v (-1 a 1) da meia largura, de u0 a u1. */
function vein(l, v, u0, u1, sw, k = 5) {
  const p = [], n = l.s.length - 1;
  for (let i = 0; i <= k; i++) { const u = lerp(u0, u1, i / k) * n, j = Math.min(n - 1, Math.floor(u)), t = u - j, h = (v + 1) / 2; const q = (m) => lerp(lerp(l.a[j][m], l.b[j][m], h), lerp(l.a[j + 1][m], l.b[j + 1][m], h), t); p.push([q(0), q(1)]); }
  return line(spline(p), sw);
}
/** Funde várias silhuetas numa só, sem linhas nas junções. */
const union = (ds, sw) => ds.map((d) => `<path d="${d}" stroke-width="${f(sw * 2)}" fill="#fff"/>`).join('') + ds.map((d) => `<path d="${d}" fill="#fff" stroke="none"/>`).join('');
const deg = (a) => a * 180 / Math.PI;
const mirror = (body, cx) => `<g transform="translate(${2 * cx} 0) scale(-1 1)">${body}</g>`;
/** Folha com base em 0,0, meio rechonchuda, com ponta; nervura central opcional. */
const blade = (L, W, bend = 0, vein = true, sw) => shape(`M0 0C${f(L * .2)} ${f(-W * .8)} ${f(L * .65)} ${f(-W * .7 + bend)} ${f(L)} ${f(bend)}C${f(L * .7)} ${f(W * .55 + bend)} ${f(L * .25)} ${f(W * .7)} 0 0Z`, { sw }) + (vein ? line(`M${f(L * .06)} 0Q${f(L * .5)} ${f(bend * .3)} ${f(L * .82)} ${f(bend * .8)}`, sw) : '');

/** Feto: folíolos aos pares ao longo de uma haste curva. */
function fern(pts, n, L, W, o = {}) {
  const s = sample(pts, 20), N = s.length - 1, m = o.min ?? .35; let out = '';
  // passo proporcional ao tamanho, para os folíolos encostarem sem se atropelarem
  const q = Array.from({ length: n }, (_, i) => lerp(1, m, n > 1 ? i / (n - 1) : 0)), tot = q.reduce((x, y) => x + y, 0); let acc = 0;
  const us = q.map((v) => { const u = lerp(o.from ?? .16, 1, acc / tot); acc += v; return u; });
  for (let i = n - 1; i >= 0; i--) {
    const [x, y, t] = s[Math.round(us[i] * N)], l = L * q[i], w = W * q[i];
    for (const k of [-1, 1]) out += place(blade(l, w, k * l * .14, false), x, y, deg(t) + k * lerp(66, 48, i / n));
  }
  const [x, y, t] = s[N - 1]; out += place(blade(L * m * .9, W * m * .9, 0, false), x, y, deg(t));
  return out + line(spline(pts), o.stem ?? 6);
}

const pages = {};

// ==================== 1. COGUMELOS (Fácil) ====================
pages['jardim-cogumelos'] = () => {
  let s = '';
  // Colinas, fetos e rebentos enrolados
  s += shape('M-20 772C60 700 190 690 330 772C470 700 640 690 760 752C850 706 950 700 1020 738L1020 1020L-20 1020Z');
  s += fern([[300, 420], [236, 270], [160, 170], [96, 112], [56, 88]], 2, 136, 90, { from: .52, stem: 9, min: .72 });
  s += fern([[330, 850], [236, 690], [150, 590], [90, 548], [56, 538]], 2, 146, 96, { from: .42, stem: 9, min: .72 });
  s += fern([[770, 700], [848, 500], [886, 380], [918, 290], [966, 186]], 3, 138, 92, { from: .42, stem: 9, min: .55 });
  // Cogumelo alto, atrás à direita
  s += shape(limb([[622, 1000, 84], [650, 780, 60], [676, 600, 48], [690, 420, 44], [688, 330, 42]]).d);
  const cap2 = 'M560 372C556 300 596 226 634 164C654 130 668 88 700 82C732 80 744 124 764 158C800 222 834 292 830 366C816 392 786 372 764 386C740 400 716 382 692 392C664 402 642 384 618 392C592 398 574 392 560 372Z';
  s += inside(cap2, shape('M700 134C718 128 732 148 726 168C718 184 696 180 690 164C688 150 692 138 700 134Z') + shape('M742 222C762 212 784 236 780 262C772 284 744 280 734 260C728 242 732 228 742 222Z'));

  // Cogumelo principal
  const stem = limb([[356, 968, 150], [364, 915, 192], [378, 850, 176], [404, 730, 126], [420, 600, 112], [424, 470, 112], [424, 400, 124]]);
  const T = (p) => { const [x, y] = p, a = -5 * Math.PI / 180; return [400 + (x - 400) * Math.cos(a) - (y - 400) * Math.sin(a), 400 + (x - 400) * Math.sin(a) + (y - 400) * Math.cos(a)]; };
  const rim = [], gx = 408, gy = 396, rx = 296, ry = 82;
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; rim.push(T([gx + Math.cos(a) * rx, gy + Math.sin(a) * ry * (1 + .05 * Math.sin(a * 5))])); }
  let gills = '';
  for (const g of [10, 32, 58, 122, 148, 170, 215, 325]) {
    const a = g * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    const p0 = T([gx + 14 + c * 40, gy + 2 + n * 10]), p1 = T([gx + c * 180, gy - 16 + n * 48]), p2 = T([gx + c * 310, gy + n * 92]);
    gills += line(`M${f(p0[0])} ${f(p0[1])}Q${f(p1[0])} ${f(p1[1])} ${f(p2[0])} ${f(p2[1])}`);
  }
  s += inside(spline(rim, true), gills);
  s += open_(stem) + shape('M362 408C362 372 486 366 486 402');
  s += `<path d="M368 402C400 378 450 378 480 400L478 460L370 460Z" fill="#fff" stroke="none"/>`;
  // anel da base
  s += line('M286 872C330 896 420 894 460 866M300 818C340 838 410 836 446 814');
  // saia pendente
  s += shape('M360 498C394 512 446 512 480 496C500 536 524 566 536 606C540 628 516 620 504 638C492 656 474 640 458 656C440 672 424 652 406 660C386 668 376 646 358 650C338 652 334 630 316 626C298 620 304 602 314 588C334 560 350 532 360 498Z');
  s += line('M392 514C386 556 376 596 362 626M424 516C424 560 426 596 430 630M456 512C464 550 476 584 490 612');
  const dome = 'M112 424C92 330 160 214 262 142C338 88 420 58 506 84C612 116 690 212 712 318C718 350 716 372 704 384C690 392 676 372 654 364C628 354 612 360 588 350C560 338 540 344 514 338C484 330 462 340 430 338C398 336 378 350 344 350C312 350 296 368 264 370C236 374 222 392 194 398C168 404 150 432 130 436C120 438 114 432 112 424Z';
  s += inside(dome, [
    'M322 200C340 158 412 146 436 182C452 216 422 252 378 252C336 252 308 232 322 200Z',
    'M506 150C530 130 578 160 584 192C586 222 548 230 522 210C500 194 490 166 506 150Z',
    'M182 270C198 232 248 226 256 258C260 290 226 320 198 314C176 308 172 292 182 270Z',
    'M468 268C490 244 544 250 554 278C560 306 522 318 490 310C464 304 452 288 468 268Z',
    'M622 262C642 246 678 288 682 320C682 344 652 336 634 312C618 292 608 276 622 262Z',
    'M302 300C322 284 356 290 356 310C354 328 318 336 302 326C290 318 292 308 302 300Z',
    'M372 60C392 104 474 112 500 60Z',
  ].map((d) => shape(d)).join(''));

  // Cogumelo baixo à direita, com caracol em cima
  s += shape(limb([[770, 960, 110], [776, 915, 142], [770, 850, 112], [764, 770, 92], [764, 710, 96]]).d);
  s += inside('M548 742C590 706 690 716 766 716C850 716 936 704 980 742C940 788 854 802 766 802C676 802 588 786 548 742Z', '' );
  s += shape('M540 744C534 654 650 596 766 596C886 596 990 658 986 744C974 760 950 742 926 746C896 752 880 736 850 742C818 748 796 732 762 738C730 744 706 732 676 742C648 750 630 738 602 746C580 752 552 764 540 744Z');
  s += shape('M616 676C636 652 678 658 680 680C678 702 630 712 614 700C606 692 608 684 616 676Z') + shape('M884 660C908 652 938 678 936 696C926 710 892 702 880 688C872 676 874 664 884 660Z') + shape('M742 672C762 654 806 658 808 680C806 702 760 708 742 694C734 688 736 680 742 672Z');
  s += snail(782, 608, 1.12);

  // Botão à esquerda, à frente
  s += shape(limb([[176, 1000, 84], [178, 930, 112], [184, 870, 88], [188, 800, 72]]).d);
  s += shape('M68 826C56 736 108 664 188 662C266 662 322 734 308 824C294 846 266 834 244 842C222 850 204 838 182 844C158 850 142 836 118 842C98 846 76 846 68 826Z') + line('M78 786C132 812 240 812 300 782');
  s += shape('M142 706C158 690 186 698 184 720C180 740 150 746 140 732C134 724 136 714 142 706Z');

  // Chão e folhas da frente
  s += shape('M-20 1020L-20 934C50 906 130 918 220 926C320 936 420 916 520 928C640 940 740 918 850 926C920 930 980 918 1020 908L1020 1020Z');
  s += place(blade(176, 74, -14), 556, 976, -158) + place(blade(176, 74, 14), 560, 976, -24) + place(blade(150, 74, 0), 556, 984, -92);
  s += shape('M826 976C822 954 842 940 866 942C886 936 904 950 906 972C902 984 836 986 826 976Z') + shape('M880 984C872 944 902 922 934 926C968 924 984 950 976 984C954 994 900 994 880 984Z');
  return page(s, 5.4);
};
/** Caracol virado à esquerda, assente em y = 0. */
function snail(x, y, k = 1) {
  const body = 'M118 6C70 12 -40 12 -96 8C-122 6 -136 -16 -134 -46C-134 -74 -120 -94 -98 -94C-76 -94 -66 -76 -64 -56C-62 -42 -50 -34 -34 -36L50 -40C86 -30 116 -14 154 2C146 12 130 8 118 6Z';
  const tent = [limb([[-114, -82, 14], [-128, -110, 10], [-148, -134, 9]]).d, limb([[-96, -86, 14], [-94, -118, 10], [-104, -148, 9]]).d];
  let g = union([...tent, body], 5) + circle(-150, -138, 9, { fill: '#000' }) + circle(-105, -153, 9, { fill: '#000' });
  g += line('M-124 -36C-120 -28 -112 -26 -104 -30');
  const c = [14, -84], R = 88, kk = .165, P = (th) => { const a = 2.5 + th, r = R * Math.exp(-kk * th); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * .97]; };
  const outer = [], sp = [];
  for (let i = 0; i <= 28; i++) outer.push(P(i / 28 * TAU));
  for (let i = 0; i <= 56; i++) sp.push(P(i / 56 * TAU * 2.25));
  const e = P(TAU), b = P(0);
  g += shape(spline(outer) + `C${f(e[0] - 6)} ${f(e[1] + 16)} ${f(b[0] + 14)} ${f(b[1] + 8)} ${f(b[0])} ${f(b[1])}Z`) + line(spline(sp));
  for (const th of [1.2, 2.5, 3.9]) { const p = P(th), q = P(th + TAU), m = P(th + .22), r = lerp(0, 1, .5); g += line(`M${f(p[0])} ${f(p[1])}Q${f(lerp(m[0], P(th + .22 + TAU)[0], r))} ${f(lerp(m[1], P(th + .22 + TAU)[1], r))} ${f(q[0])} ${f(q[1])}`); }
  return place(g, x, y, 0, k);
}

// ==================== 2. BONSAI (Médio) ====================
/** Contorno de tufo: arco recortado em n lóbulos por cima, base suave por baixo. Centro da base em x, y. */
function puffD(x, y, w, h, n, r, lean = 0) {
  const p = []; for (let i = 0; i <= n; i++) { const a = Math.PI * (1 - i / n), j = i && i < n ? r.range(-.05, .05) : 0; p.push([x + Math.cos(a + j) * w / 2 + lean * Math.sin(a), y - Math.sin(a + j) ** .85 * h]); }
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i <= n; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], mx = (ax + bx) / 2, my = (ay + by) / 2, L = Math.hypot(bx - ax, by - ay), nx = (by - ay) / L, ny = -(bx - ax) / L, k = L * .62;
    d += `C${f(ax + nx * k + (mx - ax) * .1)} ${f(ay + ny * k + (my - ay) * .1)} ${f(bx + nx * k - (bx - mx) * .1)} ${f(by + ny * k - (by - my) * .1)} ${f(bx)} ${f(by)}`; }
  const m = Math.max(2, n - 2);
  for (let i = 1; i <= m; i++) { const ax = lerp(x + w / 2, x - w / 2, (i - 1) / m), bx = lerp(x + w / 2, x - w / 2, i / m), dip = h * .16; d += `Q${f((ax + bx) / 2)} ${f(y + dip * 2)} ${f(bx)} ${f(i === m ? p[0][1] : y + dip * .3)}`; }
  return d + 'Z';
}
/** Almofada de folhagem: tufos sobrepostos de trás (cima) para a frente (baixo). rows = tufos por fila. */
function pad(x, y, w, h, rows, r) {
  let s = '';
  rows.forEach((n, k) => {
    const v = rows.length > 1 ? k / (rows.length - 1) : 1, rw = w * lerp(.52, 1, v ** .8), py = y - h * (1 - v) * .5, uw = rw / (n * .72 + .28), uh = h * lerp(.56, .5, v);
    const idx = [...Array(n).keys()].sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const i of idx) {
      const c = n > 1 ? i / (n - 1) - .5 : 0, px = x + c * (rw - uw), dy = -Math.abs(c) * h * .1 + r.range(-4, 4);
      s += shape(puffD(px, py + dy, uw * r.range(1.04, 1.16), uh * r.range(.92, 1.14), n > 3 ? 5 : 6, r, c * 14));
      const q = uw * .15, front = k === rows.length - 1 && i === idx[idx.length - 1], g = (gx, gy) => `M${f(gx)} ${f(gy)}q${f(q * .6)} ${f(-uh * .26)} ${f(q * 1.2)} 0`;
      s += line(front ? g(px - q * 1.6, py + dy - uh * .34) + g(px + q * .5, py + dy - uh * .56) : g(px - q * .6 + c * uw * .5, py + dy - uh * .68), 3);
    }
  });
  return s;
}
/** Nuvem oriental: faixa horizontal com volutas. */
function swirlCloud(x, y, k = 1, flip = 1, sw) {
  const d = 'M-150 24C-180 24 -184 -12 -154 -14C-146 -40 -104 -46 -88 -24C-76 -62 -14 -66 0 -28C18 -50 62 -44 66 -14C92 -28 126 -14 122 8C146 0 158 22 138 26C60 32 -80 32 -150 24Z';
  return place(shape(d) + line('M-126 4C-124 -14 -100 -14 -98 0C-98 10 -112 10 -112 2M-52 -8C-50 -34 -16 -34 -14 -12C-14 2 -34 2 -34 -10M34 4C36 -14 60 -12 60 4'), x, y, 0, k * flip, k).replace('<g ', `<g${sw ? ` stroke-width="${f(sw / k)}"` : ''} `);
}
pages['jardim-bonsai'] = () => {
  const r = rng(11); let s = '';
  // Lua, montanhas e nuvens
  s += circle(560, 360, 312) + circle(560, 360, 282);
  s += shape('M-20 720C40 650 80 610 128 560C150 540 168 560 190 584C230 630 262 640 300 690L420 840L-20 840Z') + line('M84 602C104 622 118 604 130 626C146 612 160 634 180 600L190 584');
  s += shape('M680 800C740 700 790 660 838 590C858 566 876 580 894 606C930 660 970 690 1020 730L1020 800Z') + line('M800 642C818 660 832 640 846 664C862 646 884 668 912 632');
  s += shape('M-20 770C120 716 250 730 380 764C560 730 760 724 1020 776L1020 960L-20 960Z');
  s += swirlCloud(170, 150, .92) + swirlCloud(868, 118, .8, -1);
  // Mesa
  s += shape('M-20 902L1020 902L1020 1020L-20 1020Z') + line('M-20 966L1020 966');

  // Tronco: três cordões que vão das raízes aos ramos
  const back = limb([[478, 540, 44], [420, 470, 36], [356, 420, 28], [296, 392, 22]]);
  s += shape(back.d);
  s += pad(256, 392, 260, 140, [2, 3], r);
  const A = limb([[720, 792, 14], [672, 768, 44], [622, 716, 70], [606, 640, 72], [556, 566, 66], [494, 500, 58], [506, 420, 50], [566, 366, 40], [640, 342, 30], [712, 328, 14]]);
  const B = limb([[330, 794, 14], [382, 770, 46], [456, 730, 80], [528, 684, 92], [562, 622, 80], [510, 566, 64], [420, 556, 50], [320, 578, 38], [214, 584, 16]]);
  const C = limb([[470, 806, 30], [500, 770, 72], [570, 712, 78], [586, 630, 66], [526, 556, 62], [470, 486, 58], [478, 404, 50], [520, 330, 40], [506, 250, 26], [490, 200, 12]]);
  const D = limb([[528, 520, 40], [600, 498, 38], [680, 500, 32], [748, 516, 24], [800, 512, 12]]);
  s += shape(D.d) + shape(A.d) + shape(C.d) + shape(B.d);
  // casca: linhas ao correr dos cordões
  s += vein(B, .3, .12, .5) + vein(B, -.3, .2, .62) + vein(B, .1, .56, .8) + vein(C, .05, .52, .82) + vein(A, .35, .12, .27) + vein(A, .1, .66, .82) + vein(D, 0, .3, .5);
  // Copas
  s += pad(716, 350, 250, 132, [2, 3], r);
  s += pad(508, 232, 350, 186, [2, 3, 4], r);
  s += pad(806, 516, 278, 142, [2, 3], r);
  s += pad(204, 590, 300, 150, [3, 4], r);

  // Terra com musgo e vaso
  s += shape('M262 812C280 786 320 792 340 782C360 770 384 790 404 784C430 768 460 786 486 780C520 766 548 786 580 780C610 768 640 788 664 782C690 772 722 792 746 790C766 792 776 804 778 814Z');
  const pot = 'M262 832C270 880 292 918 330 928L710 928C748 918 770 880 778 832Z';
  s += shape('M330 920C322 946 336 962 362 962C384 960 384 942 404 932L404 918Z') + shape('M710 920C718 946 704 962 678 962C656 960 656 942 636 932L636 918Z');
  s += inside(pot, `<g>${[...Array(4).keys()].map((k) => { let q = ''; for (let i = -1; i < 9; i++) q += [38, 21].map((R) => circle(256 + i * 76 + (k % 2) * 38, 880 + k * 27, R)).join(''); return q; }).join('')}</g>` + shape('M392 820L648 820C664 860 654 904 632 940L408 940C386 904 376 860 392 820Z'));
  s += place(blade(74, 30, 6), 540, 886, 4) + place(blade(74, 30, -6), 500, 886, 176) + place(flower([[5, 34, 32]], 9, { rot: -90 }), 520, 885);
  s += shape('M240 808C240 802 250 800 260 800L780 800C790 800 800 802 800 808L796 834C794 840 786 842 776 842L264 842C254 842 246 840 244 834Z');
  for (let i = 0; i < 11; i++) s += shape(`M${288 + i * 45} 821l11 -9l11 9l-11 9Z`, { sw: 3 });
  // Chávena e flores caídas
  s += shape('M838 872C840 920 856 940 884 940C912 940 928 920 930 872Z') + ellipse(884, 872, 46, 13) + ellipse(884, 875, 34, 7, 0, { sw: 3 }) + line('M842 900C866 910 902 910 927 900');
  s += line('M866 846C856 830 876 822 868 804M898 846C888 828 910 818 900 798', 4);
  s += place(flower([[5, 32, 30]], 8, { rot: 12 }), 96, 934, 0, 1, .7) + place(flower([[5, 25, 24]], 7, { rot: 50 }), 176, 948, 0, 1, .7);
  return page(s, 4);
};

// ==================== 3. ÁRVORE DA VIDA (Avançado) ====================
/** Folhas variadas, base em 0,0 a apontar para +x. */
const LEAVES = {
  simples: (L) => blade(L, L * .5, L * .06),
  coracao: (L) => shape(`M0 0C${f(-L * .22)} ${f(-L * .34)} ${f(L * .2)} ${f(-L * .62)} ${f(L * .5)} ${f(-L * .36)}C${f(L * .72)} ${f(-L * .18)} ${f(L * .84)} ${f(-L * .06)} ${f(L)} 0C${f(L * .84)} ${f(L * .06)} ${f(L * .72)} ${f(L * .18)} ${f(L * .5)} ${f(L * .36)}C${f(L * .2)} ${f(L * .62)} ${f(-L * .22)} ${f(L * .34)} 0 0Z`) + line(`M0 0L${f(L)} 0`),
  carvalho: (L) => {
    const top = [[0, 0], [.14, .07], [.22, .24], [.34, .22], [.4, .13], [.5, .3], [.64, .3], [.68, .16], [.8, .25], [.92, .2], [1.02, 0]].map(([u, v]) => [u * L, -v * L]);
    return shape(spline([...top, ...top.slice(1, -1).reverse().map(([x, y]) => [x, -y])], true, .9)) + line(`M0 0L${f(L * .84)} 0`);
  },
  ginkgo: (L) => shape(`M0 0C${f(L * .3)} ${f(-L * .06)} ${f(L * .42)} ${f(-L * .3)} ${f(L * .5)} ${f(-L * .56)}C${f(L * .74)} ${f(-L * .6)} ${f(L * .98)} ${f(-L * .34)} ${f(L * .96)} ${f(-L * .06)}L${f(L * .66)} 0L${f(L * .96)} ${f(L * .06)}C${f(L * .98)} ${f(L * .34)} ${f(L * .74)} ${f(L * .6)} ${f(L * .5)} ${f(L * .56)}C${f(L * .42)} ${f(L * .3)} ${f(L * .3)} ${f(L * .06)} 0 0Z`) + line(`M${f(L * .34)} ${f(-L * .08)}L${f(L * .7)} ${f(-L * .34)}M${f(L * .34)} ${f(L * .08)}L${f(L * .7)} ${f(L * .34)}`),
  hera: (L) => shape(`M0 0C${f(L * .02)} ${f(-L * .2)} ${f(-L * .06)} ${f(-L * .36)} ${f(L * .1)} ${f(-L * .5)}C${f(L * .28)} ${f(-L * .46)} ${f(L * .4)} ${f(-L * .36)} ${f(L * .48)} ${f(-L * .22)}C${f(L * .66)} ${f(-L * .22)} ${f(L * .88)} ${f(-L * .12)} ${f(L)} 0C${f(L * .88)} ${f(L * .12)} ${f(L * .66)} ${f(L * .22)} ${f(L * .48)} ${f(L * .22)}C${f(L * .4)} ${f(L * .36)} ${f(L * .28)} ${f(L * .46)} ${f(L * .1)} ${f(L * .5)}C${f(-L * .06)} ${f(L * .36)} ${f(L * .02)} ${f(L * .2)} 0 0Z`) + line(`M0 0L${f(L * .74)} 0M${f(L * .06)} 0L${f(L * .16)} ${f(-L * .3)}M${f(L * .06)} 0L${f(L * .16)} ${f(L * .3)}`),
  redonda: (L) => shape(`M0 0C${f(L * .06)} ${f(-L * .5)} ${f(L * .7)} ${f(-L * .54)} ${f(L * .96)} 0C${f(L * .7)} ${f(L * .54)} ${f(L * .06)} ${f(L * .5)} 0 0Z`) + line(`M0 0L${f(L * .96)} 0`),
};
/** Frutos pendurados: pé em 0,0, a pender para +y. */
const FRUIT = {
  maca: () => shape('M0 12C-10 4 -32 6 -32 32C-32 56 -14 66 0 60C14 66 32 56 32 32C32 6 10 4 0 12Z') + line('M0 14L0 -4M-20 24C-22 32 -20 40 -16 46') + place(blade(26, 14, -4, false), 0, 2, -22),
  pera: () => shape('M0 6C-12 6 -12 20 -16 30C-30 42 -30 72 0 72C30 72 30 42 16 30C12 20 12 6 0 6Z') + line('M0 6L2 -6M-18 50C-16 58 -12 62 -8 64') + place(blade(26, 14, 4, false), 1, 0, -160),
  roma: () => shape('M-11 58L-14 76L-5 68L0 78L5 68L14 76L11 58Z') + shape('M0 4C-22 4 -32 18 -32 34C-32 52 -18 62 0 62C18 62 32 52 32 34C32 18 22 4 0 4Z') + line('M0 4L0 -8') + shape('M-20 22C-8 14 12 12 21 22C26 38 16 54 0 56C-16 54 -26 38 -20 22Z', { sw: 2.4 }) + circle(-8, 28, 6.6, { sw: 2.2 }) + circle(8, 27, 6.6, { sw: 2.2 }) + circle(0, 42, 6.6, { sw: 2.2 }),
  cereja: () => line('M0 0Q-14 16 -16 34M0 0Q16 12 20 28') + circle(-17, 48, 16) + circle(20, 43, 16) + place(blade(28, 15, 4, false), 0, 0, -30) + line('M-25 44Q-24 38 -19 37M12 39Q13 33 18 32'),
};
/** Pássaro pousado, virado à esquerda, pés em 0,0. v muda poupa e padrão. */
function bird(v = 0) {
  let s = line('M-4 -4L-8 12M10 -4L10 12M-16 13L0 13M4 13L20 13');
  if (v === 1) s += shape('M-40 -86C-46 -100 -40 -112 -32 -120C-30 -110 -24 -108 -16 -116C-16 -106 -10 -102 -2 -104C-6 -96 -8 -88 -14 -80Z');
  if (v === 2) s += shape('M-38 -86C-30 -104 -14 -112 4 -108C-2 -102 -2 -98 2 -92C-6 -92 -10 -86 -12 -78Z');
  s += shape('M38 -30L104 8C112 14 108 24 98 24L88 22C88 32 78 34 70 30L24 -4Z') + line('M44 -18L98 18M36 -10L84 24');
  const body = 'M-78 -62L-58 -72C-54 -96 -18 -98 -6 -76C10 -62 36 -48 52 -26C48 -8 30 6 4 6C-28 6 -50 -14 -56 -40C-58 -48 -58 -52 -57 -56Z';
  s += inside(body, v === 0 ? line('M-60 -48C-46 -40 -30 -46 -22 -56C-14 -40 -18 -8 -2 10')
    : v === 1 ? line('M-62 -46C-46 -34 -24 -38 -10 -72') + [[-36, -24], [-20, -10], [-40, -38 + 4]].slice(0, 2).map(([x, y]) => circle(x, y, 7)).join('')
      : line('M-62 -50C-44 -40 -24 -46 -8 -74M-58 -34C-44 -26 -30 -28 -22 -34M-48 -14C-38 -10 -26 -12 -16 -18'));
  s += line('M-78 -62L-57 -62');
  const wing = 'M-22 -44C-10 -62 18 -56 36 -40C52 -28 66 -14 80 6C56 8 34 4 14 0C-8 -4 -28 -22 -22 -44Z';
  s += inside(wing, line('M-26 -30C-10 -18 10 -24 14 -58M-14 -12C6 -4 30 -14 30 -48M6 0C26 2 48 -8 48 -34'));
  return s + circle(-40, -72, 5, { fill: '#000' });
}
/** Pássaro a voar, virado à esquerda, centro em 0,0. */
function birdFly() {
  let s = shape('M6 -10C10 -50 34 -88 78 -100C74 -84 84 -78 92 -76C82 -64 82 -54 86 -46C70 -40 62 -30 60 -22C46 -20 40 -8 36 4Z') + line('M20 -10C30 -40 50 -64 74 -78M34 -4C46 -24 58 -38 78 -48');
  s += shape('M40 -2L98 4C92 14 100 20 104 24C92 26 86 30 84 38L34 14Z') + line('M44 6L90 22');
  s += shape('M-72 -4L-52 -14C-44 -32 -18 -32 -8 -18C12 -16 34 -10 48 4C34 24 -2 30 -26 18C-42 10 -50 2 -52 0Z') + line('M-72 -4L-52 -5M-50 4C-38 6 -28 -2 -24 -10');
  s += shape('M-16 -10C-34 -40 -36 -80 -10 -112C-6 -98 4 -96 14 -98C10 -84 16 -78 26 -76C20 -62 26 -54 34 -50C30 -36 32 -20 26 -4C12 4 -6 2 -16 -10Z') + line('M-8 -14C-18 -44 -14 -72 0 -92M6 -8C0 -36 4 -56 14 -72M18 -8C16 -26 18 -38 24 -48');
  return s + circle(-34, -18, 4.5, { fill: '#000' });
}
pages['jardim-arvore'] = () => {
  const r = rng(29), C = [500, 492], R = 440; let s = '';
  // Medalhão
  s += circle(...C, 484) + line('M500 8L500 -4M16 492L-4 492M984 492L1004 492');
  const N = 60; for (let i = 0; i < N; i++) { const a = i / N * TAU; s += circle(C[0] + Math.cos(a) * 462, C[1] + Math.sin(a) * 462, i % 5 ? 9 : 15, { sw: 2.4 }); }
  // Colinas e subsolo, cortados pelo medalhão
  const disc = `M${C[0] - R} ${C[1]}A${R} ${R} 0 0 1 ${C[0] + R} ${C[1]}A${R} ${R} 0 0 1 ${C[0] - R} ${C[1]}Z`;
  s += inside(disc, circle(500, 380, 250) + circle(500, 380, 226)
    + shape('M0 720C100 600 220 590 330 700L420 900L0 900Z') + shape('M600 760C740 600 880 590 1000 700L1000 900L640 900Z')
    + shape('M0 742C140 676 300 690 420 760C560 700 760 660 1000 750L1000 1000L0 1000Z')
    + shape('M0 812C160 780 300 800 500 790C700 780 860 800 1000 812L1000 1000L0 1000Z') + line('M40 862C160 846 260 876 380 858C520 838 640 872 780 852C860 842 920 856 980 850M160 918C280 900 380 930 500 912C620 896 740 924 860 904'));

  // Flores e cogumelos do prado
  const caule = (x, y, h, w) => { s += line(`M${x} ${y}Q${x + w} ${y - h * .5} ${x + w * .6} ${y - h}`, 5); return [x + w * .6, y - h]; };
  for (const [x, y, h, w, q] of [[180, 798, 52, -10, 0], [232, 822, 66, 8, 1], [768, 822, 66, -8, 1], [820, 798, 48, 10, 0]]) { const [u, v] = caule(x, y, h, w); s += q ? place(flower([[9, 34, 22]], 11, { rot: 8 }), u, v) : place(shape('M-20 6C-28 -16 -22 -30 -16 -36C-10 -28 -8 -24 0 -40C8 -24 10 -28 16 -36C22 -30 28 -16 20 6C12 14 -12 14 -20 6Z') + line('M-10 8C-14 -8 -8 -20 0 -40C8 -20 14 -8 10 8'), u, v); }
  const cog = (x, y, k) => place(shape('M-9 0C-7 -14 -7 -24 -8 -34L8 -34C7 -24 8 -14 11 0Z') + shape('M-30 -30C-28 -56 -10 -66 0 -66C12 -66 28 -54 30 -30C16 -22 -14 -22 -30 -30Z') + circle(-9, -46, 8) + circle(12, -42, 7), x, y, 0, k);
  s += cog(294, 814, 1) + cog(708, 812, .95);

  // Cordões: raiz, tronco, ramo. O tronco ondula para fugir à simetria.
  const T = [
    [[520, 996, 3], [506, 960, 14], [496, 916, 28], [520, 860, 44], [508, 780, 60], [520, 690, 64], [500, 600, 58], [510, 480, 46], [488, 350, 34], [512, 230, 24], [496, 130, 14], [522, 84, 6]],
    [[34, 902, 3], [44, 934, 10], [92, 926, 20], [170, 878, 30], [260, 872, 40], [350, 830, 58], [414, 750, 80], [448, 650, 78], [434, 550, 64], [366, 470, 46], [270, 440, 32], [180, 466, 22], [120, 520, 12], [140, 560, 5]],
    [[972, 916, 3], [958, 950, 11], [900, 930, 20], [820, 890, 30], [730, 880, 42], [648, 820, 60], [588, 740, 80], [556, 650, 74], [572, 550, 62], [640, 480, 46], [736, 452, 32], [826, 478, 22], [882, 530, 12], [862, 572, 5]],
    [[196, 990, 3], [230, 974, 12], [290, 922, 26], [380, 900, 40], [452, 830, 60], [540, 740, 72], [546, 630, 66], [486, 500, 52], [400, 380, 38], [296, 304, 26], [196, 290, 16], [130, 318, 6]],
    [[800, 994, 3], [766, 976, 12], [712, 926, 26], [630, 896, 40], [556, 820, 58], [484, 720, 66], [470, 610, 62], [534, 480, 50], [612, 360, 38], [712, 298, 26], [806, 290, 16], [868, 322, 6]],
    [[372, 1000, 3], [388, 968, 14], [436, 920, 26], [452, 850, 40], [482, 770, 50], [470, 680, 48], [500, 560, 46], [474, 420, 38], [420, 290, 30], [362, 196, 22], [290, 150, 13], [236, 158, 5]],
    [[640, 1000, 3], [622, 968, 14], [580, 924, 26], [562, 850, 40], [530, 770, 50], [546, 680, 48], [510, 570, 46], [534, 420, 38], [584, 290, 30], [642, 196, 22], [716, 150, 13], [770, 160, 5]],
  ].map((p) => limb(p.map(([x, y, w]) => [x + (y > 420 && y < 940 ? 16 * Math.sin((y - 420) / 520 * TAU) : 0), y, w]), 6));
  const order = [5, 0, 6, 2, 4, 1, 3];
  for (const p of [[[206, 872, 26], [176, 920, 18], [130, 960, 10], [104, 992, 3]], [[790, 884, 26], [838, 930, 18], [870, 970, 10], [900, 990, 3]], [[340, 912, 24], [320, 954, 14], [312, 992, 3]], [[668, 908, 24], [690, 950, 14], [694, 992, 3]]]) s += shape(limb(p).d);

  // Animais e ninho: posições reservadas
  const birds = [[250, 424, 1, 0], [742, 434, -1, 1], [424, 296, -1, 2], [668, 330, 1, 0]];
  const occ = [[790, 630, 92], [196, 640, 80]];
  for (const [x, y] of birds) occ.push([x, y - 42, 62], [x + 0, y - 10, 50]);
  // Nós de crescimento: a metade superior dos cordões
  const nodes = []; T.forEach((l) => l.s.forEach((p, i) => { if (i > l.s.length * .56) nodes.push([p[0], p[1], p[2]]); }));
  const twigs = [], items = [];
  const clear = (x, y, q) => occ.every(([a, b, c]) => Math.hypot(a - x, b - y) > (c + q) * .88);
  const ramo = (x, y) => T.some((l) => l.s.some((p, i) => i > l.s.length * .4 && Math.hypot(p[0] - x, p[1] - y) < p[2] / 2 + 17));
  const kinds = Object.keys(LEAVES), fr = Object.keys(FRUIT); let nf = 0;
  const put = (x, y, q, type) => {
    if (Math.hypot(x - C[0], y - C[1]) > R + 14 || y > 600 - Math.abs(x - 500) * .05 || !clear(x, y, q) || ramo(x, y)) return false;
    let best = null, bd = 1e9; for (const n of nodes) { const d = Math.hypot(n[0] - x, n[1] - y); if (d < bd) { bd = d; best = n; } }
    if (bd > q * 3.1) return false;
    occ.push([x, y, q]); const a = Math.atan2(y - best[1], x - best[0]);
    items.push([type, x, y, a, best, q]);
    if (type === 'folha') { const bx = x - Math.cos(a) * q, by = y - Math.sin(a) * q; nodes.push([bx, by, 0], [x + Math.cos(a) * q * .2, y, 0]); }
    return true;
  };
  for (let i = 0; i < 1500 && nf < 15; i++) if (put(r.range(80, 920), r.range(110, 560), 34, 'fruto')) nf++;
  let nb = 0; for (let i = 0; i < 1500 && nb < 13; i++) if (put(r.range(80, 920), r.range(60, 560), 31, 'flor')) nb++;
  for (const q of [31, 28, 25, 21, 18]) for (let i = 0; i < 5000; i++) put(r.range(50, 950), r.range(40, 600), q, 'folha');
  for (const [type, x, y, a, n, q] of items) {
    if (type === 'fruto') twigs.push(line(`M${f(n[0])} ${f(n[1])}Q${f(x)} ${f(Math.min(n[1], y - 40))} ${f(x)} ${f(y - 34)}`, 4));
    else { const e = type === 'flor' ? 0 : -q, m = (n[0] + x) / 2 + (y - n[1]) * .14, k = (n[1] + y) / 2 - (x - n[0]) * .14; twigs.push(line(`M${f(n[0])} ${f(n[1])}Q${f(m)} ${f(k)} ${f(x + Math.cos(a) * e)} ${f(y + Math.sin(a) * e)}`, 4)); }
  }
  s += twigs.join('');
  for (const i of order) s += shape(T[i].d);
  for (const [i, v, a, b] of [[1, .3, .3, .5], [1, -.3, .26, .5], [1, .05, .4, .72], [1, 0, .14, .26], [2, -.35, .28, .42], [2, .2, .32, .56], [2, -.1, .5, .72], [2, 0, .16, .27], [3, .3, .22, .42], [3, -.28, .3, .52], [3, .05, .5, .78], [4, .1, .22, .34], [4, 0, .58, .78], [5, 0, .62, .76], [6, 0, .62, .76], [0, 0, .6, .74]]) s += vein(T[i], v, a, b);
  // oco do tronco
  s += `<g transform="translate(486 640) rotate(4) scale(1.28) translate(-500 -618)">` + shape('M500 668C474 668 462 640 470 610C476 586 490 572 504 572C522 574 534 592 536 618C538 646 526 668 500 668Z') + inside('M501 656C484 656 474 636 480 612C484 594 494 584 504 584C516 586 524 600 526 618C527 640 518 656 501 656Z', owl()) + '</g>';
  let j = 0;
  for (const [type, x, y, a, , q] of items) {
    if (type === 'fruto') s += place(FRUIT[fr[(j * 7 + (x > 500 ? 1 : 0)) % 4]](), x, y - 34, r.range(-6, 6), .96);
    else if (type === 'flor') s += place(r() < .5 ? flower([[5, 32, 34]], 7, { rot: r.range(0, 70), notch: .12 }) : flower([[8, 32, 20]], 9, { rot: r.range(0, 40) }), x, y);
    else { const k = kinds[(Math.floor((Math.atan2(y - 520, x - 500) + Math.PI) / Math.PI * 7) + (r() < .25 ? 1 : 0)) % kinds.length]; s += place(LEAVES[k](q * 2), x - Math.cos(a) * q, y - Math.sin(a) * q, deg(a)); }
    j++;
  }
  for (const [x, y, d, v] of birds) s += `<g transform="translate(${x} ${y - 14}) scale(${d} 1)">${bird(v)}</g>`;
  s += place(birdFly(), 790, 654, -6, 1) + `<g transform="translate(196 664) scale(-.86 .86)">${birdFly()}</g>`;
  // Cantos
  s += circle(84, 84, 34); for (let i = 0; i < 12; i++) s += place(shape(i % 2 ? 'M42 -7L66 0L42 7Z' : 'M42 -9C52 -12 60 6 76 0C68 14 54 12 42 9Z'), 84, 84, i * 30);
  s += shape('M940 30C896 34 880 78 902 108C924 134 960 132 978 108C944 114 922 84 940 30Z');
  s += star(966, 62, 13) + star(868, 40, 12) + star(950, 172, 10) + star(186, 44, 11) + star(44, 186, 11);
  return page(s, 3);
};
const star = (x, y, q) => { let p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? q * .48 : q * 1.25; p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } return shape(poly(p)); };
/** Coruja a espreitar do oco. */
function owl() {
  return shape('M478 662C476 632 480 612 486 602C494 608 512 608 520 602C526 612 528 632 526 662Z') + circle(493, 622, 9) + circle(511, 622, 9) + circle(494, 623, 4, { fill: '#000' }) + circle(510, 623, 4, { fill: '#000' }) + shape('M499 629L505 629L502 637Z', { fill: '#000', sw: 1 });
}

// ==================== 4. DRAGÃO (Mestre) ====================
/** Corpo escamado contínuo. Permite desenhar troços separados, para passar à frente e atrás de outras coisas. */
let serpN = 0;
function serpent(pts, o = {}) {
  const S = cr(pts, 24), n = S.length; let L = 0;
  S.forEach((p, i) => { const q = S[Math.max(0, i - 1)], r = S[Math.min(n - 1, i + 1)]; p.t = Math.atan2(r[1] - q[1], r[0] - q[0]); if (i) L += Math.hypot(p[0] - q[0], p[1] - q[1]); p.l = L; });
  const at = (l) => { l = Math.max(0, Math.min(L - .01, l)); let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m].l <= l ? a = m : b = m; } const t = (l - S[a].l) / (S[b].l - S[a].l || 1), A = S[a], B = S[b]; let dt = B.t - A.t; if (dt > Math.PI) dt -= TAU; if (dt < -Math.PI) dt += TAU; return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), A.t + dt * t]; };
  // v = -1 dorso, +1 ventre
  const P = (l, v) => { const [x, y, w, t] = at(l); return [x - Math.sin(t) * v * w / 2, y + Math.cos(t) * v * w / 2]; };
  const bel = o.belly ?? .38, cols = 3, F = (p) => `${f(p[0])} ${f(p[1])}`;
  const steps = []; for (let l = 0; l < L;) { const w = at(l)[2]; steps.push([l, w]); l += Math.max(9, w * .235); }
  const along = (keyU) => keyU * L;
  return { L, P, at, draw(u0, u1) {
    const l0 = along(u0), l1 = along(u1), A = [], B = []; const m = Math.ceil((l1 - l0) / 12);
    for (let i = 0; i <= m; i++) { const l = lerp(l0, l1, i / m); A.push(P(l, -1)); B.push(P(l, 1)); }
    const d = spline(A) + 'L' + spline([...B].reverse()).slice(1) + 'Z';
    let sp = '', sc = '';
    for (let l = 14, k = 0; l < L - 60; k++) { const w = at(l)[2], g = Math.max(27, w * .42); const e0 = P(l, -1), e1 = P(l + g, -1); if (!o.plain && w > 42 && Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) > g * .62 && l > l0 + 4 && l + g < l1) { const h = Math.max(15, w * .34), a = P(l, -.9), b = P(l + g * 1.1, -.9), c = P(l + g * 1.25, -1 - 2 * h / w), q = P(l + g * .4, -1 - 1.1 * h / w), z = P(l + g * .95, -1 - .5 * h / w); sp += shape(`M${F(a)}Q${F(q)} ${F(c)}Q${F(z)} ${F(b)}Z`); } l += g; }
    const id = `s${++serpN}`;
    for (let i = steps.length - 1; i >= 0; i--) { const [l, w] = steps[i]; const g = Math.max(9, w * .235);
      if (l < l0 - 60 || l > l1 + 20 || w < (o.min ?? 50)) continue;
      const cw = (bel + 1) / cols;
      for (let j = -1; j <= cols; j++) { const v = -1 + (j + (i % 2 ? .5 : 0)) * cw, a = P(l, v), b = P(l, v + cw), e = P(l + g * 1.75, v + cw / 2), c1 = P(l + g * 1.1, v - cw * .02), c2 = P(l + g * 1.1, v + cw * 1.02);
        sc += shape(`M${F(a)}Q${F(c1)} ${F(e)}Q${F(c2)} ${F(b)}Z`); } }
    // placas do ventre
    const Q = [], E = []; for (let i = 0; i <= m; i++) { const l = lerp(l0 - 5, l1 + 5, i / m); Q.push(P(l, bel)); E.unshift(P(l, 1.05)); }
    let be = `<path d="${spline(Q)}L${spline(E).slice(1)}Z" fill="#fff" stroke="none"/>` + line(spline(Q)), pl = '';
    for (let i = 0; i < steps.length; i++) { const [l, w] = steps[i]; if (i % 2) continue; if (l > l0 && l < l1 && w > 14) { const a = P(l, bel), b = P(l, 1), c = P(l + w * .12, (bel + 1) / 2); pl += `M${F(a)}Q${F(c)} ${F(b)}`; } }
    if (o.plain) pl = '';
    be = (o.plain ? '' : be) + line(pl);
    return sp + `<clipPath id="${id}"><path d="${d}" shape-rendering="crispEdges"/></clipPath><path d="${d}" fill="#fff" stroke="none" shape-rendering="crispEdges"/><g clip-path="url(#${id})">${sc}${be}</g>` + line(o.plain ? spline([...A, ...B.reverse()], true) : spline(A) + spline(B), 3.4);
  } };
}
/** Rosa em camadas, raio q. */
function rose(q, r) {
  let s = ''; const a0 = r() * TAU;
  for (const [n, R, w, off] of [[5, 1, .74, 0], [5, .74, .6, .6], [3, .5, .56, .2]]) for (let i = 0; i < n; i++) {
    const a = a0 + off + i / n * TAU, W = w * q * (n === 3 ? 1.1 : 1), D = R * q;
    s += place(shape(`M0 ${f(-W * .5)}C${f(D * .3)} ${f(-W * 1.02)} ${f(D * .86)} ${f(-W * .92)} ${f(D * .98)} ${f(-W * .3)}Q${f(D * 1.06)} ${f(W * .04)} ${f(D * .95)} ${f(W * .36)}C${f(D * .8)} ${f(W * .95)} ${f(D * .3)} ${f(W * 1)} 0 ${f(W * .5)}Z`), 0, 0, deg(a));
  }
  return s + circle(0, 0, q * .27) + line(`M${f(-q * .13)} ${f(q * .04)}C${f(-q * .12)} ${f(-q * .16)} ${f(q * .14)} ${f(-q * .14)} ${f(q * .11)} ${f(q * .05)}`);
}
function lantern(k = 1) {
  return place(line('M0 -58L0 -40') + shape('M-9 -40C-9 -54 9 -54 9 -40Z') + shape('M-26 -22C-20 -34 -10 -40 0 -42C10 -40 20 -34 26 -22Z') + shape('M-21 -22L21 -22L17 26L-17 26Z') + shape('M-23 26L23 26L18 36L-18 36Z') + line('M-7 -22L-6 26M7 -22L6 26') + shape('M0 18C-9 14 -6 4 0 -8C6 4 9 14 0 18Z') + shape('M-5 36L5 36L0 46Z'), 0, 0, 0, k);
}
/** Pata com garras a agarrar; palma em 0,0, dedos para +y. */
function claw(k = 1, n = 4) {
  let s = ''; for (let i = 0; i < n; i++) { const c = i - (n - 1) / 2, x = c * 15; s += shape(`M${f(x * 1.35 - 5)} 28C${f(x * 1.4 - 5)} 40 ${f(x * 1.4 - 2)} 46 ${f(x * 1.4 + 2)} 54C${f(x * 1.4 + 6)} 46 ${f(x * 1.35 + 8)} 38 ${f(x * 1.35 + 6)} 28Z`) + shape(`M${f(x - 9)} -4C${f(x * 1.2 - 14)} 12 ${f(x * 1.35 - 10)} 30 ${f(x * 1.35)} 33C${f(x * 1.35 + 11)} 31 ${f(x * 1.2 + 13)} 12 ${f(x + 9)} -4Z`) + line(`M${f(x * 1.28 - 7)} 18Q${f(x * 1.28)} 14 ${f(x * 1.28 + 7)} 18`); }
  s = shape('M-24 -14C-10 -22 12 -22 24 -14C34 -4 34 8 26 14L-26 14C-34 8 -34 -4 -24 -14Z') + s;
  return place(s, 0, 0, 0, k);
}
/** Asa: ombro, punho, pontas dos dedos, regresso ao corpo. */
function wing(root, elbow, wrist, tips, back, sag = .2, bands = [.45, .72]) {
  let s = ''; const all = [...tips, back], ends = [];
  const toward = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  const edge = (a, b, k, t) => { const A = toward(wrist, a, t), B = toward(wrist, b, t), m = toward(A, B, .5), c = toward(m, wrist, k); return [A, c, B]; };
  for (let i = all.length - 2; i >= 0; i--) {
    const a = all[i], b = all[i + 1], [, c] = edge(a, b, sag, 1); const o = i === all.length - 2 ? root : wrist;
    s += shape(`M${f(wrist[0])} ${f(wrist[1])}L${f(a[0])} ${f(a[1])}Q${f(c[0])} ${f(c[1])} ${f(b[0])} ${f(b[1])}${o === root ? `L${f(root[0])} ${f(root[1])}` : ''}Z`);
    for (const t of bands) { const [A, k, B] = edge(a, b, sag * 1.1, t); s += line(`M${f(A[0])} ${f(A[1])}Q${f(k[0])} ${f(k[1])} ${f(B[0])} ${f(B[1])}`); }
    const L = bands[bands.length - 1] ?? .6; for (const v of [.3, .5, .7]) { const p = toward(edge(a, b, 0, (1 + L) / 2 - .03)[0], edge(a, b, 0, (1 + L) / 2 - .03)[2], v), q = toward(p, wrist, sag * (v === .5 ? .56 : .46)); s += circle(q[0], q[1], v === .5 ? 7 : 5); }
  }
  for (const p of tips) { const m = toward(wrist, p, .5), d = Math.hypot(p[0] - wrist[0], p[1] - wrist[1]), nx = -(p[1] - wrist[1]) / d, ny = (p[0] - wrist[0]) / d; s += shape(limb([[...wrist, 22], [m[0], m[1], 17], [p[0], p[1], 7]]).d); }
  s += shape(limb([[...root, 50], [...elbow, 36], [...wrist, 22]]).d);
  const a = Math.atan2(wrist[1] - elbow[1], wrist[0] - elbow[0]);
  return s + place(shape('M-8 -10C6 -16 26 -10 40 4C24 2 8 8 -6 12Z'), wrist[0], wrist[1], deg(a) - 20) + circle(...wrist, 11);
}
/** Cabeça virada à esquerda; nuca em 0,0. */
function dragonHead() {
  let s = '';
  // corno de trás e franja
  s += shape('M-30 -44C-6 -74 36 -84 76 -78C100 -76 116 -88 124 -102C130 -76 112 -54 84 -50C46 -46 18 -36 2 -18Z') + line('M8 -68L22 -36M36 -78L46 -46M64 -80L74 -50M90 -80L100 -58');
  for (const [x, y, a, l] of [[6, 44, 62, 50], [16, 30, 38, 62], [20, 10, 14, 66], [18, -12, -8, 54]]) s += place(shape(`M-10 -11C${l * .3} -15 ${l * .7} -10 ${l} 4C${l * .6} 6 ${l * .3} 12 -10 11Z`) + line(`M0 0L${l * .62} 0`), x, y, a);
  s += '<path d="M-180 0L-40 8L-20 34L-90 44L-160 40Z" fill="#fff" stroke="none"/>';
  // língua e maxilar inferior
  s += shape('M-30 14C-70 26 -110 20 -140 18C-160 16 -176 26 -196 18C-190 26 -186 28 -180 30C-190 32 -196 40 -202 46C-184 46 -172 38 -156 36C-120 40 -70 46 -30 34Z');
  s += shape('M-20 14C-50 30 -86 38 -118 36C-136 34 -150 30 -160 22C-172 30 -174 46 -164 56C-150 66 -128 66 -108 66C-104 78 -96 86 -86 90C-86 80 -82 72 -74 68C-68 78 -60 84 -48 88C-50 76 -46 68 -38 64C-24 62 -8 56 8 48Z');
  for (const [x, y, h] of [[-152, 27, 17], [-132, 34, 13], [-112, 37, 13], [-92, 36, 12], [-72, 32, 10]]) s += shape(`M${x - 6} ${y}Q${x - 4} ${y - h * .6} ${x + 1} ${y - h}Q${x + 5} ${y - h * .4} ${x + 7} ${y}Z`);
  // crânio
  const sk = 'M22 -36C8 -54 -14 -62 -34 -64C-46 -74 -60 -76 -74 -72C-70 -66 -72 -60 -78 -56C-96 -46 -112 -42 -130 -42C-140 -52 -158 -56 -170 -46C-184 -40 -190 -26 -186 -14C-186 -4 -184 4 -176 8C-170 2 -164 -2 -154 -2C-142 0 -132 6 -120 6C-106 6 -96 0 -84 2C-70 6 -58 14 -40 16C-30 24 -10 34 8 50C30 40 34 -10 22 -36Z';
  for (const [x, y, h] of [[-170, 2, 26], [-146, -2, 15], [-126, 4, 15], [-104, 4, 13], [-84, 1, 13], [-64, 7, 11]]) s += shape(`M${x - 7} ${y}Q${x - 5} ${y + h * .6} ${x} ${y + h}Q${x + 5} ${y + h * .5} ${x + 7} ${y}Z`);
  s += inside(sk, line('M-196 -18C-168 -26 -140 -20 -112 -20C-88 -20 -66 -8 -44 0C-30 6 -18 4 -4 -8') + line('M-130 -42C-122 -36 -120 -28 -124 -20M-104 -46C-96 -38 -94 -28 -98 -20') + shape('M-22 10C-8 6 4 14 4 28C-6 34 -22 26 -22 10Z') + shape('M-14 -10C0 -14 14 -4 12 12C0 14 -14 6 -14 -10Z') + shape('M-14 -34C2 -38 18 -26 16 -10C2 -8 -14 -18 -14 -34Z'), { sw: 3.2 });
  s += shape('M-172 -34C-164 -42 -152 -38 -150 -30C-158 -26 -168 -26 -172 -34Z', { fill: '#000' });
  // olho sob a arcada
  s += shape('M-80 -34C-70 -52 -44 -50 -34 -32C-46 -20 -68 -20 -80 -34Z') + circle(-57, -35, 10) + ellipse(-57, -35, 3, 9, 0, { fill: '#000', sw: 1 });
  s += shape('M-96 -46C-80 -62 -50 -64 -24 -42C-20 -36 -18 -32 -18 -26C-40 -50 -66 -54 -96 -46Z', { sw: 3 });
  // corno da frente
  s += shape('M-44 -58C-28 -92 6 -112 46 -112C72 -112 90 -126 96 -144C108 -116 92 -86 60 -80C26 -76 0 -64 -14 -40C-22 -52 -34 -58 -44 -58Z', { sw: 3 }) + line('M-26 -84L-6 -54M-4 -100L12 -70M22 -110L34 -78M48 -112L58 -81M72 -118L82 -90');
  return s;
}
const butterfly = (k, rot) => place(shape('M0 -4C6 -34 34 -40 44 -28C48 -12 30 0 4 4Z') + shape('M2 4C24 2 36 12 32 24C24 36 8 26 0 10Z') + shape('M0 -4C-6 -34 -34 -40 -44 -28C-48 -12 -30 0 -4 4Z') + shape('M-2 4C-24 2 -36 12 -32 24C-24 36 -8 26 0 10Z') + circle(28, -21, 8) + circle(-28, -21, 8) + circle(18, 17, 7) + circle(-18, 17, 7) + shape('M0 -14C5 -10 5 14 0 22C-5 14 -5 -10 0 -14Z') + line('M0 -14C2 -26 8 -30 14 -32M0 -14C-2 -26 -8 -30 -14 -32'), 0, 0, rot, k);
function hedgehog() {
  let q = '';
  for (const [k, n] of [[1, 13], [.74, 10], [.48, 7]]) { const p = []; for (let i = 0; i <= n * 2; i++) { const a = Math.PI * (1.04 + 1.0 * i / (n * 2)), R = (i % 2 ? 62 : 45) * k; p.push([14 + Math.cos(a + (i % 2 ? .06 : 0)) * R * 1.1, 6 + Math.sin(a) * R]); } q += shape(poly(p)); }
  return q + shape('M-64 -4C-56 -10 -48 -26 -30 -30C-14 -32 -6 -20 -8 -8C-8 0 -4 6 6 8L54 8C50 14 -36 14 -44 10C-54 8 -62 4 -64 -4Z') + circle(-65, -4, 5, { fill: '#000' }) + circle(-42, -14, 3.6, { fill: '#000' }) + shape('M-26 -24C-26 -40 -6 -40 -8 -24C-10 -16 -22 -16 -26 -24Z') + shape('M-30 11C-30 20 -14 20 -12 11Z') + shape('M28 11C28 20 44 20 46 11Z');
}
function mouse() {
  return line('M36 0C60 6 64 -20 82 -14C92 -10 90 2 82 2', 4) + shape('M-46 -18C-40 -34 -24 -42 -10 -38C14 -42 42 -26 42 -4C42 8 30 8 20 8L-24 8C-30 4 -30 -2 -28 -6C-36 -8 -44 -12 -46 -18Z') + circle(-12, -40, 12) + circle(-26, -38, 10) + circle(-26, -38, 5) + circle(-33, -21, 3.2, { fill: '#000' }) + circle(-47, -18, 3.4, { fill: '#000' }) + line('M8 6C2 -10 16 -20 28 -12M-24 8C-28 0 -16 -4 -12 2');
}
function frog() {
  return shape('M-34 6C-52 8 -58 -4 -50 -14C-44 -26 -30 -26 -22 -14Z') + shape('M34 6C52 8 58 -4 50 -14C44 -26 30 -26 22 -14Z') + shape('M-26 8C-34 -10 -34 -30 -24 -40C-26 -54 -10 -56 -6 -46L6 -46C10 -56 26 -54 24 -40C34 -30 34 -10 26 8Z') + circle(-15, -46, 7) + circle(15, -46, 7) + circle(-15, -46, 2.6, { fill: '#000' }) + circle(15, -46, 2.6, { fill: '#000' }) + line('M-22 -30Q0 -16 22 -30') + shape('M-18 8C-20 -8 -8 -18 0 -18C8 -18 20 -8 18 8Z') + shape('M-34 10C-30 2 -16 4 -14 10Z') + shape('M34 10C30 2 16 4 14 10Z');
}
pages['jardim-dragao'] = () => {
  const r = rng(77); let s = '';
  const vine = (pts, n, q, sw = 5, kind = 'hera') => { let o = line(spline(pts), sw); const S = sample(pts, 12); for (let i = 0; i < n; i++) { const [x, y, t] = S[Math.round((i + .6) / n * (S.length - 1))], k = i % 2 ? 1 : -1; o += place(LEAVES[kind](q * r.range(.85, 1.15)), x, y, deg(t) + k * r.range(48, 74)); } return o; };
  // Céu
  s += [[900, 520], [40, 420], [690, 40], [975, 440]].map(([x, y]) => star(x, y, 10)).join('');
  s += swirlCloud(230, 420, .62, 1, 2.1) + swirlCloud(80, 470, .5, 1, 2.1) + swirlCloud(30, 250, .5, 1, 2.1) + swirlCloud(752, 118, .62, 1, 2.1);
  s += shape('M560 640L560 500C600 470 640 476 660 500C680 474 730 476 744 510C764 496 792 504 798 528C820 506 868 508 880 540C900 524 934 530 940 556C966 544 1000 550 1020 566L1020 700Z') + line('M776 560C778 540 804 540 806 558C806 570 790 572 788 562M900 590C902 572 926 572 928 588C928 600 912 600 912 592M694 522C696 506 718 506 720 522');
  // Colinas, ciprestes e arco em ruína ao longe
  s += shape('M-20 640C80 560 200 560 300 620C420 560 640 560 760 620C860 570 960 580 1020 620L1020 1020L-20 1020Z');
  const cip = (x, y, h) => shape(`M${x} ${y - h}C${x + h * .2} ${y - h * .6} ${x + h * .2} ${y - h * .1} ${x + 4} ${y}L${x - 4} ${y}C${x - h * .2} ${y - h * .1} ${x - h * .2} ${y - h * .6} ${x} ${y - h}Z`) + line(`M${x - 2} ${y - h * .7}C${x + 8} ${y - h * .5} ${x - 8} ${y - h * .3} ${x + 2} ${y - 8}`);
  s += cip(262, 640, 120) + cip(224, 640, 84) + cip(300, 660, 90) + cip(800, 640, 110) + cip(958, 650, 120);
  s += shape('M-20 720C100 660 200 690 300 700C480 660 760 680 1020 700L1020 1020L-20 1020Z');

  // Dragão: percurso da cabeça à cauda
  const D = serpent([[318, 212, 60], [380, 150, 62], [470, 128, 68], [568, 168, 82], [650, 256, 104], [672, 350, 112], [560, 400, 110], [420, 400, 108], [322, 430, 102], [322, 505, 100], [430, 545, 102], [560, 560, 100], [680, 610, 94], [700, 690, 86], [600, 735, 80], [440, 745, 76], [306, 756, 70], [298, 826, 66], [420, 868, 64], [580, 874, 60], [730, 866, 55], [860, 816, 48], [922, 726, 41], [902, 634, 34], [820, 596, 27], [768, 636, 21], [776, 694, 15], [822, 714, 9]]);
  const uAt = (x, y) => { let b = 0, m = 1e9; for (let i = 0; i <= 900; i++) { const p = D.at(D.L * i / 900), d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; b = i / 900; } } return b; };
  const u1 = uAt(660, 330), u2 = uAt(336, 424), u3 = uAt(702, 680), u4 = uAt(312, 768);
  // Asa de trás
  s += wing([610, 236], [650, 120], [600, 40], [[92, 26], [22, 166], [60, 330]], [430, 372], .2, [.42, .74]);
  s += wing([664, 262], [742, 176], [800, 58], [[976, 26], [978, 214], [958, 392], [862, 500]], [706, 372], .24, [.36, .7]);
  s += shape(limb([[620, 300, 66], [540, 226, 56], [470, 206, 44], [428, 226, 34]]).d, { sw: 3.2 });
  // Troços de trás
  s += D.draw(u1, u2) + D.draw(u3, u4);

  // Torre
  const tw = 'M398 262L398 236L430 232L432 256L462 254L460 226L492 222L496 250L526 252L530 268L548 266L554 288L578 286L582 312L604 310L626 1000L376 1000Z';
  let st = ''; for (let y = 262, k = 0; y < 960; k++) { const h = [30, 27, 33, 29][k % 4]; for (let x = 360 - r.range(0, 40); x < 640;) { const w = r.range(42, 74); st += shape(`M${f(x + 3)} ${f(y)}L${f(x + w - 3)} ${f(y + r.range(-1, 1))}Q${f(x + w)} ${f(y)} ${f(x + w)} ${f(y + 3)}L${f(x + w + r.range(-1, 1))} ${f(y + h - 3)}Q${f(x + w)} ${f(y + h)} ${f(x + w - 3)} ${f(y + h)}L${f(x + 3)} ${f(y + h)}Q${f(x)} ${f(y + h)} ${f(x)} ${f(y + h - 3)}L${f(x)} ${f(y + 3)}Q${f(x)} ${f(y)} ${f(x + 3)} ${f(y)}Z`); x += w; } y += h; }
  s += inside(tw, st, { sw: 3.4 });
  // Janelas
  const jan = (x, y, k, inner) => place(shape('M-40 52L-40 -6C-40 -40 -18 -58 0 -66C18 -58 40 -40 40 -6L40 52Z') + line('M-40 26L-27 26M-40 0L-27 0M40 26L27 26M40 0L27 0M-34 -28L-22 -22M34 -28L22 -22M0 -66L0 -46') + inside('M-27 52L-27 -4C-27 -28 -12 -42 0 -48C12 -42 27 -28 27 -4L27 52Z', inner) + shape('M-48 52L48 52L44 64L-44 64Z'), x, y, 0, k);
  s += jan(474, 352, .92, line('M-14 60L-14 -50M14 60L14 -50') + place(owlBig(), 0, 50, 0, .78));
  s += jan(490, 672, .9, place(lantern(.84), 0, 12));

  // Asa da frente, tronco dianteiro
  s += D.draw(0, u1);
  s += D.draw(u2 - .003, u3);
  // Pata traseira
  s += serpent([[640, 548, 20], [662, 562, 84], [700, 628, 104], [676, 690, 70], [612, 700, 42], [586, 700, 40]], { plain: true, belly: 1, min: 20 }).draw(0, 1) + place(claw(1.05), 580, 694, 42);
  s += D.draw(u4 - .003, 1);
  // ponta da cauda
  s += place(shape('M-12 0C-4 -18 20 -30 44 -26C36 -16 38 -8 50 0C38 8 36 16 44 26C20 30 0 18 -8 0Z') + line('M-2 0L38 0'), 822, 714, 4);
  // Pata dianteira
  s += serpent([[650, 262, 20], [660, 280, 72], [690, 350, 78], [656, 414, 56], [598, 414, 38], [574, 408, 36]], { plain: true, belly: 1, min: 20 }).draw(0, 1) + place(claw(1), 568, 402, 44);
  s += place(claw(.86), 422, 226, 6);
  // Cabeça
  s += place(dragonHead(), 322, 214, -13, 1.06);

  // Árvore retorcida à esquerda com lanterna
  const A1 = limb([[30, 1010, 120], [44, 900, 84], [30, 780, 66], [58, 660, 56], [40, 560, 44], [84, 490, 32], [150, 478, 20], [206, 500, 8]]), A2 = limb([[38, 640, 40], [10, 560, 34], [-20, 500, 30]]), A3 = limb([[46, 700, 34], [100, 640, 24], [160, 632, 14], [200, 650, 6]]);
  s += shape(A2.d) + shape(A3.d) + shape(A1.d) + vein(A1, .3, .08, .4) + vein(A1, -.35, .15, .55) + vein(A1, .1, .45, .7);
  s += shape('M42 812C24 806 20 780 34 768C52 762 66 780 62 798C58 812 50 814 42 812Z') + shape('M43 804C32 800 30 784 38 776C50 774 58 784 56 796C53 804 48 806 43 804Z');
  for (const [x, y, a, q] of [[96, 484, -110, 46], [128, 476, -60, 44], [160, 480, -100, 42], [190, 492, -30, 44], [206, 500, 40, 40], [66, 520, -150, 44], [112, 486, 100, 38], [120, 636, -80, 42], [160, 632, -40, 42], [198, 648, 10, 40], [140, 640, 80, 38], [30, 560, 170, 44], [16, 610, 160, 42]]) s += place(LEAVES.carvalho(q * 1.1), x, y, a);
  s += place(lantern(1.02), 176, 556) + place(lantern(.8), 176, 690);

  // Trepadeira na torre
  s += vine([[384, 730], [402, 690], [390, 640], [408, 600]], 5, 38);
  // Sebes e roseiral
  const fol = (x, y, a, q, k = 'simples') => place(LEAVES[k](q), x, y, a);
  s += shape('M-20 900C60 860 140 880 220 900C320 870 420 916 520 900C640 880 760 920 860 890C930 870 980 880 1020 890L1020 1020L-20 1020Z');
  const roses = [[250, 846, 40], [170, 800, 30], [946, 800, 36], [968, 880, 40], [900, 900, 34], [330, 924, 44], [136, 890, 44], [60, 950, 46], [236, 950, 50], [440, 950, 40], [548, 926, 46], [660, 944, 52], [870, 968, 42]];
  for (const [x, y, q] of roses) { const n = 5, a0 = r.range(0, 72); for (let i = 0; i < n; i++) { const a = a0 + i * 72 + r.range(-10, 10); s += fol(x + Math.cos(a / 57.3) * q * .7, y + Math.sin(a / 57.3) * q * .7, a, q * r.range(.95, 1.15)); } }
  for (const [x, y, q] of roses) s += place(rose(q, r), x, y);
  // Bichos escondidos
  s += place(hedgehog(), 768, 962, 0, .95) + place(mouse(), 400, 1000 - 14, 0, .8) + place(frog(), 146, 976, 0, .82) + `<g stroke-width="5.6">${snail(664, 846, .4)}</g>`;
  s += place(butterfly(.72, 24), 250, 480) + place(butterfly(.95, -24), 780, 772) + place(butterfly(.72, 12), 780, 470);
  return page(s, 2.4);
};
function owlBig() {
  return shape('M-24 6C-30 -24 -28 -50 -22 -62C-14 -54 14 -54 22 -62C28 -50 30 -24 24 6Z') + shape('M-24 -30C-14 -28 -8 -10 -12 6L-26 6Z') + shape('M24 -30C14 -28 8 -10 12 6L26 6Z') + circle(-10, -42, 10) + circle(10, -42, 10) + circle(-9, -42, 4.5, { fill: '#000' }) + circle(9, -42, 4.5, { fill: '#000' }) + shape('M-3 -35L3 -35L0 -26Z', { fill: '#000' });
}

// ---------- Gerar ----------
/** Enche de tinta as bolsas ínfimas que sobram nas junções (menos de 200 px a 2048), como faria uma caneta. */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), tab = await browser.newPage();
const tapar = async (svg) => svg.replace('</g></svg>', await tab.evaluate(async (svg) => {
  const N = 2048, img = new Image(); await new Promise((ok) => { img.onload = ok; img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(img, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, L = new Uint8Array(N * N), wall = (i) => (235 - d[i * 4]) * 255 / 175 > 100, st = [], k = 1000 / N; let out = '';
  for (let i = 0; i < N * N; i++) {
    if (L[i] || wall(i)) continue;
    const px = []; let a = 0; st.push(i); L[i] = 1;
    while (st.length) { const q = st.pop(), X = q % N; a++; if (a < 210) px.push(q); for (const [n, ok] of [[q - 1, X > 0], [q + 1, X < N - 1], [q - N, q >= N], [q + N, q < N * N - N]]) if (ok && !L[n] && !wall(n)) { L[n] = 1; st.push(n); } }
    if (a >= 120) continue;
    const rows = {}; for (const q of px) { const y = Math.floor(q / N), X = q % N; (rows[y] ??= [X, X])[0] = Math.min(rows[y][0], X); rows[y][1] = Math.max(rows[y][1], X); }
    for (const y in rows) out += `M${(rows[y][0] * k).toFixed(1)} ${((+y + .5) * k).toFixed(1)}h${((rows[y][1] - rows[y][0] + 1) * k).toFixed(1)}`;
  }
  return (out ? `<path d="${out}" stroke-width="1"/>` : '') + '</g></svg>';
}, svg));
const want = process.argv.slice(2);
for (const id of want.length ? want : Object.keys(pages)) save(id, await tapar(pages[id]()));
await browser.close();
