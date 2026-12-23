// Verifica páginas com as mesmas regras da app (2048 px, limiar das linhas, enchimento por balde).
// Uso: node ferramentas/verificar.mjs <pasta de saída> <id> [<id> ...]
// Para cada página grava <id>.png (a página) e <id>-cor.png (cada região com uma cor diferente).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, ...ids] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const p = await b.newPage();
for (const id of ids) {
  const svg = readFileSync(new URL(`../paginas/${id}.svg`, import.meta.url), 'utf8');
  const r = await p.evaluate(async (svg) => {
    const N = 2048, img = new Image();
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = () => ko(new Error('SVG inválido')); img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); });
    const c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.drawImage(img, 0, 0, N, N);
    const shot = (s) => { const t = document.createElement('canvas'); t.width = t.height = s; const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s, s); return t.toDataURL('image/png'); };
    const plain = shot(1200);
    const im = x.getImageData(0, 0, N, N), d = im.data, lab = new Int32Array(N * N), wall = new Uint8Array(N * N);
    let inkPx = 0;
    for (let i = 0, j = 0; i < N * N; i++, j += 4) { const v = d[j] * .299 + d[j + 1] * .587 + d[j + 2] * .114; if ((235 - v) * 255 / 175 > 100) { wall[i] = 1; inkPx++; } }
    const areas = [], st = [];
    for (let i = 0; i < N * N; i++) {
      if (wall[i] || lab[i]) continue;
      const L = areas.length + 1; let a = 0; st.push(i); lab[i] = L;
      while (st.length) { const q = st.pop(); a++; const X = q % N;
        if (X > 0 && !wall[q - 1] && !lab[q - 1]) { lab[q - 1] = L; st.push(q - 1); }
        if (X < N - 1 && !wall[q + 1] && !lab[q + 1]) { lab[q + 1] = L; st.push(q + 1); }
        if (q >= N && !wall[q - N] && !lab[q - N]) { lab[q - N] = L; st.push(q - N); }
        if (q < N * N - N && !wall[q + N] && !lab[q + N]) { lab[q + N] = L; st.push(q + N); } }
      areas.push(a);
    }
    for (let i = 0, j = 0; i < N * N; i++, j += 4) { if (!lab[i]) continue; const h = (lab[i] * 137.508) % 360, k = (n) => { const q = (n + h / 30) % 12; return 255 * (.74 - .2 * Math.max(-1, Math.min(q - 3, 9 - q, 1))); }; d[j] = k(0); d[j + 1] = k(8); d[j + 2] = k(4); }
    x.putImageData(im, 0, 0);
    const big = areas.filter((a) => a >= 200), tot = N * N;
    return { plain, cor: shot(1200), s: { regioes: big.length, minusculas: areas.length - big.length, maiores: areas.map((a) => a / tot).sort((a, b) => b - a).slice(0, 4).map((v) => (v * 100).toFixed(1) + '%').join(' '), tinta: (inkPx / tot * 100).toFixed(1) + '%' } };
  }, svg);
  for (const [k, n] of [['plain', ''], ['cor', '-cor']]) writeFileSync(`${out}/${id}${n}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
  console.log(id, `${Math.round(svg.length / 1024)} KB`, JSON.stringify(r.s));
}
await b.close();
