// Dia dos Mortos: quatro páginas originais (caveira, gato, Catrina, calavera).
// Uso: node ferramentas/paginas/mortos.mjs [id ...]
import { TAU, f, lerp, rng, spline, sample, poly, shape, line, circle, ellipse, place, ink, inside, leaf, page, save } from '../kit.mjs';

const only = process.argv.slice(2);
const want = (id) => !only.length || only.includes(id);
const P = (r, a, x = 0, y = 0) => [x + Math.cos(a) * r, y + Math.sin(a) * r];
const deg = (d) => (d * Math.PI) / 180;

/** Fecha a página com armadilhas de tinta: pontinhos pretos em vértices agudos, onde sobrariam lascas de poucos píxeis. */
const TRAPS = {/*TRAPS*/
  'mortos-gato': '391.8,317.6,1.0 433.3,321.5,1.0 359.1,334.7,1.0 520.8,345.9,1.0 587.6,349.4,1.0 396.7,366.0,1.1 420.7,367.4,1.0 417.2,414.3,1.1 502.2,485.1,1.3 954.3,581.3,1.0 936.3,588.1,1.1 160.4,592.0,1.0 159.9,592.5,1.0 144.3,599.4,1.1 145.8,599.9,1.0 146.7,605.2,1.8 301.0,674.6,1.0 679.0,674.6,1.0 81.8,710.2,1.0 878.2,711.7,1.0 64.2,716.1,1.0 860.1,718.0,1.1 861.1,718.5,1.0 802.0,820.1,1.1 801.5,821.0,1.0 800.0,823.5,1.0 799.6,824.5,1.0 799.1,825.4,1.1 798.6,826.9,1.3 783.4,847.4,1.0 783.0,847.9,1.0 41.3,874.3,1.2 698.5,938.7,1.0 297.1,941.7,1.0',
  'mortos-catrina': '481.2,89.6,1.0 226.8,94.0,2.1 759.0,98.4,2.1 702.4,101.3,2.1 707.3,103.3,1.0 514.9,104.7,1.5 240.5,106.7,1.0 653.1,109.1,1.0 262.5,112.5,1.0 435.3,116.9,2.1 192.6,116.9,1.0 594.0,125.7,1.0 813.2,127.7,1.2 386.0,130.1,1.4 387.9,131.1,1.0 498.3,132.6,1.0 481.7,133.5,2.0 375.7,160.9,2.1 221.4,162.4,2.1 369.4,165.8,1.0 368.9,166.3,1.0 842.5,171.6,2.1 846.9,173.6,1.1 280.0,174.1,1.0 153.6,174.6,1.0 784.4,187.3,1.0 119.4,198.0,1.1 751.2,198.0,1.0 403.1,201.4,1.0 418.2,208.3,1.0 237.1,232.2,1.1 333.3,232.7,1.0 236.1,235.1,1.7 595.9,238.5,1.0 595.5,239.0,1.0 235.6,242.4,1.7 236.1,245.8,1.2 76.4,253.2,1.0 164.8,255.6,1.1 77.9,257.1,1.0 77.4,257.6,1.1 76.9,258.5,1.1 76.4,259.5,1.1 75.9,260.5,1.1 75.4,261.5,1.1 75.0,262.5,1.0 302.5,270.3,2.1 298.1,286.9,2.1 194.1,289.8,2.1 417.2,304.0,1.0 416.7,304.4,1.0 752.7,328.9,2.1 106.2,329.3,1.0 577.4,332.3,1.8 327.4,336.7,2.1 872.8,356.7,1.0 344.5,366.0,2.1 88.6,371.3,1.7 838.1,376.7,2.1 698.0,396.2,1.0 654.1,415.8,2.1 755.6,412.4,1.0 657.5,420.2,1.0 132.1,437.7,1.0 508.5,499.8,1.0 480.2,502.7,1.1 530.0,534.9,1.0 529.5,535.4,1.1 529.1,536.4,1.0 528.6,536.9,1.0 466.6,541.3,1.3 467.5,542.2,1.0 468.0,542.7,1.0 557.4,675.0,1.0 700.4,685.3,1.0 662.8,741.0,1.1 663.3,741.9,1.1 790.3,744.9,1.0 790.8,745.4,1.0 791.3,745.8,1.0 791.7,746.3,1.1 792.7,746.8,1.0 793.2,747.3,1.0 322.0,749.3,1.0 470.5,756.6,1.1 379.6,770.8,1.1 288.8,792.2,1.0 286.9,794.2,2.0 591.6,806.4,1.0 592.5,806.9,1.0 593.0,807.4,1.1 594.0,807.9,1.1 164.3,808.3,1.0 658.9,824.5,1.1 236.1,838.1,1.0 359.6,840.1,1.0 220.0,845.0,1.0 64.2,845.9,1.0 68.1,848.9,1.1 190.7,849.9,1.5 641.4,856.7,1.9 220.5,859.1,1.0 220.9,859.6,1.0 179.9,862.5,1.1 179.4,863.0,1.0 183.3,865.0,1.0 388.9,870.8,1.4 609.6,872.8,2.1 162.4,870.8,1.0 143.3,873.8,1.0 686.8,876.7,1.1 313.2,877.2,1.0 384.5,882.6,1.0 285.4,895.8,1.1 284.4,896.2,1.1 283.4,896.7,1.2 587.6,912.4,1.0 588.1,912.8,1.1 345.5,916.3,1.0 654.5,916.3,1.0 180.9,921.6,1.0 434.8,929.0,1.0 371.3,945.1,2.1 521.2,945.1,2.1 174.6,945.6,1.3 554.9,945.6,1.3 479.2,946.0,1.2 172.1,946.0,1.3 228.8,95.5,1.0 762.0,97.4,1.7 756.1,99.9,1.6 700.0,100.3,1.3 705.3,102.3,1.5 648.2,111.6,2.1 433.8,118.9,1.2 479.2,134.0,1.2 484.6,133.5,1.2 378.7,158.9,2.0 218.5,162.4,1.4 372.3,163.3,1.9 223.9,163.3,1.2 840.1,171.1,1.6 845.0,172.6,1.4 235.6,244.4,1.0 304.4,268.3,1.1 300.5,271.7,1.2 302.0,285.9,1.8 295.2,287.4,1.7 194.1,287.4,1.0 196.0,288.8,1.0 197.0,289.8,1.4 191.7,291.3,1.4 750.2,328.4,1.1 754.6,330.3,1.2 326.4,334.2,1.4 325.4,335.2,1.1 328.9,339.1,1.4 344.5,363.5,1.0 341.6,366.9,1.6 347.4,366.9,1.6 89.1,369.4,1.0 837.6,374.3,1.0 652.6,413.3,1.4 656.0,418.2,1.4 643.8,856.7,1.0 639.4,857.2,1.0 611.1,870.8,1.2 610.6,874.8,1.0 372.3,943.1,1.0 522.2,943.1,1.0 523.2,944.1,1.0 523.7,945.6,1.4 518.8,946.0,1.2 368.9,946.0,1.0 651.1,110.6,1.7 645.3,112.1,1.8 370.4,164.8,1.0 643.3,112.1,1.0',
  'mortos-calavera': '619.9,67.1,1.0 422.1,75.0,2.1 577.4,92.0,2.0 518.3,105.2,2.0 364.0,116.9,1.0 633.5,116.9,1.0 636.0,116.9,1.0 366.0,117.4,1.0 634.0,117.4,1.0 635.5,117.4,1.0 365.0,117.9,1.3 635.0,117.9,1.2 426.0,142.3,2.1 573.5,143.3,2.1 684.3,167.7,2.1 664.8,176.0,1.1 703.4,194.6,2.0 334.7,202.4,1.1 334.2,203.9,1.0 634.0,206.8,1.1 330.8,213.6,1.0 579.8,220.5,1.9 580.8,227.3,2.1 574.0,236.6,1.3 574.5,240.0,1.1 282.0,248.8,2.1 147.2,253.7,2.1 708.3,251.2,1.5 321.5,258.5,1.0 557.9,259.0,1.3 322.0,259.0,1.0 322.5,260.0,1.2 323.5,261.0,1.4 179.4,265.4,1.0 304.9,268.8,1.7 702.4,267.3,1.0 235.6,267.8,1.0 305.9,270.3,1.0 972.4,280.0,2.1 969.5,282.5,1.0 201.4,283.0,1.1 200.0,283.4,1.1 173.1,285.4,2.0 199.0,283.9,1.0 197.5,284.4,1.0 196.0,284.9,1.0 194.6,285.4,1.2 160.4,289.8,2.0 758.1,288.8,1.0 964.1,288.8,1.0 862.5,290.8,1.0 798.1,294.7,1.1 799.1,295.2,1.1 800.5,295.7,1.1 801.5,296.1,1.1 803.0,296.6,1.0 804.0,297.1,1.1 805.4,297.6,1.1 830.8,299.1,2.1 806.9,298.1,1.2 187.3,298.6,1.0 844.0,304.4,2.1 143.3,304.0,1.1 142.3,304.4,1.0 140.9,304.9,1.1 139.9,305.4,1.0 138.4,305.9,1.0 137.0,306.4,1.1 135.5,306.9,1.1 112.5,309.8,1.2 822.5,318.6,1.1 850.8,318.6,1.0 861.1,320.1,1.1 862.1,320.6,1.1 863.5,321.0,1.0 864.5,321.5,1.1 866.0,322.0,1.0 866.9,322.5,1.1 867.9,323.0,1.1 836.2,324.0,1.1 185.8,337.2,1.0 811.8,349.4,1.0 836.2,364.0,2.1 769.8,362.5,1.7 229.7,373.8,1.1 265.4,375.7,1.0 227.3,379.2,1.0 720.0,384.0,1.1 460.7,402.1,1.6 539.3,402.1,1.6 692.1,402.6,1.0 694.1,411.4,1.8 887.5,410.4,1.1 69.1,417.2,1.3 701.4,420.2,1.0 280.5,424.6,1.0 210.7,428.5,1.0 390.9,446.5,2.1 609.1,446.5,2.1 906.0,476.8,1.0 934.8,476.8,1.0 112.1,483.6,1.0 221.9,489.0,1.0 902.1,491.0,1.0 120.8,503.2,1.0 909.9,505.6,1.0 911.9,508.5,2.1 901.6,511.0,1.5 103.3,512.9,1.5 111.1,519.3,1.9 178.5,525.6,1.0 108.6,577.9,1.0 891.4,577.9,1.0 274.2,599.4,1.2 725.8,599.4,1.2 273.7,601.3,1.1 726.3,601.3,1.1 190.2,602.3,1.0 809.8,614.5,1.3 189.7,615.5,1.0 810.3,615.5,1.0 495.4,639.4,1.0 504.6,639.4,1.0 494.9,639.9,1.1 505.1,640.4,1.0 84.2,658.0,1.9 87.2,658.9,1.0 883.5,705.3,2.1 158.9,732.7,1.0 158.0,733.6,1.4 156.0,734.6,1.3 849.4,744.4,1.0 848.4,744.9,1.3 227.8,753.7,1.0 227.3,754.2,1.0 226.8,754.6,1.0 224.9,756.1,1.0 223.4,757.1,1.0 220.0,757.6,1.3 221.4,758.1,1.1 463.6,819.6,1.0 536.4,819.6,1.0 469.5,823.0,1.0 530.5,823.0,1.0 366.9,830.8,1.0 320.6,845.5,1.2 205.3,847.4,1.0 663.3,849.9,2.1 739.5,851.8,1.0 345.9,852.3,1.0 890.9,854.7,1.0 969.0,854.7,1.0 295.2,862.5,1.9 363.0,862.1,1.0 366.0,863.5,2.0 230.7,865.0,2.1 637.5,864.5,2.1 250.7,866.0,2.1 708.3,865.0,1.6 555.4,865.5,1.0 233.6,866.5,1.0 758.1,866.5,1.1 227.8,866.9,1.0 763.4,868.9,2.1 140.4,871.8,2.1 721.4,871.3,1.1 154.1,872.8,1.0 152.6,873.8,1.6 536.9,874.8,1.0 728.3,881.6,1.8 797.1,884.0,2.1 972.9,889.4,2.1 170.2,882.6,1.0 175.5,885.0,1.1 821.0,886.5,2.1 883.5,885.5,1.0 966.6,887.5,2.1 719.5,890.9,2.1 894.3,892.8,2.1 664.3,892.8,1.0 663.8,893.3,1.0 901.1,893.8,1.0 500.7,895.3,2.1 900.6,894.3,1.0 321.5,908.4,1.0 322.0,908.9,1.0 322.5,909.4,1.0 323.0,909.9,1.0 378.2,910.4,1.3 294.2,919.2,2.1 159.4,917.2,1.0 26.6,918.7,1.1 940.7,930.9,1.0 940.2,931.4,1.0 902.6,936.8,1.0 495.4,937.3,1.0 494.4,937.7,1.1 493.9,938.2,1.0 493.4,938.7,1.0 854.2,973.4,1.7 419.7,73.5,1.3 423.6,76.9,1.1 425.0,140.4,1.0 428.0,141.4,1.2 572.0,141.4,1.3 574.5,141.4,1.1 425.0,144.8,1.3 575.0,145.3,1.2 684.3,164.8,1.4 681.9,167.7,1.1 685.3,170.2,1.5 580.3,222.9,1.0 580.8,223.9,1.3 580.8,229.7,1.3 282.5,246.3,1.0 284.4,247.3,1.7 279.5,251.7,1.8 144.8,251.7,1.4 149.7,255.6,1.5 973.4,277.1,1.6 970.5,281.5,1.3 973.4,282.0,1.0 828.4,299.1,1.0 835.7,361.1,1.5 836.2,366.9,1.6 388.4,445.6,1.3 392.8,445.6,1.0 607.2,445.6,1.0 611.6,445.6,1.3 910.4,506.6,1.0 913.8,510.0,1.1 112.1,517.3,1.0 86.2,658.4,1.0 883.5,700.4,1.9 883.5,710.2,1.9 662.4,847.4,1.2 661.4,848.9,1.0 660.4,850.3,1.4 665.8,850.8,1.5 364.0,862.5,1.0 639.4,863.0,1.3 251.2,863.5,1.0 228.8,866.0,1.1 248.3,866.9,1.3 253.2,866.9,1.2 637.0,866.9,1.0 765.9,868.4,1.4 761.0,869.4,1.6 140.4,869.4,1.1 141.4,869.9,1.0 142.3,870.8,1.0 143.3,871.8,1.4 137.9,873.3,1.3 730.2,881.1,1.0 726.3,881.6,1.2 794.7,882.1,1.3 972.9,885.0,1.9 799.1,883.1,1.0 824.0,885.0,1.6 818.6,887.0,1.8 797.6,887.0,1.4 963.6,886.5,1.5 969.0,887.5,1.3 718.5,888.9,1.0 893.8,889.9,1.5 968.5,889.4,1.3 972.4,892.3,2.0 502.7,894.3,1.0 895.8,895.8,1.5 294.2,916.3,1.3 293.2,917.2,1.0 294.7,921.6,1.4 856.2,973.4,1.0 883.5,697.5,1.2 883.1,702.4,1.3 883.1,707.8,1.1 883.5,713.1,1.2 973.4,882.1,1.1 972.9,887.0,1.2 819.1,888.9,1.0 973.4,894.3,1.0',
};
const seal = (id) => (TRAPS[id] ?? '').split(' ').filter(Boolean).map((t) => { const [x, y, r] = t.split(','); return `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`; }).join('');

// ---------- Motivos partilhados ----------
/** Arco de elipse em pontos [x, y], de a0 a a1 graus. */
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = deg(lerp(a0, a1, i / n)); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
/** Órbita: superelipse inclinada, mais larga e descaída para fora. */
const orbit = (cx, cy, rx, ry, rot, n = 2.5, N = 14) => Array.from({ length: N }, (_, i) => {
  const a = i / N * TAU, c = Math.cos(a), s = Math.sin(a), X = Math.sign(c) * Math.abs(c) ** (2 / n) * rx, Y = Math.sign(s) * Math.abs(s) ** (2 / n) * ry, t = deg(rot);
  return [cx + X * Math.cos(t) - Y * Math.sin(t), cy + X * Math.sin(t) + Y * Math.cos(t)];
});

/** Desenha s e o seu espelho em torno de x = cx (s em coordenadas da página). */
const mirror = (s, cx = 500) => s + `<g transform="translate(${2 * cx} 0) scale(-1 1)">${s}</g>`;
/** Silhueta simétrica a partir da metade direita [dx, y], do topo ao fundo. */
const symPts = (half, cx = 500) => [
  ...half.map(([x, y]) => [cx + x, y]),
  ...half.filter(([x]) => x !== 0).reverse().map(([x, y]) => [cx - x, y]),
];

/** Caminho simétrico a partir da metade direita: segs = [[x, y], [c1x, c1y, c2x, c2y, x, y], ...] de cima para baixo. */
function symPath(segs, cx = 0) {
  let d = `M${f(cx + segs[0][0])} ${f(segs[0][1])}`;
  for (const [a, b, c, e, x, y] of segs.slice(1)) d += `C${f(cx + a)} ${f(b)} ${f(cx + c)} ${f(e)} ${f(cx + x)} ${f(y)}`;
  const end = (q) => q.slice(-2);
  for (let i = segs.length - 1; i > 0; i--) { const [a, b, c, e] = segs[i], [x, y] = end(segs[i - 1]); d += `C${f(cx - c)} ${f(e)} ${f(cx - a)} ${f(b)} ${f(cx - x)} ${f(y)}`; }
  return d + 'Z';
}
/** Fita fechada de largura variável ao longo de pontos amostrados [x, y, ang]. */
function ribbon(s, wf, o = {}) {
  const a = [], b = [], n = s.length - 1;
  s.forEach(([x, y, t], i) => {
    const h = wf(i / n) / 2;
    a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]);
  });
  const [x, y, t] = s[n], h = wf(1) / 2, cap = [-45, 0, 45].map((g) => P(h, t - deg(g), x, y)); // ponta redonda
  return shape(spline([...a, ...cap, ...b], true), o);
}
/** Curva que enrola: parte de (x, y) no ângulo a (graus), comprimento L, voltas em graus (sinal = sentido). */
function coil(x, y, a, L, turn, p = 1.6, n = 22) {
  const out = []; let t = deg(a), X = x, Y = y; const T = deg(turn);
  for (let i = 0; i <= n; i++) {
    out.push([X, Y, t]);
    const u = (i + .5) / n, sp = 1.35 - .8 * u;
    t += (T * (p + 1) * u ** p) / n; X += Math.cos(t) * L * sp / n; Y += Math.sin(t) * L * sp / n;
  }
  return out;
}
/** Voluta de glacé: nasce em bico, engorda e termina numa bolinha. */
function scroll(x, y, a, L, turn, w, o = {}) {
  const s = coil(x, y, a, L, turn, o.p ?? 1.6), e = s[s.length - 1];
  const bulb = o.ball === 0 ? .2 : 0;
  return ribbon(s, (u) => w * (.1 + .9 * Math.sin(Math.PI * Math.min(1, u * .82 + .02)) ** .8 + bulb * Math.exp(-(((u - 1) / .1) ** 2))), o)
    + (o.ball === 0 ? '' : circle(e[0], e[1], o.ball ?? w * .62, o));
}
/** Gota com a ponta em (x, y) a apontar para a (graus). */
function drop(x, y, a, L, w, o = {}) {
  return place(shape(`M0 0C${f(L * .35)} ${f(-w * .18)} ${f(L * .5)} ${f(-w * .5)} ${f(L * .74)} ${f(-w * .5)}C${f(L * 1.08)} ${f(-w * .5)} ${f(L * 1.08)} ${f(w * .5)} ${f(L * .74)} ${f(w * .5)}C${f(L * .5)} ${f(w * .5)} ${f(L * .35)} ${f(w * .18)} 0 0Z`, o), x, y, a);
}
/** Pétala frisada (cempasúchil): bordo com vários gomos. */
function frill(R, h, lobes, r0 = 0, dent = .93) {
  const pts = []; for (let i = 0; i <= lobes; i++) { const u = i / lobes * 2 - 1; pts.push(P(R * (dent - .05 * u * u), h * u)); }
  let d = `M${f(r0)} 0Q${f(R * .55 * Math.cos(h * 1.05))} ${f(-R * .55 * Math.sin(h * 1.05))} ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i <= lobes; i++) { const c = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * .56; d += `A${f(c)} ${f(c)} 0 0 1 ${f(pts[i][0])} ${f(pts[i][1])}`; }
  return shape(d + `Q${f(R * .55 * Math.cos(h * 1.05))} ${f(R * .55 * Math.sin(h * 1.05))} ${f(r0)} 0Z`);
}
/** Cempasúchil. layers = [[n pétalas, fração do raio, gomos], ...] de fora para dentro. */
function marigold(x, y, R, layers, seed = 1, core = .16) {
  const r = rng(seed); let s = '';
  layers.forEach(([n, k, lob]) => {
    const off = r() * 360;
    for (let i = 0; i < n; i++) s += `<g transform="rotate(${f(off + i / n * 360 + r.range(-3, 3))})">${frill(R * k * r.range(.96, 1.04), Math.PI / n * 1.08, lob)}</g>`;
  });
  if (core > .12) { // botão central com pequenos gomos
    const c = R * core; let d = ''; const m = 6;
    for (let i = 0; i <= m; i++) { const q = P(c, i / m * TAU); d += i ? `A${f(c * .56)} ${f(c * .56)} 0 0 1 ${f(q[0])} ${f(q[1])}` : `M${f(q[0])} ${f(q[1])}`; }
    s += shape(d + 'Z') ;
  } else if (core) s += circle(0, 0, R * core);
  return place(s, x, y);
}
/** Rosa de pétalas enroladas. lip = desenha a dobra do bordo. */
function rose(x, y, R, seed = 1, o = {}) {
  const r = rng(seed); let s = '';
  (o.layers ?? [[5, 1, .86], [4, .74, .98], [3, .5, 1.2]]).forEach(([n, k, h], li) => {
    const off = r() * TAU;
    for (let i = 0; i < n; i++) {
      const a = off + i / n * TAU + r.range(-.08, .08), q = R * k * r.range(.96, 1.05);
      const e = [[.92, -.86], [1, -.4], [1.05, .04], [.97, .42], [.9, .84]];
      s += shape(spline([P(q * .1, a + Math.PI), P(q * .62, a - h), ...e.map(([m, v]) => P(q * m, a + h * v)), P(q * .62, a + h)], true));
      if (o.lip && li < 2) s += line(spline([P(q * .74, a - h * .92), P(q * .84, a - h * .4), P(q * .86, a + h * .1), P(q * .76, a + h * .55), P(q * .8, a + h * .98)]));
    }
  });
  const c = R * .27;
  s += circle(0, 0, c) + line(spline(Array.from({ length: 9 }, (_, i) => P(c * (1 - i * .1), off0(seed) + i * .85))));
  return place(s, x, y);
}
const off0 = (s) => (s * 1.7) % TAU;
/** Pétalas redondas à volta de uma curva fechada (órbitas). */
function petals(pts, n, depth, o = {}) {
  const s = sample(pts, 24, true), L = [0];
  for (let i = 1; i <= s.length; i++) { const a = s[i - 1], b = s[i % s.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const at = (t) => { const l = ((t % 1) + 1) % 1 * L[s.length]; let i = 0; while (L[i + 1] < l) i++; return s[i]; };
  const cx = s.reduce((q, p) => q + p[0], 0) / s.length, cy = s.reduce((q, p) => q + p[1], 0) / s.length;
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = at((i + (o.off ?? 0)) / n), b = at((i + 1 + (o.off ?? 0)) / n), m = at((i + .5 + (o.off ?? 0)) / n);
    const dep = typeof depth === 'function' ? depth(Math.atan2(m[1] - cy, m[0] - cx)) : depth;
    const nx = m[0] - cx, ny = m[1] - cy, nl = Math.hypot(nx, ny), ux = nx / nl * dep, uy = ny / nl * dep;
    const g = (p) => [lerp(p[0], cx, .12), lerp(p[1], cy, .12)];
    const [A, B] = [g(a), g(b)];
    const tip = o.point ? `C${f(a[0] + ux * .7)} ${f(a[1] + uy * .7)} ${f(m[0] + ux * .9)} ${f(m[1] + uy * .9)} ${f(m[0] + ux * 1.12)} ${f(m[1] + uy * 1.12)}C${f(m[0] + ux * .9)} ${f(m[1] + uy * .9)} ${f(b[0] + ux * .7)} ${f(b[1] + uy * .7)} ${f(b[0])} ${f(b[1])}`
      : `C${f(a[0] + ux * 1.33)} ${f(a[1] + uy * 1.33)} ${f(b[0] + ux * 1.33)} ${f(b[1] + uy * 1.33)} ${f(b[0])} ${f(b[1])}`;
    out += shape(`M${f(A[0])} ${f(A[1])}L${f(a[0])} ${f(a[1])}${tip}L${f(B[0])} ${f(B[1])}Z`, o);
  }
  return out;
}
/** Dentadura: dentes entre a linha da boca e a gengiva. Curva da boca: y = my - lift*(dx/X)^2. */
function teeth(cx, my, X, lift, n, hu, hl, o = {}) {
  const Y = (u) => my - lift * u * u; let s = '';
  const T = o.T ?? 1.12, xs = Array.from({ length: n + 1 }, (_, i) => Math.sin((i / n * 2 - 1) * T) / Math.sin(T));
  for (const [h, dir] of [[hl, 1], [hu, -1]]) for (let i = 0; i < n; i++) {
    const [u, v] = [xs[i], xs[i + 1]], m = (u + v) / 2, hh = h * (1 - .32 * m * m), x0 = cx + u * X, x1 = cx + v * X, y0 = Y(u), y1 = Y(v), b = (x1 - x0) * .08;
    s += shape(`M${f(x0)} ${f(y0)}C${f(x0 - b)} ${f(y0 + dir * hh * .5)} ${f(x0 + b)} ${f(y0 + dir * hh)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + dir * hh)}C${f(x1 - b)} ${f(y1 + dir * hh)} ${f(x1 + b)} ${f(y1 + dir * hh * .5)} ${f(x1)} ${f(y1)}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)} ${f(x0)} ${f(y0)}Z`, o);
  }
  return s + line(spline(xs.map((u) => [cx + u * X, Y(u)])), o.lip);
}
/** Nariz em coração invertido (duas fossas com septo). */
const noseHeart = (x, y, w, h, o = {}) => shape(`M${x} ${f(y - h * .5)}C${f(x + w * .1)} ${f(y - h * .25)} ${f(x + w * .55)} ${f(y + h * .02)} ${f(x + w * .5)} ${f(y + h * .32)}C${f(x + w * .45)} ${f(y + h * .58)} ${f(x + w * .1)} ${f(y + h * .52)} ${x} ${f(y + h * .26)}C${f(x - w * .1)} ${f(y + h * .52)} ${f(x - w * .45)} ${f(y + h * .58)} ${f(x - w * .5)} ${f(y + h * .32)}C${f(x - w * .55)} ${f(y + h * .02)} ${f(x - w * .1)} ${f(y - h * .25)} ${x} ${f(y - h * .5)}Z`, o);
const heart = (x, y, w, h, o = {}) => shape(`M${f(x)} ${f(y + h * .5)}C${f(x - w * .16)} ${f(y + h * .26)} ${f(x - w * .56)} ${f(y + h * .02)} ${f(x - w * .5)} ${f(y - h * .24)}C${f(x - w * .44)} ${f(y - h * .54)} ${f(x - w * .08)} ${f(y - h * .54)} ${f(x)} ${f(y - h * .24)}C${f(x + w * .08)} ${f(y - h * .54)} ${f(x + w * .44)} ${f(y - h * .54)} ${f(x + w * .5)} ${f(y - h * .24)}C${f(x + w * .56)} ${f(y + h * .02)} ${f(x + w * .16)} ${f(y + h * .26)} ${f(x)} ${f(y + h * .5)}Z`, o);
const leafAt = (x, y, a, L, w, v = 0, bend = 0) => place(leaf(L, w, v, bend), x, y, a);
const daisy = (x, y, R, n, w, core, rot = 0, o = {}) => { let s = ''; for (let i = 0; i < n; i++) s += drop(x, y, rot + i / n * 360, R, w, o); return s + circle(x, y, core, { fill: o.core }); };

/** Vela de coto: corpo, cera derretida, pavio e chama dupla. (x, y) = centro da base. */
function candle(x, y, w, h, seed = 1, o = {}) {
  const r = rng(seed), T = y - h, n = o.drips ?? 3, hw = w / 2, e = w * .13;
  let s = shape(`M${f(x - hw)} ${f(T)}L${f(x - hw)} ${f(y - e)}Q${f(x)} ${f(y + e * 1.4)} ${f(x + hw)} ${f(y - e)}L${f(x + hw)} ${f(T)}Z`);
  if (o.band) s += o.band(x, lerp(T, y, .62), w);
  let d = `M${f(x - hw)} ${f(T)}`;
  for (let i = 0; i < n; i++) {
    const a = x - hw + i * w / n, c = x - hw + (i + 1) * w / n, L = h * (i % 2 ? .2 : .36) * r.range(.75, 1.2), up = T + h * .08 + w * .06;
    d += `${i ? '' : `L${f(a)} ${f(T + L * .7)}`}C${f(a)} ${f(T + L * 1.15)} ${f(lerp(a, c, .72))} ${f(T + L * 1.15)} ${f(lerp(a, c, .72))} ${f(T + L * .7)}C${f(lerp(a, c, .74))} ${f(up)} ${f(c)} ${f(up)} ${f(c)} ${f(i === n - 1 ? T + h * .1 : T + h * .2)}`;
  }
  s += shape(d + `L${f(x + hw)} ${f(T)}Q${f(x)} ${f(T - e * 2)} ${f(x - hw)} ${f(T)}Z`);
  s += line(`M${f(x)} ${f(T - e * .6)}L${f(x)} ${f(T - w * .3)}`);
  const F = w * (o.flame ?? 1.15), fl = (k, yy) => `M${f(x)} ${f(yy)}C${f(x - F * .42 * k)} ${f(yy - F * .08 * k)} ${f(x - F * .4 * k)} ${f(yy - F * .55 * k)} ${f(x + F * .04 * k)} ${f(yy - F * 1.25 * k)}C${f(x + F * .16 * k)} ${f(yy - F * .75 * k)} ${f(x + F * .5 * k)} ${f(yy - F * .3 * k)} ${f(x)} ${f(yy)}Z`;
  return s + shape(fl(1, T - w * .2)) + shape(fl(.5, T - w * .26));
}
/** Bandeirola de papel picado, pendurada pelo topo em (0, 0). */
function picado(w, h, kind, o = {}) {
  const hw = w / 2, n = o.n ?? 5, c = w / n; let s = '';
  let d = `M${f(-hw)} 0L${f(-hw)} ${f(h)}`;
  for (let i = 0; i < n; i++) d += `A${f(c / 2)} ${f(c * .56)} 0 0 0 ${f(-hw + (i + 1) * c)} ${f(h)}`;
  s += shape(d + `L${f(hw)} 0Z`) ;
  s += line(`M${f(-hw)} ${f(h * .17)}L${f(hw)} ${f(h * .17)}`);
  const q = Math.min(w, h), y = h * .56;
  const D = (x, yy, a, L, ww) => drop(x, yy, a, L, ww);
  if (kind === 'flor') { for (let i = 0; i < 6; i++) s += D(P(q * .09, i * TAU / 6 - TAU / 4)[0], y + P(q * .09, i * TAU / 6 - TAU / 4)[1], i * 60 - 90, q * .24, q * .16); s += circle(0, y, q * .06); }
  if (kind === 'coracao') s += heart(0, y, q * .5, q * .5) + heart(0, y - q * .01, q * .24, q * .24);
  if (kind === 'caveira') {
    s += shape(spline(symPts([[0, y - q * .29], [q * .19, y - q * .23], [q * .27, y - q * .06], [q * .2, y + q * .09], [q * .13, y + q * .14], [q * .12, y + q * .26], [0, y + q * .28]], 0), true));
    s += mirror(ellipse(q * .11, y - q * .03, q * .07, q * .075), 0) + shape(`M0 ${f(y + q * .05)}L${f(q * .035)} ${f(y + q * .12)}L${f(-q * .035)} ${f(y + q * .12)}Z`, { fill: '#000' });
    s += line(`M${f(-q * .045)} ${f(y + q * .18)}L${f(-q * .045)} ${f(y + q * .26)}M${f(q * .045)} ${f(y + q * .18)}L${f(q * .045)} ${f(y + q * .26)}`);
  }
  if (kind === 'sol') { for (let i = 0; i < 4; i++) s += D(P(q * .02, i * TAU / 4)[0], y + P(q * .02, i * TAU / 4)[1], i * 90 + 45, q * .36, q * .2); }
  if (o.holes) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s += circle(a * hw * .74, y + b * h * .27, q * .045);
  return s;
}
/** Osso comprido entre dois pontos, com cabeças em trevo. */
function bone(x0, y0, x1, y1, w) {
  const L = Math.hypot(x1 - x0, y1 - y0), h = w / 2, e = w * .55;
  return place(shape(`M${f(e)} ${f(-h * .55)}C${f(L * .3)} ${f(-h * .4)} ${f(L * .7)} ${f(-h * .4)} ${f(L - e)} ${f(-h * .55)}C${f(L - e * 1.1)} ${f(-h * 1.5)} ${f(L + e * .5)} ${f(-h * 1.3)} ${f(L)} 0C${f(L + e * .5)} ${f(h * 1.3)} ${f(L - e * 1.1)} ${f(h * 1.5)} ${f(L - e)} ${f(h * .55)}C${f(L * .7)} ${f(h * .4)} ${f(L * .3)} ${f(h * .4)} ${f(e)} ${f(h * .55)}C${f(e * 1.1)} ${f(h * 1.5)} ${f(-e * .5)} ${f(h * 1.3)} 0 0C${f(-e * .5)} ${f(-h * 1.3)} ${f(e * 1.1)} ${f(-h * 1.5)} ${f(e)} ${f(-h * .55)}Z`), x0, y0, Math.atan2(y1 - y0, x1 - x0) * 360 / TAU);
}

/** Pontos igualmente espaçados numa curva aberta: n + 1 pontos [x, y, ang]. */
function even(pts, n, closed = false) {
  const s = sample(pts, 24, closed); if (closed) s.push(s[0]);
  const L = [0]; for (let i = 1; i < s.length; i++) L.push(L[i - 1] + Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => { const l = L[L.length - 1] * k / n; let i = 0; while (i < L.length - 2 && L[i + 1] < l) i++; const t = (l - L[i]) / (L[i + 1] - L[i] || 1); return [lerp(s[i][0], s[i + 1][0], t), lerp(s[i][1], s[i + 1][1], t), s[i][2]]; });
}
/** Renda: gomos ao longo de uma curva aberta, virados para a direita do sentido (side = 1) ou esquerda (-1). */
function lace(pts, n, depth, o = {}) {
  const e = even(pts, n), sd = o.side ?? 1; let s = '';
  for (let i = 0; i < n; i++) {
    const [a, b] = [e[i], e[i + 1]], t = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(t) * depth * sd, ny = Math.cos(t) * depth * sd;
    s += shape(`M${f(a[0])} ${f(a[1])}C${f(a[0] + nx * 1.33)} ${f(a[1] + ny * 1.33)} ${f(b[0] + nx * 1.33)} ${f(b[1] + ny * 1.33)} ${f(b[0])} ${f(b[1])}Z`);
    if (o.hole) s += circle((a[0] + b[0]) / 2 + nx * .5, (a[1] + b[1]) / 2 + ny * .5, o.hole);
  }
  return s;
}
/** Pluma de avestruz: barbas fechadas dos dois lados de uma haste, da ponta para a base. */
function plume(pts, n, W, o = {}) {
  const e = even(pts, n); let s = '';
  const step = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]);
  // cada barba é uma vírgula fechada cuja ponta enrola para trás, em direção à base
  const barb = (x, y, a, L, w, q) => place(shape(`M0 ${f(-w * .4 * q)}C${f(L * .4)} ${f(-w * .85 * q)} ${f(L * .9)} ${f(-w * .7 * q)} ${f(L)} ${f(w * .2 * q)}C${f(L * 1.06)} ${f(w * .85 * q)} ${f(L * .86)} ${f(w * 1.2 * q)} ${f(L * .74)} ${f(w * .9 * q)}C${f(L * .8)} ${f(w * .3 * q)} ${f(L * .4)} ${f(w * .2 * q)} 0 ${f(w * .45 * q)}Z`), x, y, a);
  const [tx, ty, tt] = e[n], T = tt * 57.3;
  s += barb(tx, ty, T + 24, W * .62, step, 1) + barb(tx, ty, T - 24, W * .62, step, -1) + barb(tx, ty, T, W * .6, step, o.droop ?? 1);
  for (let i = n - 1; i >= 1; i--) {
    const [x, y, t] = e[i], u = i / n, L = W * (.62 + .46 * Math.sin(Math.PI * Math.min(1, u * .8 + .1)) - (u > .8 ? (u - .8) * 1.2 : 0));
    for (const sg of [1, -1]) s += barb(x, y, t * 57.3 + sg * lerp(62, 34, u), L, step * 1.1, sg);
  }
  return s + ink(pts, W * .085, { start: .9, end: .35, peak: .3 });
}
/** Borboleta-monarca vista de cima, cabeça para cima; k = escala geométrica (não mexe no traço). */
function monarch(x, y, k, rot = 0) {
  const sc = (d) => d.replace(/-?\d+(\.\d+)?/g, (v) => f(v * k));
  const at = (d, q, px, py) => { let i = 0; return d.replace(/-?\d+(\.\d+)?/g, (v) => (i++ % 2 ? py + (v - py) * q : px + (v - px) * q).toFixed(1)); };
  const F = 'M5 -8C26 -58 84 -112 146 -118C166 -116 160 -88 146 -64C130 -36 102 -8 62 6C32 14 10 8 5 -8Z', H = 'M5 4C32 8 72 0 102 16C124 32 120 70 96 92C74 108 46 98 30 72C16 48 8 26 5 4Z';
  let w = '';
  const big = k >= .7, Hi = big ? at(H, .7, 38, 30) : H, Fi = big ? at(F, .72, 48, -30) : F;
  w += shape(sc(H)) + inside(sc(Hi), line(sc(big ? 'M15 12C42 30 66 36 110 40M15 12C30 42 48 66 78 104' : 'M14 12C40 28 74 36 120 38M14 12C28 42 46 72 66 110'))) ;
  w += shape(sc(F)) + inside(sc(Fi), line(sc(big ? 'M17 -14C48 -42 86 -68 150 -90M17 -14C54 -24 88 -32 146 -46' : 'M16 -14C50 -42 86 -66 170 -92M16 -14C54 -22 88 -28 150 -40')));
  if (big) for (const [a, b] of [[136, -103], [134, -66], [102, 40], [72, 88]]) w += circle(a * k, b * k, 7.6 * k);
  let s = mirror(w, 0);
  s += line(sc('M-2 -26C-8 -44 -18 -58 -30 -66M2 -26C8 -44 18 -58 30 -66')) + ellipse(0, 26 * k, 6.5 * k, 30 * k, 0, { fill: k < 1 ? '#000' : '#fff' }) + ellipse(0, -10 * k, 8 * k, 14 * k, 0, { fill: k < 1 ? '#000' : '#fff' }) + circle(0, -26 * k, 6 * k, { fill: '#000' });
  return place(s, x, y, rot);
}

// ================= 1. CAVEIRA (Fácil) =================
if (want('mortos-caveira')) {
  let b = '';
  // flores e folhas atrás do maxilar
  b += mirror(leafAt(770, 800, -66, 190, 92, -1, 16) + leafAt(800, 850, -8, 172, 86, -1, 10));
  b += mirror(marigold(794, 838, 130, [[5, 1, 6], [4, .62, 4]], 40, .24));
  // crânio: calote em arco de elipse, têmporas, malares, maxilar
  const half = [[0, 52], ...arc(0, 318, 326, 266, -75, 0, 5), [318, 405], [288, 482], [276, 535], [290, 590], [283, 642], [240, 692], [212, 742], [206, 800], [176, 868], [110, 922], [0, 944]];
  b += shape(spline(symPts(half), true), { sw: 9.5 });
  // órbitas floridas
  const eye = orbit(636, 474, 94, 86, 12, 2.25);
  b += mirror(petals(eye, 8, 42, { off: .3 }) + shape(spline(eye, true), { sw: 7.5 }) + daisy(636, 474, 70, 5, 58, 9, -90, { core: '#000' }));
  b += noseHeart(500, 598, 96, 112, { sw: 7.5 });
  b += teeth(500, 770, 168, 30, 6, 66, 56, { lip: 7.5 });
  // testa
  b += mirror(scroll(546, 300, -44, 272, 235, 42, { ball: 0, p: 1.05 }) + scroll(522, 222, -60, 250, 235, 38, { ball: 0, p: 1.05 }));
  b += mirror(drop(500, 330, -47, 104, 50)) + drop(500, 336, -90, 210, 88) + circle(500, 338, 22);
  // maçãs do rosto e queixo
  b += mirror(scroll(746, 602, 178, 164, -225, 32, { ball: 0, p: 1.05 }));
  b += mirror(drop(524, 884, -10, 98, 38)) + heart(500, 884, 66, 62);
  save('mortos-caveira', page(b + seal('mortos-caveira'), 5.5));
}

// ================= 2. GATO (Médio) =================
if (want('mortos-gato')) {
  const cx = 490, O = 6.5; let b = '';
  // lua e chão
  b += circle(cx, 470, 372) + circle(cx, 470, 330);
  b += shape('M-20 852C200 822 760 820 1020 856L1020 1020L-20 1020Z');
  // grinalda de papel picado
  const G = sample([[-30, 30], [240, 74], [500, 84], [760, 74], [1030, 30]], 40);
  [['sol', 8], ['coracao', 28], ['caveira', 49], ['coracao', 111], ['caveira', 131], ['sol', 152]].forEach(([k, i]) => { const [x, y, t] = G[i]; b += place(picado(128, 118, k), x, y, t * 57.3); });
  b += line(spline([[-30, 30], [240, 74], [500, 84], [760, 74], [1030, 30]]), 5);
  // velas atrás
  b += candle(150, 868, 74, 250, 3) + candle(72, 884, 66, 150, 5) + candle(868, 866, 66, 130, 8) + candle(944, 886, 66, 280, 2);
  // cauda com vértebras
  const tail = sample([[640, 850], [742, 838], [786, 760], [752, 676], [700, 610], [716, 540], [780, 526], [812, 572]], 8);
  b += ribbon(tail, (u) => 66 - 24 * u, { sw: O });
  for (let i = 9; i < tail.length - 3; i += 7) { const [x, y, t] = tail[i], u = i / tail.length; b += place(shape(`M-17 ${f(-20 + 8 * u)}Q0 ${f(-9 + 3 * u)} 17 ${f(-20 + 8 * u)}Q24 0 17 ${f(20 - 8 * u)}Q0 ${f(9 - 3 * u)} -17 ${f(20 - 8 * u)}Q-24 0 -17 ${f(-20 + 8 * u)}Z`), x, y, t * 57.3); }
  // corpo e coxas
  const X = (h) => symPts(h, cx);
  b += shape(spline(X([[0, 400], [92, 430], [136, 520], [168, 620], [212, 720], [226, 800], [196, 872], [0, 892]]), true), { sw: O });
  const thigh = spline([[600, 640], [684, 684], [727, 770], [716, 850], [640, 888], [576, 872], [560, 780], [566, 690]], true);
  b += mirror(shape(thigh, { sw: O }) + shape(spline([[566, 868], [620, 846], [690, 850], [728, 878], [706, 906], [600, 908]], true), { sw: O }) + line('M656 878Q662 892 658 905M690 880Q694 892 690 904'), cx);
  b += mirror(daisy(642, 768, 62, 6, 42, 17, 0), cx);
  // peito e patas da frente
  b += shape(spline(X([[0, 420], [84, 440], [116, 540], [106, 640], [88, 730], [80, 820], [90, 862], [92, 892], [60, 910], [24, 908], [0, 902]]), true), { sw: O });
  b += line(`M${cx} 732L${cx} 900`, O - 1);
  // esqueleto pintado
  for (let i = 0; i < 4; i++) { const y = 586 + i * 32, w = 84 - i * 8; b += mirror(shape(`M${cx + 14} ${y}C${cx + w * .5} ${y - 14} ${cx + w * .9} ${y - 6} ${cx + w} ${y + 24}C${cx + w * .9} ${y + 30} ${cx + w * .8} ${y + 26} ${cx + w * .74} ${y + 20}C${cx + w * .55} ${y + 8} ${cx + 34} ${y + 14} ${cx + 14} ${y + 17}Z`), cx); }
  b += shape(`M${cx - 13} 560L${cx + 13} 560L${cx + 13} 690L${cx} 706L${cx - 13} 690Z`);
  b += mirror(bone(cx + 46, 742, cx + 44, 852, 30) + line(`M${cx + 34} 884L${cx + 34} 905M${cx + 62} 884L${cx + 62} 905`), cx);
  // coleira com medalhão
  const col = arc(cx, 440, 98, 64, 26, 154, 8);
  b += ribbon(sample(col, 3), () => 56);
  for (const i of [0, 4]) { const [x, y] = arc(cx, 440, 104, 72, 42, 138, 4)[i]; b += circle(x, y, 9); }
  b += marigold(cx, 528, 46, [[8, 1, 3]], 5, .42);
  // cabeça
  let h = '';
  h += shape(symPath([[0, -112], [30, -114, 48, -112, 60, -108], [70, -160, 98, -214, 130, -244], [160, -196, 174, -128, 160, -50], [176, -22, 190, 14, 200, 34], [190, 38, 182, 42, 176, 46], [180, 62, 184, 76, 184, 88], [170, 90, 158, 92, 150, 98], [120, 138, 60, 152, 0, 152]]), { sw: O });
  h += mirror(shape('M78 -100C86 -144 106 -184 128 -206C146 -168 150 -118 142 -70C126 -84 102 -96 78 -100Z'), 0);
  const e = orbit(80, 6, 55, 46, 8, 2.2, 12), lid = 'M28 14C44 -26 104 -38 130 -4C118 38 56 46 28 14Z';
  h += mirror(petals(e, 8, 27, { off: .25 }) + shape(spline(e, true)) + inside(lid, circle(80, 3, 27)) + ellipse(80, 2, 7.5, 18, 0, { fill: '#000' }) + circle(85, -7, 4.5, { sw: .1 }), 0);
  h += noseHeart(0, 66, 40, 38);
  h += teeth(0, 116, 84, 20, 6, 26, 23, { lip: 5 });
  h += drop(0, -14, -90, 56, 34) + mirror(line('M176 24C214 8 262 4 300 12M178 40C220 34 262 38 296 54M172 74C206 78 244 90 268 110', 3), 0);
  h += mirror(marigold(56, -112, 44, [[6, 1, 4]], 3, .42), 0) + marigold(0, -124, 56, [[7, 1, 4], [5, .62, 3]], 8, .22);
  b += place(h, cx, 330, -5);
  // primeiro plano
  b += leafAt(140, 896, -150, 122, 62, 0, -8) + leafAt(160, 920, 14, 145, 58, 0, -10) + marigold(140, 896, 84, [[8, 1, 3], [5, .62, 3]], 6, .22);
  b += leafAt(860, 890, -30, 122, 62, 0, 8) + leafAt(840, 916, 166, 150, 58, 0, 10) + marigold(860, 890, 90, [[8, 1, 3], [5, .62, 3]], 2, .22);
  save('mortos-gato', page(b + seal('mortos-gato'), 4));
}

// ================= 3. CATRINA (Avançado) =================
if (want('mortos-catrina')) {
  const O = 4.6; let b = '';
  // auréola e moldura
  b += shape('M30 30H970V970H30Z', { sw: O }) + shape('M52 52H948V948H52Z');
  b += circle(500, 520, 440, { sw: O }) + circle(500, 520, 386);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, [x, y] = P(413, a, 500, 520); b += i % 2 ? circle(x, y, 9) : drop(...P(388, a, 500, 520), a * 57.3, 50, 30); }
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU; b += line(poly([P(150, a, 500, 520), P(386, a, 500, 520)], false)); }

  // plumas
  const pl = [
    [[[570, 330], [690, 230], [800, 176], [880, 192], [912, 262]], 11, 82],
    [[[430, 330], [330, 224], [230, 168], [140, 178], [98, 250]], 11, 82],
    [[[525, 280], [540, 196], [600, 128], [690, 102], [762, 136]], 10, 78],
    [[[470, 280], [446, 190], [380, 122], [296, 100], [222, 132]], 10, 78],
  ];
  b += plume([[500, 300], [486, 190], [506, 112], [548, 78]], 8, 72);
  for (const [p, n, W] of pl) b += plume(p, n, W);

  // cabelo atrás, pescoço e ombros
  // vestido
  b += shape(symPath([[0, 800], [30, 800, 50, 796, 64, 788], [120, 830, 250, 838, 330, 890], [370, 916, 392, 950, 400, 1010], [260, 1010, 130, 1010, 0, 1010]], 500), { sw: O });
  b += mirror(shape('M705 850C790 850 880 890 912 1010L690 1010C660 960 664 890 705 850Z', { sw: O }) + line('M722 872C716 910 722 960 734 1008M760 874C764 910 782 960 800 1008M806 890C824 920 846 960 862 1008'));
  // pescoço
  b += shape('M440 640L440 776C470 800 530 800 560 776L560 640Z', { sw: O });
  // renda da gola
  const yoke = [[690, 852], [640, 916], [570, 952], [500, 962], [430, 952], [360, 916], [310, 852]];
  b += lace(yoke, 13, 40, { hole: 8, side: -1 });
  b += shape(spline(yoke) + 'C370 830 420 806 440 786C470 806 530 806 560 786C580 806 630 830 690 852Z');
  for (const [q, n, h] of [[.72, 10, 30], [.44, 7, 26]]) b += lace(yoke.map(([x, y]) => [lerp(500, x, q * 1.02), lerp(800, y, q)]), n, h, { hole: 5.5, side: -1 });
  b += shape('M430 744C470 768 530 768 570 744L576 800C532 828 468 828 424 800Z', { sw: O });
  b += ellipse(500, 806, 31, 38, 0, { sw: O }) + ellipse(500, 806, 20, 26);

  // cabeça (coordenadas locais; origem na cana do nariz)
  let h = '';
  // madeixas onduladas que acabam em caracol
  const curl = (pts, w, a, len, turn) => {
    const m = sample(pts, 6), q = m[m.length - 1], cc = coil(q[0], q[1], q[2] * 57.3, len, turn, .8, 14).slice(1);
    return ribbon([...m, ...cc], (u) => w * (u < .6 ? 1 : lerp(1, .42, (u - .6) / .4)));
  };
  h += mirror(
    curl([[96, -124], [170, -70], [190, 0], [168, 70], [186, 132]], 46, 0, 110, -250)
    + curl([[96, -124], [142, -60], [152, 10], [130, 80], [142, 160], [164, 196]], 44, 0, 105, -250)
    + curl([[90, -130], [118, -60], [122, 10], [104, 84], [96, 150], [112, 210]], 38, 0, 92, -240), 0);
  const face = symPath([[0, -150], [60, -150, 104, -130, 112, -84], [120, -40, 122, 0, 112, 36], [106, 72, 88, 104, 70, 134], [52, 164, 26, 184, 0, 184]]);
  h += shape(face, { sw: O });
  const e = orbit(55, -12, 40, 35, 6, 2.2, 12);
  h += mirror(petals(e, 13, 17) + shape(spline(e, true)), 0);
  h += mirror(shape('M20 -6C34 -34 78 -38 92 -8C78 14 38 16 20 -6Z') + line('M26 -10C40 -24 70 -26 86 -11') + ink([[18, -7], [38, 7], [58, 10], [78, 4], [94, -9]], 5) + line('M34 5L30 11M46 10L43 17M58 11L59 18M70 9L74 16M81 3L87 9', 2.4), 0);
  h += noseHeart(0, 50, 30, 38);
  h += line('M40 105C58 104 70 97 80 84M-40 105C-58 104 -70 97 -80 84M53 96V111M66 90V106M-53 96V111M-66 90V106');
  h += inside('M-42 105C-30 98 -16 87 -8 87C-4 87 -2 90 0 91C2 90 4 87 8 87C16 87 30 98 42 105C30 128 14 137 0 137C-14 137 -30 128 -42 105Z', line('M-42 105C-22 112 22 112 42 105M-21 80V140M-7 80V140M7 80V140M21 80V140'), { sw: 3.6 });
  h += mirror(scroll(106, 40, 172, 76, -230, 14, { ball: 5 }) , 0);
  h += daisy(0, 160, 17, 5, 13, 4.5, -90);
  h += drop(0, -44, -90, 46, 24) + mirror(drop(7, -44, -50, 40, 18), 0) + circle(0, -40, 6);
  b += place(h, 500, 554, -6, 1.17);

  // chapéu
  let c = '';
  const rim = arc(0, 0, 410, 104, 0, 360, 24).slice(0, 24).map(([x, y], i) => [x, y + 16 * Math.sin(i / 24 * TAU * 3 + .6)]);
  const low = rim.slice(0, 13);
  c += lace([...low], 24, 32, { side: -1, hole: 6 });
  c += shape(spline(rim, true), { sw: O });
  c += shape(spline(rim.map(([x, y]) => [x * .9, y * .84 - 4]), true));
  c += shape('M-170 -10C-176 -90 -150 -170 -90 -186C-30 -200 40 -200 96 -184C150 -166 176 -90 170 -10C100 26 -100 26 -170 -10Z', { sw: O });
  let k = place(c, 500, 340, -7);
  const lf = [[330, 330, 170, 90], [360, 380, 140, 84], [660, 300, 10, 96], [640, 350, 40, 84], [420, 215, -120, 84], [560, 200, -60, 84], [250, 372, 160, 70], [730, 320, 0, 70]];
  for (const [x, y, a, l] of lf) k += leafAt(x, y, a, l, l * .46, 2, 6);
  k += marigold(290, 352, 58, [[9, 1, 3], [7, .64, 2]], 3, .2) + marigold(706, 300, 58, [[9, 1, 3], [7, .64, 2]], 5, .2);
  k += rose(395, 300, 86, 4) + rose(610, 262, 84, 9) + marigold(500, 296, 92, [[12, 1, 3], [10, .72, 3], [7, .45, 2]], 7, .15);
  b += place(k, 0, -8);
  // ramo ao peito e monarca no ombro
  let m = leafAt(420, 960, 200, 120, 56, 2, 8) + leafAt(580, 960, -20, 120, 56, 2, -8) + leafAt(450, 930, -130, 80, 42, 2, 4) + leafAt(550, 930, -50, 80, 42, 2, -4);
  m += rose(424, 964, 58, 3) + rose(576, 964, 58, 6) + marigold(500, 950, 66, [[11, 1, 3], [8, .66, 3]], 9, .24);
  b += place(m, 0, -44);
  b += monarch(196, 846, .84, -24);
  // a barra inferior da moldura passa à frente do vestido
  b += '<path d="M0 960H1000V1000H0Z" fill="#fff" stroke="none"/>' + '<path d="M33 948H967V970H33Z" fill="#fff" stroke="none"/>' + line('M52 948H948') + line('M30 940V970H970V940', O);
  save('mortos-catrina', page(b + seal('mortos-catrina'), 3));
}

// ================= 4. CALAVERA (Mestre) =================
if (want('mortos-calavera')) {
  const O = 4.2; let b = '';
  const M = [[11, 1, 3], [9, .72, 3], [6, .45, 2]], m2 = [[9, 1, 3], [7, .62, 3]];
  b += shape('M24 24H976V976H24Z', { sw: O });
  /** Voluta de filigrana com folhinhas do lado de fora. */
  const fil = (x, y, a, L, turn, w, n = 4) => {
    const c = coil(x, y, a, L, turn, 1.1), sg = -Math.sign(turn); let t = '';
    for (let i = 0; i < n; i++) { const q = c[3 + Math.round(i * 14 / n)], l = L * (.24 - .03 * i); t += drop(q[0], q[1], q[2] * 57.3 + sg * 52, l, l * .46); }
    return t + scroll(x, y, a, L, turn, w, { p: 1.1, ball: w * .72 });
  };
  // filigrana do fundo
  b += mirror(fil(24, 196, 12, 210, 290, 17, 4) + fil(24, 420, -8, 190, -290, 16, 4) + fil(24, 640, 14, 200, 290, 17, 4) + fil(24, 612, -14, 200, -290, 17, 4)
    + fil(272, 452, 196, 236, 300, 19, 5) + fil(272, 486, 164, 236, -300, 19, 5) + fil(322, 672, 190, 226, 290, 18, 5) + fil(352, 742, 168, 200, -285, 17, 4)
    + fil(262, 330, 200, 180, 290, 16, 4));
  // papel picado
  const rope = [[24, 40], [260, 66], [500, 72], [740, 66], [976, 40]], G = even(rope, 100);
  ['flor', 'caveira', 'coracao', 'sol', 'coracao', 'caveira', 'flor'].forEach((k, i) => { const [x, y, t] = G[8 + i * 14]; b += place(picado(118, 104, k, { n: 6 }), x, y, t * 57.3); });
  b += line(spline(rope), 3.4);
  // borboletas
  b += monarch(166, 286, .84, -20) + monarch(838, 300, .9, 22) + monarch(118, 500, .56, 34) + monarch(898, 492, .54, -26);
  // velas
  const band = (x, y, w) => { let t = shape(`M${f(x - w / 2)} ${f(y - 16)}Q${f(x)} ${f(y - 8)} ${f(x + w / 2)} ${f(y - 16)}V${f(y + 16)}Q${f(x)} ${f(y + 24)} ${f(x - w / 2)} ${f(y + 16)}Z`); for (const d of [-.3, 0, .3]) t += circle(x + d * w, y + 4 - 14 * d * d, 6.5); return t; };
  b += candle(82, 930, 62, 262, 3, { band }) + candle(916, 930, 62, 300, 5, { band }) + candle(222, 940, 52, 170, 7, { band }) + candle(154, 950, 60, 200, 11, { band }) + candle(846, 950, 58, 190, 4, { band });
  // guitarra
  let g = '';
  g += shape('M-11 -40L-9 -178H9L11 -40Z', { sw: 3 }); for (let i = 0; i < 6; i++) g += line(`M-10 ${-62 - i * 19}H10`);
  g += shape('M-10 -176L-17 -222Q0 -232 17 -222L10 -176Z', { sw: 3 }); for (const y of [-186, -199, -212]) g += circle(-19, y, 4, { fill: '#000' }) + circle(19, y, 4, { fill: '#000' });
  g += shape(symPath([[0, -66], [30, -72, 50, -56, 46, -28], [44, -6, 40, 2, 52, 22], [74, 58, 52, 104, 0, 104]]), { sw: 3 }) + shape(symPath([[0, -56], [24, -60, 40, -48, 37, -26], [35, -4, 32, 4, 43, 26], [60, 56, 42, 94, 0, 94]]));
  g += circle(0, 0, 25) + circle(0, 0, 16) + shape('M-9 -60H9V-22H-9Z') + shape('M-26 52H26V62H-26Z') + mirror(drop(12, 82, -40, 28, 14), 0);
  b += place(g, 752, 800, 13);

  // ---------- caveira (local: origem entre as órbitas e o nariz) ----------
  let k = '';
  const skull = [[0, -330], ...arc(0, -130, 234, 200, -75, 0, 5), [228, -66], [208, -8], [200, 34], [214, 78], [207, 122], [172, 162], [149, 194], [146, 240], [126, 296], [78, 334], [0, 348]];
  k += shape(spline(symPts(skull, 0), true), { sw: 4.6 });
  const inner = [[199, -24], [209, -66], ...arc(0, -130, 218, 186, 2, -182, 12), [-209, -66], [-199, -24]];
  k += lace(inner, 31, 20, { side: -1, hole: 5.2 }) + mirror(drop(195, -20, 106, 36, 15), 0) + line(spline(inner));
  // órbitas: duas coroas de pétalas e uma flor
  const e = orbit(92, -14, 62, 57, 12, 2.25), e2 = orbit(92, -14, 48, 43, 12, 2.25);
  k += mirror(petals(e, 14, 25) + petals(e, 14, 12, { off: .5 }) + shape(spline(e, true), { sw: 3.4 }) + petals(e2, 16, 8) + shape(spline(e2, true)) + daisy(92, -14, 38, 8, 26, 10, 22.5), 0);
  // nariz
  k += noseHeart(0, 74, 84, 104) + noseHeart(0, 77, 58, 74, { sw: 3.4 });
  // dentes
  k += teeth(0, 204, 128, 24, 10, 46, 40, { lip: 3.6 });
  // testa
  k += mirror(scroll(30, -108, -30, 150, 232, 19, { p: 1, ball: 8 }) + scroll(22, -140, -58, 140, 250, 18, { p: 1.1, ball: 8 }), 0);
  for (let i = 0; i < 5; i++) k += drop(0, -118, -90 + (i - 2) * 33, 78 - Math.abs(i - 2) * 9, 30);
  k += daisy(0, -112, 36, 9, 22, 11, -90) + drop(0, -62, 90, 46, 20);
  // grinalda de gotas sob as flores, folhinhas do nariz, contas do maxilar
  for (const i of [-1, 1]) { const [x, y] = P(1, deg(-90 + i * 17)); k += drop(x * 170, -118 + y * 128, -90 + i * 17 + 180, 34, 15); }
  k += mirror(drop(50, 112, 28, 44, 18) + drop(48, 124, 62, 34, 15), 0);
  for (let i = 0; i < 4; i++) { const [x, y] = arc(0, 232, 124, 98, 8, 62, 3)[i]; k += mirror(circle(x, y, 7 - i * .5), 0); }
  // têmporas, malares e maxilar
  k += mirror(daisy(166, -98, 25, 6, 18, 7) + scroll(184, 74, 172, 120, -240, 17, { p: 1.1, ball: 7.5 }) + drop(196, 88, 118, 34, 15), 0);
  for (const [x, y, q] of [[162, 134, 7], [148, 152, 6]]) k += mirror(circle(x, y, q), 0);
  k += daisy(0, 294, 30, 8, 20, 9, 22.5) + mirror(scroll(32, 304, -12, 104, -225, 16, { p: 1.1, ball: 6.5 }) + drop(30, 282, -28, 32, 14), 0);
  b += place(k, 500, 526, 0, 1.05);

  // ---------- coroa de flores ----------
  const lf = [[330, 190, -150, 96], [300, 250, -170, 90], [262, 330, 170, 80], [670, 190, -30, 96], [704, 250, -8, 90], [738, 330, 12, 80], [430, 140, -120, 92], [570, 140, -58, 92], [500, 130, -92, 88], [256, 380, 130, 70], [744, 380, 50, 70]];
  for (const [x, y, a, l] of lf) b += leafAt(x, y, a, l, l * .46, 3, 5);
  b += rose(270, 384, 40, 5) + rose(730, 384, 42, 8) + marigold(300, 306, 60, m2, 3, .2) + marigold(702, 306, 58, m2, 8, .2);
  b += rose(370, 226, 78, 2, { lip: 1 }) + rose(628, 226, 80, 6, { lip: 1 }) + marigold(500, 190, 92, M, 7, .14);

  // ---------- primeiro plano ----------
  const row = [[70, 926, 46, 'm'], [932, 924, 46, 'r'], [330, 900, 50, 'r'], [672, 902, 50, 'r'], [150, 924, 48, 'r'], [854, 924, 50, 'm'], [240, 918, 54, 'm'], [762, 920, 52, 'm'], [412, 934, 40, 'm'], [590, 936, 40, 'm'], [500, 944, 36, 'r']];
  for (const [x, y, , ] of row) b += leafAt(x, y, -120, 82, 38, 2, 4) + leafAt(x, y, -58, 82, 38, 2, -4);
  row.forEach(([x, y, R, t], i) => { b += t === 'm' ? marigold(x, y, R, m2, i + 3, .22) : rose(x, y, R, i + 2); });
  b += '<path d="M0 0H1000V1000H0ZM24 24V976H976V24Z" fill="#fff" fill-rule="evenodd" stroke="none"/>' + shape('M24 24H976V976H24Z', { sw: O, fill: 'none' });
  save('mortos-calavera', page(b + seal('mortos-calavera'), 2.3));
}
