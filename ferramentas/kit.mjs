// Ferramentas de desenho para gerar páginas para colorir em SVG.
// Técnica base: algoritmo do pintor. Cada forma tem enchimento branco e contorno preto,
// por isso o que é desenhado depois tapa o que está por trás, sem calcular interseções.
import { writeFileSync } from 'node:fs';

export const TAU = Math.PI * 2;
export const f = (n) => Math.round(n * 10) / 10;
export const lerp = (a, b, t) => a + (b - a) * t;

/** Gerador pseudoaleatório determinístico: r() em [0,1), r.range(a,b), r.int(a,b), r.pick(lista). */
export function rng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (x, y) => x + r() * (y - x);
  r.int = (x, y) => Math.floor(r.range(x, y + 1));
  r.pick = (l) => l[Math.floor(r() * l.length)];
  return r;
}

// ---------- Geometria ----------
/** Curva suave (Catmull-Rom centrípeta simplificada) por todos os pontos. Devolve o atributo d. */
export function spline(pts, closed = false, k = 1) {
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k / 6)} ${f(p1[1] + (p2[1] - p0[1]) * k / 6)} ${f(p2[0] - (p3[0] - p1[0]) * k / 6)} ${f(p2[1] - (p3[1] - p1[1]) * k / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
export const poly = (pts, closed = true) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + (closed ? 'Z' : '');

/** Amostra densa da mesma curva: [[x, y, ângulo da tangente], ...]. Serve para pousar motivos ao longo dela. */
export function sample(pts, per = 12, closed = false, k = 1) {
  const n = pts.length, at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const out = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) * k / 6, p1[1] + (p2[1] - p0[1]) * k / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k / 6, p2[1] - (p3[1] - p1[1]) * k / 6];
    for (let j = 0; j < per + (i === segs - 1 && !closed ? 1 : 0); j++) {
      const t = j / per, u = 1 - t;
      const q = (m) => u * u * u * p1[m] + 3 * u * u * t * c1[m] + 3 * u * t * t * c2[m] + t * t * t * p2[m];
      out.push([q(0), q(1), 0]);
    }
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
    out[i][2] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  return out;
}

// ---------- Elementos SVG ----------
/** Forma fechada: tapa o que está atrás (fill branco). opts: { sw, fill, extra }. sw omisso herda da página. */
export const shape = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? '#fff'}"${o.sw ? ` stroke-width="${o.sw}"` : ''}${o.extra ? ' ' + o.extra : ''}/>`;
/** Linha aberta, sem enchimento. */
export const line = (d, sw) => `<path d="${d}" fill="none"${sw ? ` stroke-width="${sw}"` : ''}/>`;
export const circle = (x, y, r, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${o.fill ?? '#fff'}"${o.sw ? ` stroke-width="${o.sw}"` : ''}/>`;
export const ellipse = (x, y, rx, ry, rot = 0, o = {}) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${o.fill ?? '#fff'}"${o.sw ? ` stroke-width="${o.sw}"` : ''}${rot ? ` transform="rotate(${f(rot)} ${f(x)} ${f(y)})"` : ''}/>`;
/** Grupo com transformação. rot em graus. ATENÇÃO: a escala também escala a espessura do traço. */
export const place = (body, x = 0, y = 0, rot = 0, sx = 1, sy = sx) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${sx} ${sy})">${body}</g>`;

/** Traço de tinta afilado (caneta de aparo): começa e acaba em bico, com largura máxima w a meio. */
export function ink(pts, w = 5, o = {}) {
  const s = sample(pts, o.per ?? 10), n = s.length - 1, a = [], b = [];
  const { start = 0.1, end = 0.1, peak = 0.5 } = o; // fração de w nas pontas e posição do máximo
  s.forEach(([x, y, t], i) => {
    const u = i / n;
    const e = u < peak ? lerp(start, 1, Math.sin((u / peak) * Math.PI / 2)) : lerp(end, 1, Math.sin(((1 - u) / (1 - peak)) * Math.PI / 2));
    const h = (w * e) / 2;
    a.push([x - Math.sin(t) * h, y + Math.cos(t) * h]); b.unshift([x + Math.sin(t) * h, y - Math.cos(t) * h]);
  });
  return `<path d="${poly([...a, ...b])}" fill="#000" stroke="none"/>`;
}

let clipN = 0;
/** Mostra content só dentro de d e volta a desenhar o contorno por cima. Ideal para encher uma silhueta com padrões. */
export function inside(d, content, o = {}) {
  const id = `c${++clipN}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>${shape(d, o)}<g clip-path="url(#${id})">${content}</g>${shape(d, { ...o, fill: 'none' })}`;
}

// ---------- Botânica (centro em 0,0; usar place() para posicionar) ----------
/** Folha com base em 0,0 a apontar para +x. veins = pares de nervuras (0 = só a central, -1 = nenhuma). */
export function leaf(len, wid, veins = 0, bend = 0) {
  const d = `M0 0C${f(len * .25)} ${f(-wid * .75 + bend)} ${f(len * .7)} ${f(-wid * .6 + bend)} ${f(len)} ${f(bend)}C${f(len * .7)} ${f(wid * .6 + bend)} ${f(len * .25)} ${f(wid * .75 + bend)} 0 0Z`;
  if (veins < 0) return shape(d);
  let v = line(`M0 0Q${f(len * .5)} ${f(bend * 1.1)} ${f(len)} ${f(bend)}`);
  for (let i = 1; i <= veins; i++) {
    const t = i / (veins + 1), x = len * t * .85, y = bend * t;
    v += line(`M${f(x)} ${f(y)}L${f(x + len * .2)} ${f(y - wid)}M${f(x)} ${f(y)}L${f(x + len * .2)} ${f(y + wid)}`);
  }
  return inside(d, v);
}
/** Flor de pétalas em camadas. layers = [[nPétalas, raio, largura], ...] de fora para dentro. */
export function flower(layers, core = 10, o = {}) {
  let s = '';
  layers.forEach(([n, R, w], k) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 360 + (k % 2 ? 180 / n : 0) + (o.rot ?? 0);
      const notch = o.notch ? `Q${f(R * .98)} ${f(-w * .2)} ${f(R * (1 - o.notch))} 0Q${f(R * .98)} ${f(w * .2)}` : `Q${f(R * 1.06)} 0`;
      const d = `M0 0C${f(R * .3)} ${f(-w * .5)} ${f(R * .7)} ${f(-w * .75)} ${f(R * .94)} ${f(-w * .32)}${notch} ${f(R * .94)} ${f(w * .32)}C${f(R * .7)} ${f(w * .75)} ${f(R * .3)} ${f(w * .5)} 0 0Z`;
      s += `<g transform="rotate(${f(a)})">${shape(d)}${o.crease ? line(`M${f(R * .45)} 0L${f(R * .78)} 0`) : ''}</g>`;
    }
  });
  return s + circle(0, 0, core);
}

// ---------- Página ----------
/** Fecha a página. sw é a espessura de base. */
export const page = (body, sw = 3) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000"><rect width="1000" height="1000" fill="#fff"/><g fill="none" stroke="#000" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
export const save = (id, svg) => { writeFileSync(new URL(`../paginas/${id}.svg`, import.meta.url), svg); clipN = 0; console.log(id, Math.round(svg.length / 1024) + ' KB'); };
