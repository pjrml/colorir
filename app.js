import { CATALOG, CATEGORIES, LEVELS } from './catalog.js';
import * as O from './objetos.js';

// ============================================================
// Utilitários
// ============================================================
const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('colorir.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('colorir.' + k, JSON.stringify(v)); } catch { } },
};
const MAX_SIDE = 2048;

let toastTimer;
function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  if (ms) toastTimer = setTimeout(() => (t.hidden = true), ms);
}
function hideToast() { $('#toast').hidden = true; }

function openSheet(html) {
  $('#sheetCard').innerHTML = html;
  $('#sheet').hidden = false;
  return $('#sheetCard');
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetCard').innerHTML = ''; }
// Safari antigo não conhece overflow: clip; aí a mesa volta ao sítio se o foco a fizer deslizar.
for (const s of document.querySelectorAll('.screen')) s.addEventListener('scroll', () => { s.scrollTop = 0; s.scrollLeft = 0; });
$('#sheet').addEventListener('pointerdown', (e) => { if (e.target.id === 'sheet') closeSheet(); });

function confirmDialog(title, text, okLabel = 'Confirmar', danger = true) {
  return new Promise((res) => {
    const card = openSheet(`<h2>${title}</h2><p>${text}</p><div class="row-end">
      <button class="btn" data-a="no">Cancelar</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" data-a="ok">${okLabel}</button></div>`);
    card.addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      closeSheet(); res(a === 'ok');
    });
  });
}

function canvasToBlob(c, type = 'image/png', q) {
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob falhou')), type, q));
}
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Imagem inválida')); i.src = src; });
}
async function blobToImage(blob) {
  const url = URL.createObjectURL(blob);
  try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
const toStored = async (blob) => ({ buf: await blob.arrayBuffer(), type: blob.type });
const fromStored = (o) => o ? new Blob([o.buf], { type: o.type }) : null;
function blobToDataURL(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
}
async function dataURLToBlob(u) { return (await fetch(u)).blob(); }
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// ============================================================
// Mesa: tudo se mede em unidades de desenho; 1rem = 10 unidades
// ============================================================
function ajustarMesa() {
  const w = innerWidth, h = innerHeight;
  const forma = w >= h ? 'deitado' : w >= 600 ? 'alto' : 'bolso';
  const u = forma === 'deitado' ? Math.min(w / 1180, h / 820) : forma === 'alto' ? Math.min(w / 820, h / 1180) : w / 390;
  document.documentElement.style.fontSize = u * 10 + 'px';
  document.body.dataset.forma = forma;
}
document.body.insertAdjacentHTML('afterbegin', O.DEFS);
ajustarMesa();

// ============================================================
// Armazenamento (IndexedDB, com recurso a memória se indisponível)
// ============================================================
const DB = (() => {
  let dbp = null, ok = true;
  const mem = { works: new Map(), imports: new Map() };
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      try {
        const rq = indexedDB.open('colorir', 1);
        rq.onupgradeneeded = () => {
          const d = rq.result;
          d.createObjectStore('works', { keyPath: 'id' });
          d.createObjectStore('imports', { keyPath: 'id' });
        };
        rq.onsuccess = () => res(rq.result);
        rq.onerror = () => rej(rq.error);
      } catch (e) { rej(e); }
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    get ok() { return ok; },
    async init() { try { await open(); await tx('works', 'readonly', s => s.count()); } catch { ok = false; } return ok; },
    get: (st, id) => ok ? tx(st, 'readonly', s => s.get(id)) : Promise.resolve(mem[st].get(id)),
    all: (st) => ok ? tx(st, 'readonly', s => s.getAll()) : Promise.resolve([...mem[st].values()]),
    put: (st, v) => ok ? tx(st, 'readwrite', s => s.put(v)) : (mem[st].set(v.id, v), Promise.resolve()),
    del: (st, id) => ok ? tx(st, 'readwrite', s => s.delete(id)) : (mem[st].delete(id), Promise.resolve()),
  };
})();

// ============================================================
// Estante e livro aberto
// ============================================================
// Pano da capa e gravação de cada livro. A ordem é a do catálogo.
const LIVROS = {
  'Natal': ['#5c2b33', 'natal'], 'Animais': ['#34463a', 'animais'], 'Monumentos': ['#6a5c46', 'monumentos'], 'Paisagens': ['#5a4032', 'paisagens'], 'Dia dos Mortos': ['#2b2a2e', 'mortos'], 'Jardins e fantasia': ['#70484f', 'jardins'],
  'Mandalas': ['#2c4a4d', 'mandalas'], 'Vitrais': ['#473f58', 'vitrais'], 'Quilts': ['#6a5638', 'quilts'], 'Espirógrafos': ['#33373f', 'espirografos'], 'Mosaicos': ['#46574c', 'mosaicos'],
  'Importadas': ['#57534c', null],
};
const FITAS = ['#8d7440', '#7d5540', '#6e3540', '#372f45'];
const G = { livro: LS.get('livro', null), nivel: 0, pos: 0, indice: false, works: new Map(), imports: [], urls: new Map() };
const svgURL = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function allPages() {
  const imps = G.imports.map(i => ({ id: i.id, name: i.name, cat: 'Importadas', kind: 'import' }));
  return [...CATALOG.map(c => ({ ...c, kind: 'catalog' })), ...imps];
}
function findPage(id) { return allPages().find(p => p.id === id); }

async function refreshData() {
  const [works, imports] = await Promise.all([DB.all('works'), DB.all('imports')]);
  G.urls.forEach(u => URL.revokeObjectURL(u)); G.urls.clear();
  G.works = new Map(works.map(w => [w.id, w]));
  G.imports = imports.sort((a, b) => (b.created || 0) - (a.created || 0));
}

const emCurso = (p) => { const w = G.works.get(p.id); return !!w && !w.done; };
// Páginas de um livro: primeiro as pinturas em curso (a mais recente à frente), depois as outras pela ordem do livro.
function paginasDe(cat, nivel = 0) {
  const ps = allPages().filter(p => p.cat === cat && (!nivel || p.level === nivel));
  const quando = (p) => (emCurso(p) ? G.works.get(p.id).updated : 0);
  return ps.map((p, i) => [p, i]).sort((a, b) => quando(b[0]) - quando(a[0]) || a[1] - b[1]).map(x => x[0]);
}
const livros = () => [...CATEGORIES, ...(G.imports.length ? ['Importadas'] : [])];

function imagemDe(p) {
  if (G.urls.has(p.id)) return G.urls.get(p.id);
  const t = G.works.get(p.id)?.thumb || (p.kind === 'import' && G.imports.find(i => i.id === p.id)?.thumb);
  if (!t) return p.file || svgURL(p.svg());
  const u = URL.createObjectURL(fromStored(t));
  G.urls.set(p.id, u);
  return u;
}
function haQuanto(t) {
  const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const n = Math.round((dia(new Date()) - dia(new Date(t))) / 864e5);
  if (n <= 0) return 'hoje';
  if (n === 1) return 'ontem';
  if (n < 7) return `há ${n} dias`;
  return 'a ' + new Date(t).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });
}
function legenda(p) {
  const w = G.works.get(p.id), partes = [];
  if (p.level) partes.push(LEVELS[p.level - 1]);
  if (w?.done) partes.push('terminada ' + haQuanto(w.done)); else if (w) partes.push('pintada ' + haQuanto(w.updated));
  const t = partes.join(', ');
  return t ? t[0].toUpperCase() + t.slice(1) : 'Página importada';
}

function escolherLivroInicial() {
  if (livros().includes(G.livro)) return;
  const ult = [...G.works.values()].filter(w => !w.done).sort((a, b) => b.updated - a.updated)[0];
  G.livro = (ult && findPage(ult.id)?.cat) || CATEGORIES[0];
}

function renderEstante() {
  const el = $('#estante'), x = el.scrollLeft;
  el.style.setProperty('--n', livros().length);
  el.innerHTML = livros().map(c => {
    const [pano, capa] = LIVROS[c] || ['#4a4640', null];
    const ps = allPages().filter(p => p.cat === c), curso = ps.some(emCurso);
    const fora = G.nivel && !ps.some(p => p.level === G.nivel);
    return `<button class="livro ${c === G.livro ? 'aberto' : ''} ${fora ? 'fora' : ''}" data-livro="${c}" style="--pano:${pano}" aria-pressed="${c === G.livro}" aria-label="${c}${curso ? ', com pintura em curso' : ''}">
      ${capa ? `<img class="capa" src="imagens/capa-${capa}.webp" alt="">` : ''}<span class="lombada">${c}</span>${curso ? '<i class="marca"></i>' : ''}</button>`;
  }).join('');
  el.scrollLeft = x;
  // No telemóvel a estante desliza: o livro aberto fica sempre à vista.
  const a = el.querySelector('.aberto');
  if (a && (a.offsetLeft < el.scrollLeft || a.offsetLeft + a.offsetWidth / 2 > el.scrollLeft + el.clientWidth)) el.scrollLeft = a.offsetLeft - el.clientWidth / 3;
}
function renderNiveis() {
  $('#niveis').innerHTML = LEVELS.map((n, i) => `<button class="fitan" data-nivel="${i + 1}" style="--f:${FITAS[i]}" aria-pressed="${G.nivel === i + 1}">${n}</button>`).join('')
    + '<button class="fitan idx" id="indiceBtn">Ver todas</button>';
}
const ICONE_APAGAR = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/></svg>';
function htmlPagina(p, lado) {
  if (!p) return `<article class="pag ${lado}">${lado === 'esq' ? '<p class="vazia">Este livro ainda não tem páginas.</p>' : ''}</article>`;
  const w = G.works.get(p.id), curso = emCurso(p);
  const cor = w?.usos ? Object.keys(w.usos).sort((a, b) => w.usos[b] - w.usos[a])[0] : null;
  return `<article class="pag ${lado}">
    <button class="obra" data-abrir="${esc(p.id)}" aria-label="Abrir ${esc(p.name)}"><img src="${imagemDe(p)}" alt=""></button>
    <h2>${esc(p.name)}</h2><p>${legenda(p)}</p>
    ${w || p.kind === 'import' ? `<button class="apagar" data-del="${esc(p.id)}" aria-label="Apagar ${esc(p.name)}">${ICONE_APAGAR}</button>` : ''}
    ${curso ? `<button class="cta lp" data-abrir="${esc(p.id)}" aria-label="Continuar a pintar ${esc(p.name)}">${O.svgLapisDeitado(cor && O.luminancia(cor) < 0.5 ? cor : '#6e3540', 300, 'd', 'Continuar a pintar', 44)}</button>`
      : `<button class="cta txt" data-abrir="${esc(p.id)}">${w ? 'Ver ou retocar' : 'Começar esta página'}</button>`}
  </article>`;
}
const CANTO = '<svg viewBox="0 0 76 76" aria-hidden="true"><path d="M72 6V72H6Z" fill="#3b2a0c" fill-opacity=".13"/><path d="M72 6Q28 6 13 13Q6 28 6 72Q24 40 72 6Z" fill="#efe8d8"/><path d="M72 6Q28 6 13 13Q6 28 6 72Q14 30 72 6Z" fill="#fffefb"/><path class="linha" d="M46 55H61M55 49l6 6-6 6"/></svg>';
const seta = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="linha" d="${d}"/></svg>`;
const SETAS = { inicio: seta('M5 5v14M20 12H9M14 7l-5 5 5 5'), ant: seta('M19 12H5M11 6l-6 6 6 6'), seg: seta('M5 12h14M13 6l6 6-6 6'), fim: seta('M19 5v14M4 12h11M10 7l5 5-5 5') };
const passo = () => (document.body.dataset.forma === 'bolso' ? 1 : 2);
function renderLivro() {
  let ps = paginasDe(G.livro, G.nivel);
  if (G.pos >= ps.length) G.pos = 0;
  G.pos -= G.pos % passo();
  const el = $('#livro');
  el.style.setProperty('--pano', (LIVROS[G.livro] || ['#4a4640'])[0]);
  el.setAttribute('aria-label', 'Livro ' + G.livro);
  const mais = G.pos + passo() < ps.length;
  const folio = `${Math.floor(G.pos / passo()) + 1} de ${Math.ceil(ps.length / passo())}`;
  el.classList.toggle('meio', G.pos > 0);
  el.innerHTML = htmlPagina(ps[G.pos], 'esq') + htmlPagina(ps[G.pos + 1], 'dir')
    + (ps.length > passo() ? `<span class="folio">${folio}</span>` : '')
    + (G.pos > 0 ? `<button class="virar ant" data-virar="-1" aria-label="Página anterior">${CANTO}</button>` : '')
    + (mais ? `<button class="virar seg" data-virar="1" aria-label="Página seguinte">${CANTO}</button>` : '');
  const salto = (v, nome, seta, ativo) => `<button class="fitan" data-virar="${v}" aria-label="${nome}" ${ativo ? '' : 'disabled'}>${seta}</button>`;
  $('#saltos').innerHTML = ps.length <= passo() ? '' : salto('inicio', 'Primeira página', SETAS.inicio + '<span>Primeira</span>', G.pos > 0)
    + salto(-1, 'Página anterior', SETAS.ant, G.pos > 0) + `<span class="conta">${folio}</span>` + salto(1, 'Página seguinte', SETAS.seg, mais)
    + salto('fim', 'Última página', '<span>Última</span>' + SETAS.fim, mais);
  renderIndice(ps);
}
function renderIndice(ps) {
  $('#indice').classList.toggle('on', G.indice);
  if (!G.indice && document.body.dataset.forma === 'deitado') { $('#indice').innerHTML = ''; return; }
  $('#indice').innerHTML = `<header><h2>${G.livro}${G.nivel ? `, ${LEVELS[G.nivel - 1].toLowerCase()}` : ''}</h2><button data-fechar>Fechar</button></header>
    <div class="folhas">${ps.map(p => `<button class="solta" data-abrir="${esc(p.id)}"><img loading="lazy" alt="" src="${imagemDe(p)}">${emCurso(p) ? '<i class="marca"></i>' : ''}<b>${esc(p.name)}</b><small>${legenda(p)}</small></button>`).join('')}</div>`;
}
function renderGaleria() { escolherLivroInicial(); renderEstante(); renderNiveis(); renderLivro(); }

function mostrar(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('active', s.id === id);
}
async function showGallery() {
  await refreshData();
  G.pos = 0; G.indice = false;
  renderGaleria();
  mostrar('gallery');
}
function abrirLivro(c) {
  G.livro = c; G.pos = 0; LS.set('livro', c);
  if (G.nivel && !paginasDe(c, G.nivel).length) G.nivel = 0;
  renderGaleria();
}

$('#estante').addEventListener('click', (e) => { const c = e.target.closest('[data-livro]')?.dataset.livro; if (c) abrirLivro(c); });
$('#niveis').addEventListener('click', (e) => {
  if (e.target.closest('#indiceBtn')) { G.indice = true; renderLivro(); return; }
  const n = +(e.target.closest('[data-nivel]')?.dataset.nivel || 0);
  if (!n) return;
  G.nivel = G.nivel === n ? 0 : n; G.pos = 0;
  // Se o livro aberto não tem este nível, abre o primeiro que tenha.
  if (G.nivel && !paginasDe(G.livro, G.nivel).length) { G.livro = livros().find(c => paginasDe(c, G.nivel).length) || G.livro; LS.set('livro', G.livro); }
  renderGaleria();
});
async function apagar(id) {
  const page = findPage(id), temPintura = G.works.has(id);
  if (page.kind === 'import') {
    if (!await confirmDialog('Apagar página importada?', `“${esc(page.name)}” ${temPintura ? 'e a pintura feita nela serão apagadas' : 'será apagada'}.`, 'Apagar')) return;
    await DB.del('imports', id); await DB.del('works', id);
  } else {
    if (!await confirmDialog('Apagar pintura?', `A pintura de “${esc(page.name)}” será apagada. A página continua no livro.`, 'Apagar')) return;
    await DB.del('works', id);
  }
  await refreshData(); renderGaleria();
}
$('#gallery').addEventListener('click', (e) => {
  const d = (k) => e.target.closest(`[data-${k}]`)?.dataset[k];
  if (d('del')) return apagar(d('del'));
  if (d('abrir')) return openPage(findPage(d('abrir')));
  if (d('fechar') != null) { G.indice = false; renderLivro(); return; }
  if (d('virar')) {
    const para = d('virar'), antes = G.pos, ultima = Math.floor((paginasDe(G.livro, G.nivel).length - 1) / passo()) * passo();
    G.pos = para === 'inicio' ? 0 : para === 'fim' ? ultima : Math.min(ultima, Math.max(0, antes + para * passo()));
    const v = G.pos - antes;
    if (!v) return;
    renderLivro();
    const f = document.createElement('i'); f.className = 'vira' + (v < 0 ? ' ant' : '');
    f.addEventListener('animationend', () => f.remove());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('#livro').append(f);
  }
});

// ============================================================
// Conversão de imagens em contornos
// ============================================================
function toLineArt(ctx, w, h, levels) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data, n = w * h;
  const lum = new Uint8Array(n);
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    const a = d[i + 3] / 255;
    const l = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    lum[j] = l * a + 255 * (1 - a);
  }
  let white = 255;
  if (levels) {
    // Página fotografada ou digitalizada: o papel é a maioria dos pixels, por isso o percentil 70 dá o "branco".
    const hist = new Uint32Array(256);
    for (let j = 0; j < n; j++) hist[lum[j]]++;
    let acc = 0, target = n * 0.7;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) { white = Math.max(120, v); break; } }
  }
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    const v = Math.min(255, lum[j] * 255 / white);
    const a = v >= 235 ? 0 : Math.min(255, Math.round((235 - v) * 255 / 175));
    d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
}

async function catalogLineCanvas(page) {
  const img = page.file ? await loadImage(page.file) : await blobToImage(new Blob([page.svg()], { type: 'image/svg+xml' }));
  const c = mkCanvas(MAX_SIDE, MAX_SIDE), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, MAX_SIDE, MAX_SIDE);
  ctx.drawImage(img, 0, 0, MAX_SIDE, MAX_SIDE);
  toLineArt(ctx, MAX_SIDE, MAX_SIDE, false);
  return c;
}

// Grão do lápis: só se vê por cima da cor, porque é branco sobre papel branco. Não altera a pintura guardada.
const GRAO = new Image(); GRAO.src = 'imagens/grao.png';
function pintarGrao(ctx, w, h, escala) {
  if (!E.grao || !GRAO.complete || !GRAO.naturalWidth) return;
  const p = ctx.createPattern(GRAO, 'repeat');
  p.setTransform(new DOMMatrix().scale(1024 / GRAO.naturalWidth * escala));
  ctx.fillStyle = p; ctx.fillRect(0, 0, w, h);
}

function thumbFrom(line, color, size = 800) {
  const s = size / Math.max(line.width, line.height);
  const w = Math.round(line.width * s), h = Math.round(line.height * s);
  const c = mkCanvas(size, size), ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  const x = (size - w) / 2, y = (size - h) / 2;
  if (color) { ctx.drawImage(color, x, y, w, h); pintarGrao(ctx, size, size, s); }
  ctx.drawImage(line, x, y, w, h);
  return c;
}

// ============================================================
// Importar imagens e PDFs
// ============================================================
async function saveImport(srcCanvas, name) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  toLineArt(ctx, w, h, true);
  const line = await canvasToBlob(srcCanvas, 'image/png');
  const thumb = await canvasToBlob(thumbFrom(srcCanvas, null), 'image/jpeg', 0.85);
  const id = 'imp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await DB.put('imports', { id, name, w, h, created: Date.now(), line: await toStored(line), thumb: await toStored(thumb) });
}

function fitCanvas(srcW, srcH) {
  const s = MAX_SIDE / Math.max(srcW, srcH);
  const w = Math.round(srcW * s), h = Math.round(srcH * s);
  const c = mkCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  return { c, ctx, w, h };
}

async function importImage(file) {
  const img = await blobToImage(file);
  const { c, ctx, w, h } = fitCanvas(img.naturalWidth, img.naturalHeight);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  await saveImport(c, file.name.replace(/\.[^.]+$/, ''));
}

let pdfjsP = null;
async function importPdf(file, progress) {
  pdfjsP ??= import('./vendor/pdf.min.mjs').then(m => {
    m.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
    return m;
  });
  const pdfjs = await pdfjsP;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const n = Math.min(doc.numPages, 60);
  const base = file.name.replace(/\.pdf$/i, '');
  for (let i = 1; i <= n; i++) {
    progress(i, n);
    const page = await doc.getPage(i);
    const v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: MAX_SIDE / Math.max(v1.width, v1.height) });
    const { c, ctx } = fitCanvas(vp.width, vp.height);
    await page.render({ canvasContext: ctx, viewport: vp, background: '#ffffff' }).promise;
    await saveImport(c, n > 1 ? `${base} · p.${i}` : base);
    page.cleanup();
  }
  try { await task.destroy(); } catch { }
  return n;
}

$('#importInput').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  let count = 0, failed = 0;
  for (const [k, f] of files.entries()) {
    try {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        count += await importPdf(f, (i, n) => toast(`A importar ${f.name}: página ${i} de ${n}…`, 0));
      } else {
        toast(`A importar ${k + 1} de ${files.length}…`, 0);
        await importImage(f); count++;
      }
    } catch (err) { console.error(err); failed++; }
  }
  hideToast();
  toast(failed ? `${count} importada(s), ${failed} falharam` : `${count} página(s) importada(s)`);
  await refreshData();
  if (count) { G.nivel = 0; abrirLivro('Importadas'); } else renderGaleria();
});

// ============================================================
// Editor
// ============================================================
const colorCanvas = $('#colorCanvas'), strokeCanvas = $('#strokeCanvas'), lineCanvas = $('#lineCanvas');
const colorCtx = colorCanvas.getContext('2d');
const strokeCtx = strokeCanvas.getContext('2d');
const lineCtx = lineCanvas.getContext('2d', { willReadFrequently: true });
const clipCanvas = mkCanvas(1, 1), clipCtx = clipCanvas.getContext('2d');
const vp = $('#viewport'), stage = $('#stage'), cursorEl = $('#cursor');

const PALETTES = {
  'Primavera': ['#F7C5CC', '#F49CAC', '#E8668A', '#FBD87F', '#F9B572', '#B5E0C4', '#7CC6A4', '#A7D3F2', '#6FA8DC', '#C3B1E1', '#9D84C9', '#FFF4D6'],
  'Outono': ['#7A2E1C', '#B5451B', '#D9822B', '#E8B04B', '#F2D492', '#8C7A3B', '#5E6B3A', '#3E4C2C', '#A0522D', '#6B3E26', '#C9A27E', '#EFE1C6'],
  'Oceano': ['#03045E', '#023E8A', '#0077B6', '#0096C7', '#00B4D8', '#48CAE4', '#90E0EF', '#CAF0F8', '#2A9D8F', '#76C893', '#B5E48C', '#E9F5DB'],
  'Vibrante': ['#E63946', '#F77F00', '#FCBF49', '#FFE066', '#8AC926', '#06D6A0', '#118AB2', '#3A86FF', '#8338EC', '#FF006E', '#FB5607', '#222222'],
  'Pastel': ['#FFD1DC', '#FFE5B4', '#FFFACD', '#D4F0C4', '#C1E7E3', '#C6DEF1', '#DBCDF0', '#F2C6DE', '#F9E2AE', '#E2CFC4', '#D0E6A5', '#FFFFFF'],
  'Neutros': ['#000000', '#2B2B2B', '#4D4D4D', '#737373', '#999999', '#BFBFBF', '#E0E0E0', '#FFFFFF', '#5C4033', '#8B6F47', '#C2B280', '#F5F0E6'],
};
// Nome gravado em cada lápis, pela ordem da paleta, e pano do estojo.
const NOMES = {
  'Primavera': ['Pétala', 'Flamingo', 'Peónia', 'Prímula', 'Alperce', 'Rebento', 'Hortelã', 'Céu', 'Miosótis', 'Lilás', 'Violeta', 'Nata'],
  'Outono': ['Castanha', 'Ferrugem', 'Abóbora', 'Ocre', 'Palha', 'Azeitona', 'Musgo', 'Pinhal', 'Canela', 'Tronco', 'Avelã', 'Aveia'],
  'Oceano': ['Abissal', 'Fundão', 'Atlântico', 'Maré', 'Lagoa', 'Turquesa', 'Espuma', 'Neblina', 'Alga', 'Sargaço', 'Limo', 'Areal'],
  'Vibrante': ['Papoila', 'Tangerina', 'Girassol', 'Limão', 'Relva', 'Menta', 'Petróleo', 'Anil', 'Ametista', 'Fúcsia', 'Lava', 'Carvão'],
  'Pastel': ['Algodão', 'Pêssego', 'Baunilha', 'Pistácio', 'Água', 'Nuvem', 'Glicínia', 'Rosa-chá', 'Creme', 'Linho', 'Pera', 'Branco'],
  'Neutros': ['Negro', 'Grafite', 'Ardósia', 'Chumbo', 'Cinza', 'Prata', 'Névoa', 'Branco', 'Cacau', 'Camelo', 'Junco', 'Marfim'],
};
const PANOS = { 'Primavera': '#7d5560', 'Outono': '#6b4a3a', 'Oceano': '#3a4c5e', 'Vibrante': '#35332f', 'Pastel': '#6d627a', 'Neutros': '#5d564c' };
function nomeCor(hex) {
  for (const p of [E.palette, ...Object.keys(PALETTES)]) { const i = PALETTES[p].findIndex(c => c.toUpperCase() === hex); if (i >= 0) return NOMES[p][i]; }
  return 'Livre';
}

const E = {
  page: null, W: 0, H: 0, barrier: null, visited: null,
  view: { s: 1, tx: 0, ty: 0, fit: 1 },
  tool: LS.get('tool', 'fill'), prevTool: 'fill',
  color: LS.get('color', '#E8668A'), size: LS.get('size', 24), opacity: LS.get('opacity', 100), clip: LS.get('clip', true),
  palette: LS.get('palette', 'Primavera'), recent: LS.get('recent', []),
  undo: [], redo: [], undoBytes: 0,
  usos: {}, done: null, grao: LS.get('grao', true),   // usos: quantas vezes cada cor foi aplicada nesta página
  dirty: false, saveTimer: null, saving: null, penSeen: false,
};

// ---------- Vista (zoom e deslocação) ----------
function applyView() {
  const { s, tx, ty } = E.view;
  stage.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  $('#fitBtn').setAttribute('aria-pressed', String(s > E.view.fit * 1.05));
  renderAmostra();
}
function fitView() {
  const r = $('#area').getBoundingClientRect();   // zona livre entre os objetos da mesa
  const s = Math.min(r.width / E.W, r.height / E.H);
  E.view = { s, fit: s, tx: r.left + (r.width - E.W * s) / 2, ty: r.top + (r.height - E.H * s) / 2 };
  applyView();
}
function alternarZoom() {
  if (E.view.s > E.view.fit * 1.05) return fitView();
  const r = $('#area').getBoundingClientRect();
  zoomAt(r.left + r.width / 2, r.top + r.height / 2, E.view.fit * 2.2);
}
function zoomAt(px, py, newS) {
  const v = E.view;
  newS = clamp(newS, v.fit * 0.6, Math.max(v.fit * 12, 3));
  const wx = (px - v.tx) / v.s, wy = (py - v.ty) / v.s;
  v.s = newS; v.tx = px - wx * newS; v.ty = py - wy * newS;
  applyView();
}
let vpRect = null;
const local = (e) => ({ x: e.clientX - vpRect.left, y: e.clientY - vpRect.top });
const toWorld = (p) => ({ x: (p.x - E.view.tx) / E.view.s, y: (p.y - E.view.ty) / E.view.s });

// ---------- Abrir página ----------
async function openPage(page) {
  if (!page) return;
  mostrar('editor');
  $('#eTitle').textContent = page.name;
  $('#busy').hidden = false;
  stage.style.visibility = 'hidden';
  await sleep(30);
  try {
    let line;
    if (page.kind === 'catalog') line = await catalogLineCanvas(page);
    else {
      const imp = await DB.get('imports', page.id);
      const img = await blobToImage(fromStored(imp.line));
      line = mkCanvas(img.naturalWidth, img.naturalHeight);
      line.getContext('2d').drawImage(img, 0, 0);
    }
    const W = line.width, H = line.height;
    E.page = page; E.W = W; E.H = H;
    for (const c of [colorCanvas, strokeCanvas, lineCanvas, clipCanvas]) { c.width = W; c.height = H; }
    stage.style.width = W + 'px'; stage.style.height = H + 'px';
    lineCtx.clearRect(0, 0, W, H);
    lineCtx.drawImage(line, 0, 0);
    const ld = lineCtx.getImageData(0, 0, W, H).data;
    E.barrier = new Uint8Array(W * H);
    for (let i = 0, j = 3; i < W * H; i++, j += 4) E.barrier[i] = ld[j] > 100 ? 1 : 0;
    E.visited = new Uint8Array(W * H);
    colorCtx.clearRect(0, 0, W, H);
    const work = await DB.get('works', page.id);
    if (work?.color) colorCtx.drawImage(await blobToImage(fromStored(work.color)), 0, 0);
    E.undo = []; E.redo = []; E.undoBytes = 0; E.dirty = false;
    E.done = work?.done || null;
    E.usos = work?.usos ? { ...work.usos } : work?.color ? estimarUsos() : {};
    renderSwatches();
    for (const k of Object.keys(REG)) renderRegua(k);
    updateUndoButtons();
    fitView();
  } catch (err) {
    console.error(err);
    toast('Não foi possível abrir esta página');
    await showGallery();
  } finally {
    $('#busy').hidden = true;
    stage.style.visibility = '';
  }
}

// Pinturas guardadas antes de se contarem os usos: estima-os pela área de cada cor.
function estimarUsos() {
  const c = mkCanvas(96, 96), ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(colorCanvas, 0, 0, 96, 96);
  const d = ctx.getImageData(0, 0, 96, 96).data, n = {};
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 250) { const h = rgbToHex(d[i], d[i + 1], d[i + 2]).toUpperCase(); n[h] = (n[h] || 0) + 1; }
  return Object.fromEntries(Object.entries(n).filter(([, v]) => v > 40).map(([h, v]) => [h, Math.ceil(v / 200)]));
}
function contarUso(cor, n) {
  if (!cor) return;
  E.usos[cor] = Math.max(0, (E.usos[cor] || 0) + n);
  if (!E.usos[cor]) delete E.usos[cor];
  gastarLapis();
}

// ---------- Desfazer ----------
const UNDO_BUDGET = 220 * 1024 * 1024;
function pushUndo(x, y, before, after, cor = null) {
  E.undo.push({ x, y, before, after, cor });
  contarUso(cor, 1);
  E.undoBytes += before.data.length * 2;
  for (const r of E.redo) E.undoBytes -= r.before.data.length * 2;
  E.redo = [];
  while (E.undoBytes > UNDO_BUDGET && E.undo.length > 1) { const u = E.undo.shift(); E.undoBytes -= u.before.data.length * 2; }
  updateUndoButtons();
}
function undo() {
  const u = E.undo.pop(); if (!u) return;
  colorCtx.putImageData(u.before, u.x, u.y); E.redo.push(u); contarUso(u.cor, -1); markDirty(); updateUndoButtons();
}
function redo() {
  const u = E.redo.pop(); if (!u) return;
  colorCtx.putImageData(u.after, u.x, u.y); E.undo.push(u); contarUso(u.cor, 1); markDirty(); updateUndoButtons();
}
function updateUndoButtons() { $('#undoBtn').disabled = !E.undo.length; $('#redoBtn').disabled = !E.redo.length; }

// ---------- Regiões (para balde e "dentro das linhas") ----------
function region(fx, fy) {
  const { W, H, barrier, visited } = E;
  let x = Math.floor(fx), y = Math.floor(fy);
  if (x < 0 || y < 0 || x >= W || y >= H) return null;
  if (barrier[y * W + x]) {
    // Tocou numa linha: procura a área livre mais próxima.
    let found = false;
    for (let r = 1; r <= 6 && !found; r++) for (let dy = -r; dy <= r && !found; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && !barrier[ny * W + nx]) { x = nx; y = ny; found = true; break; }
    }
    if (!found) return null;
  }
  visited.fill(0);
  let minX = x, maxX = x, minY = y, maxY = y;
  const stack = [x, y];
  while (stack.length) {
    const cy = stack.pop(); let cx = stack.pop();
    const row = cy * W;
    if (visited[row + cx] || barrier[row + cx]) continue;
    while (cx > 0 && !visited[row + cx - 1] && !barrier[row + cx - 1]) cx--;
    let up = false, down = false;
    if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
    if (cx < minX) minX = cx;
    for (; cx < W && !visited[row + cx] && !barrier[row + cx]; cx++) {
      visited[row + cx] = 1;
      if (cy > 0) { const a = row - W + cx; const free = !visited[a] && !barrier[a]; if (free && !up) { stack.push(cx, cy - 1); up = true; } else if (!free) up = false; }
      if (cy < H - 1) { const b = row + W + cx; const free = !visited[b] && !barrier[b]; if (free && !down) { stack.push(cx, cy + 1); down = true; } else if (!free) down = false; }
    }
    if (cx - 1 > maxX) maxX = cx - 1;
  }
  // Alarga a região 3 px para dentro das linhas, para não ficar uma orla branca.
  const D = 3;
  const x0 = Math.max(0, minX - D), y0 = Math.max(0, minY - D), x1 = Math.min(W - 1, maxX + D), y1 = Math.min(H - 1, maxY + D);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const m = new Uint8Array(bw * bh), tmp = new Uint8Array(bw * bh);
  for (let yy = 0; yy < bh; yy++) { const src = (y0 + yy) * W + x0, dst = yy * bw; for (let xx = 0; xx < bw; xx++) m[dst + xx] = visited[src + xx]; }
  for (let yy = 0; yy < bh; yy++) {
    const o = yy * bw; let last = -1e9;
    for (let xx = 0; xx < bw; xx++) { if (m[o + xx]) last = xx; if (xx - last <= D) tmp[o + xx] = 1; }
    last = 1e9;
    for (let xx = bw - 1; xx >= 0; xx--) { if (m[o + xx]) last = xx; if (last - xx <= D) tmp[o + xx] = 1; }
  }
  const out = new Uint8Array(bw * bh);
  for (let xx = 0; xx < bw; xx++) {
    let last = -1e9;
    for (let yy = 0; yy < bh; yy++) { if (tmp[yy * bw + xx]) last = yy; if (yy - last <= D) out[yy * bw + xx] = 1; }
    last = 1e9;
    for (let yy = bh - 1; yy >= 0; yy--) { if (tmp[yy * bw + xx]) last = yy; if (last - yy <= D) out[yy * bw + xx] = 1; }
  }
  for (let yy = 0; yy < bh; yy++) {
    const g = (y0 + yy) * W + x0, o = yy * bw;
    for (let xx = 0; xx < bw; xx++) out[o + xx] = m[o + xx] || (out[o + xx] && barrier[g + xx]) ? 1 : 0;
  }
  return { x0, y0, bw, bh, mask: out };
}

// ---------- Balde ----------
function doFill(p) {
  const reg = region(p.x, p.y);
  if (!reg) return;
  const { x0, y0, bw, bh, mask } = reg;
  const img = colorCtx.getImageData(x0, y0, bw, bh);
  const before = new ImageData(new Uint8ClampedArray(img.data), bw, bh);
  const d = img.data;
  const [r, g, b] = hexToRgb(E.color);
  const a = E.opacity / 100;
  for (let i = 0, j = 0; i < mask.length; i++, j += 4) {
    if (!mask[i]) continue;
    if (a >= 1) { d[j] = r; d[j + 1] = g; d[j + 2] = b; d[j + 3] = 255; continue; }
    const da = d[j + 3] / 255, oa = a + da * (1 - a);
    d[j] = (r * a + d[j] * da * (1 - a)) / oa;
    d[j + 1] = (g * a + d[j + 1] * da * (1 - a)) / oa;
    d[j + 2] = (b * a + d[j + 2] * da * (1 - a)) / oa;
    d[j + 3] = oa * 255;
  }
  colorCtx.putImageData(img, x0, y0);
  pushUndo(x0, y0, before, img, E.color);
  rememberColor(E.color);
  markDirty();
}

// ---------- Conta-gotas ----------
function pickColor(p) {
  const x = clamp(Math.floor(p.x), 0, E.W - 1), y = clamp(Math.floor(p.y), 0, E.H - 1);
  const d = colorCtx.getImageData(x, y, 1, 1).data;
  setColor(d[3] < 16 ? '#FFFFFF' : rgbToHex(d[0], d[1], d[2]).toUpperCase());
  setTool(E.prevTool === 'picker' ? 'brush' : E.prevTool);
}

// ---------- Pincel e borracha ----------
const S = { active: false, last: null, box: null, clip: false };
function strokeWidth(e) {
  if (e.pointerType === 'pen') return E.size * (0.18 + 0.82 * Math.pow(e.pressure || 0.5, 0.9));
  return E.size;
}
function grow(box, x, y, r) {
  if (!box) return { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
  box.x0 = Math.min(box.x0, x - r); box.y0 = Math.min(box.y0, y - r); box.x1 = Math.max(box.x1, x + r); box.y1 = Math.max(box.y1, y + r);
  return box;
}
function intBox(b, pad = 2) {
  const x0 = clamp(Math.floor(b.x0) - pad, 0, E.W), y0 = clamp(Math.floor(b.y0) - pad, 0, E.H);
  const x1 = clamp(Math.ceil(b.x1) + pad, 0, E.W), y1 = clamp(Math.ceil(b.y1) + pad, 0, E.H);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function stamp(x, y, w) {
  strokeCtx.beginPath(); strokeCtx.arc(x, y, Math.max(0.6, w / 2), 0, Math.PI * 2); strokeCtx.fill();
}
function strokeStart(e, p) {
  S.active = true; S.box = null;
  S.clip = false;
  if (E.clip) {
    const reg = region(p.x, p.y);
    if (reg) {
      clipCtx.clearRect(0, 0, E.W, E.H);
      const img = new ImageData(reg.bw, reg.bh);
      for (let i = 0, j = 3; i < reg.mask.length; i++, j += 4) img.data[j] = reg.mask[i] ? 255 : 0;
      clipCtx.putImageData(img, reg.x0, reg.y0);
      S.clip = true;
    }
  }
  strokeCtx.fillStyle = E.tool === 'eraser' ? '#ffffff' : E.color;
  strokeCanvas.style.opacity = E.opacity / 100;
  const w = strokeWidth(e);
  S.last = { x: p.x, y: p.y, w };
  stamp(p.x, p.y, w);
  const seg = grow(null, p.x, p.y, w / 2);
  S.box = grow(S.box, p.x, p.y, w / 2);
  applyClip(seg);
}
function strokeMove(e) {
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  const list = evs.length ? evs : [e];
  let seg = null;
  for (const ev of list) {
    const p = toWorld(local(ev));
    const w = strokeWidth(ev);
    const L = S.last;
    const dist = Math.hypot(p.x - L.x, p.y - L.y);
    const step = Math.max(0.8, Math.min(L.w, w) * 0.12);
    const n = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      stamp(L.x + (p.x - L.x) * t, L.y + (p.y - L.y) * t, L.w + (w - L.w) * t);
    }
    seg = grow(seg, L.x, L.y, Math.max(L.w, w) / 2); seg = grow(seg, p.x, p.y, Math.max(L.w, w) / 2);
    S.last = { x: p.x, y: p.y, w };
  }
  if (seg) { S.box = grow(S.box, seg.x0, seg.y0, 0); S.box = grow(S.box, seg.x1, seg.y1, 0); applyClip(seg); }
}
function applyClip(seg) {
  if (!S.clip) return;
  const r = intBox(seg);
  if (!r.w || !r.h) return;
  strokeCtx.save();
  strokeCtx.beginPath(); strokeCtx.rect(r.x, r.y, r.w, r.h); strokeCtx.clip();
  strokeCtx.globalCompositeOperation = 'destination-in';
  strokeCtx.drawImage(clipCanvas, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
  strokeCtx.restore();
}
function strokeEnd(commit = true) {
  if (!S.active) return;
  S.active = false;
  const r = intBox(S.box);
  if (commit && r.w && r.h) {
    const before = colorCtx.getImageData(r.x, r.y, r.w, r.h);
    colorCtx.save();
    colorCtx.globalAlpha = E.opacity / 100;
    colorCtx.globalCompositeOperation = E.tool === 'eraser' ? 'destination-out' : 'source-over';
    colorCtx.drawImage(strokeCanvas, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
    colorCtx.restore();
    const after = colorCtx.getImageData(r.x, r.y, r.w, r.h);
    pushUndo(r.x, r.y, before, after, E.tool === 'eraser' ? null : E.color);
    if (E.tool !== 'eraser') rememberColor(E.color);
    markDirty();
  }
  strokeCtx.clearRect(0, 0, E.W, E.H);
}

// ---------- Ponteiros: Apple Pencil, dedos, rato ----------
const pts = new Map();
let action = null;   // { id, kind: 'stroke'|'tap', start, moved }
let gesture = null;  // { ids, c0, d0, view0, t0, maxMove, maxCount }
let ignoreTouches = false;

function touchList() { return [...pts.entries()].filter(([, p]) => p.type === 'touch'); }
function startGesture() {
  const t = touchList();
  if (!t.length) { gesture = null; return; }
  const c = centroid(t), d = spread(t, c);
  const prev = gesture;
  gesture = {
    ids: t.map(([id]) => id), c0: c, d0: d, view0: { ...E.view },
    t0: prev?.t0 ?? performance.now(), maxMove: prev?.maxMove ?? 0, maxCount: Math.max(prev?.maxCount ?? 0, t.length),
    start: prev?.start ?? new Map(t.map(([id, p]) => [id, { ...p }])),
  };
  for (const [id, p] of t) if (!gesture.start.has(id)) gesture.start.set(id, { ...p });
}
function centroid(t) { let x = 0, y = 0; for (const [, p] of t) { x += p.x; y += p.y; } return { x: x / t.length, y: y / t.length }; }
function spread(t, c) { if (t.length < 2) return 0; let s = 0; for (const [, p] of t) s += Math.hypot(p.x - c.x, p.y - c.y); return s / t.length; }
function updateGesture() {
  const t = touchList().filter(([id]) => gesture.ids.includes(id));
  if (!t.length) return;
  const c = centroid(t), d = spread(t, c);
  const g = gesture, v0 = g.view0;
  for (const [id, p] of t) { const s0 = g.start.get(id); if (s0) g.maxMove = Math.max(g.maxMove, Math.hypot(p.x - s0.x, p.y - s0.y)); }
  let s = v0.s;
  if (g.d0 > 0 && d > 0) s = clamp(v0.s * d / g.d0, v0.fit * 0.6, Math.max(v0.fit * 12, 3));
  const wx = (g.c0.x - v0.tx) / v0.s, wy = (g.c0.y - v0.ty) / v0.s;
  E.view.s = s; E.view.tx = c.x - wx * s; E.view.ty = c.y - wy * s;
  applyView();
}

function cancelAction() {
  if (!action) return;
  if (action.kind === 'stroke') strokeEnd(false);
  action = null;
}

function startAction(e, lp) {
  const p = toWorld(lp);
  if (E.tool === 'brush' || E.tool === 'eraser') {
    action = { id: e.pointerId, kind: 'stroke', type: e.pointerType };
    strokeStart(e, p);
  } else {
    action = { id: e.pointerId, kind: 'tap', start: lp, world: p, moved: false, type: e.pointerType };
  }
}

vp.addEventListener('pointerdown', (e) => {
  if (!E.page) return;
  e.preventDefault();
  vpRect = vp.getBoundingClientRect();
  const lp = local(e);
  try { vp.setPointerCapture(e.pointerId); } catch { }
  if (e.pointerType === 'pen') E.penSeen = true;
  pts.set(e.pointerId, { ...lp, type: e.pointerType });
  if (e.pointerType === 'touch') {
    const n = touchList().length;
    if (n >= 2) {
      if (action && action.type === 'touch') cancelAction();
      ignoreTouches = false;
      startGesture();
      return;
    }
    if (E.penSeen) { startGesture(); return; }  // com Pencil, o dedo só move a folha
    if (action) return;
  } else {
    hideCursor();
    if (action) return;
  }
  startAction(e, lp);
});

vp.addEventListener('pointermove', (e) => {
  if (!E.page) return;
  vpRect ??= vp.getBoundingClientRect();
  const lp = local(e);
  if ((e.pointerType === 'pen' || e.pointerType === 'mouse') && e.buttons === 0) { showCursor(lp); return; }
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, { ...lp, type: e.pointerType });
  if (gesture && gesture.ids.includes(e.pointerId)) { updateGesture(); return; }
  if (action && action.id === e.pointerId) {
    if (action.kind === 'stroke') strokeMove(e);
    else if (Math.hypot(lp.x - action.start.x, lp.y - action.start.y) > 12) action.moved = true;
    if (e.pointerType !== 'touch') showCursor(lp);
  }
});

function endPointer(e, cancelled) {
  if (!pts.has(e.pointerId)) return;
  pts.delete(e.pointerId);
  if (action && action.id === e.pointerId) {
    if (action.kind === 'stroke') strokeEnd(!cancelled);
    else if (!cancelled && !action.moved) {
      if (E.tool === 'fill') doFill(action.world);
      else if (E.tool === 'picker') pickColor(action.world);
    }
    action = null;
  }
  if (gesture && gesture.ids.includes(e.pointerId)) {
    const left = touchList().length;
    if (left === 0) {
      const g = gesture; gesture = null; ignoreTouches = false;
      if (g.maxCount === 2 && g.maxMove < 14 && performance.now() - g.t0 < 350) { undo(); toast('Desfeito', 900); }
    } else if (E.penSeen || left >= 2) startGesture();
    else { gesture = null; ignoreTouches = true; }
  }
}
vp.addEventListener('pointerup', (e) => endPointer(e, false));
vp.addEventListener('pointercancel', (e) => endPointer(e, true));
vp.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !pts.has(e.pointerId)) hideCursor(); });
vp.addEventListener('wheel', (e) => {
  if (!E.page) return;
  e.preventDefault();
  vpRect = vp.getBoundingClientRect();
  const lp = local(e);
  if (e.ctrlKey || e.metaKey) zoomAt(lp.x, lp.y, E.view.s * Math.exp(-e.deltaY * 0.01));
  else { E.view.tx -= e.deltaX; E.view.ty -= e.deltaY; applyView(); }
}, { passive: false });
['gesturestart', 'gesturechange', 'touchmove'].forEach(t => vp.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
document.addEventListener('dblclick', (e) => e.preventDefault());

function showCursor(lp) {
  if (E.tool !== 'brush' && E.tool !== 'eraser') { hideCursor(); return; }
  const d = Math.max(4, E.size * E.view.s);
  cursorEl.style.display = 'block';
  cursorEl.style.width = cursorEl.style.height = d + 'px';
  cursorEl.style.left = lp.x + 'px'; cursorEl.style.top = lp.y + 'px';
}
function hideCursor() { cursorEl.style.display = 'none'; }

// ---------- Gravação automática ----------
function markDirty() {
  E.dirty = true; E.done = null;
  clearTimeout(E.saveTimer);
  E.saveTimer = setTimeout(save, 1200);
}
async function save() {
  clearTimeout(E.saveTimer);
  if (E.saving) await E.saving;
  if (!E.dirty || !E.page) return;
  E.dirty = false;
  const page = E.page;
  E.saving = (async () => {
    try {
      const color = await canvasToBlob(colorCanvas, 'image/png');
      const thumb = await canvasToBlob(thumbFrom(lineCanvas, colorCanvas), 'image/jpeg', 0.85);
      await DB.put('works', { id: page.id, updated: Date.now(), usos: { ...E.usos }, done: E.done, color: await toStored(color), thumb: await toStored(thumb) });
    } catch (err) {
      console.error(err); E.dirty = true;
      toast('Não foi possível guardar');
    }
  })();
  await E.saving; E.saving = null;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
window.addEventListener('pagehide', () => save());

// ---------- Exportar ----------
function composite() {
  const c = mkCanvas(E.W, E.H), ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, E.W, E.H);
  ctx.drawImage(colorCanvas, 0, 0);
  pintarGrao(ctx, E.W, E.H, 1);
  ctx.drawImage(lineCanvas, 0, 0);
  return c;
}
function offerFile(file, title, text, isImage) {
  const url = URL.createObjectURL(file);
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  const card = openSheet(`<h2>${title}</h2><p>${text}</p>
    ${isImage ? `<img class="result" src="${url}" alt="">` : ''}
    <div class="row-end">
      <button class="btn" data-a="close">Fechar</button>
      <a class="btn" href="${url}" download="${file.name}">Descarregar</a>
      ${canShare ? '<button class="btn primary" data-a="share">Partilhar / Guardar</button>' : ''}
    </div>`);
  card.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') { closeSheet(); URL.revokeObjectURL(url); }
    if (a === 'share') {
      try { await navigator.share({ files: [file], title: file.name }); closeSheet(); }
      catch (err) { if (err.name !== 'AbortError') toast('Partilha indisponível aqui: use “Descarregar” ou o toque longo na imagem'); }
    }
  });
}
// ---------- Terminar ----------
const F = { file: null, url: null, prox: null };
const nomeFicheiro = (t) => t.replace(/[\\/:*?"<>|]+/g, '-');
const ICONE_GUARDAR = '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10.500l5 5 5-5M4 20h16"/></svg>';
const ICONE_PARTILHAR = '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 7.500L12 3l5 4.500M5 12v8h14v-8"/></svg>';
async function terminar() {
  if (!E.page) return;
  $('#busy').hidden = false;
  try {
    await save();
    // A data fica a do dia em que foi dada por terminada; só muda se voltar a ser pintada.
    if (!E.done) { E.done = Date.now(); E.dirty = true; const d = E.done; await save(); E.done = d; }
    const blob = await canvasToBlob(composite(), 'image/png');
    if (F.url) URL.revokeObjectURL(F.url);
    F.file = new File([blob], `${nomeFicheiro(E.page.name)}.png`, { type: 'image/png' });
    F.url = URL.createObjectURL(blob);
    await refreshData();
    renderFinal();
    mostrar('final');
    const s = $('#final'); s.classList.remove('anima'); void s.offsetWidth; s.classList.add('anima');
  } catch (err) { console.error(err); toast('Não foi possível preparar a imagem'); }
  finally { $('#busy').hidden = true; }
}
function renderFinal() {
  const p = E.page, d = new Date(E.done);
  $('#fImg').src = F.url; $('#fImg').alt = `${p.name}, terminada`;
  $('#fNome').textContent = p.name;
  const mes = d.toLocaleDateString('pt-PT', { month: 'short' }).replace('.', '');
  $('#fCarimbo').innerHTML = O.carimbo('Terminada em', `${d.getDate()} ${mes}`, d.getFullYear());
  $('#fCarimbo').setAttribute('aria-label', 'Terminada em ' + d.toLocaleDateString('pt-PT', { dateStyle: 'long' }));
  const cores = Object.keys(E.usos).sort((a, b) => E.usos[b] - E.usos[a]).slice(0, 7);
  $('#fLapis').innerHTML = cores.map((c, i) => `<div style="translate:${[0, 2.2, -.8, 3, 1, 2.6, .2][i]}rem 0;rotate:${[-2, 1.5, -1, 2, -2.5, 1, -1.5][i]}deg">${O.svgLapisDeitado(c, 300, 'e', nomeCor(c), 78)}</div>`).join('');
  const partilha = !!(navigator.canShare && navigator.canShare({ files: [F.file] }));
  $('#fShare').hidden = !partilha;
  $('#fShare').innerHTML = ICONE_PARTILHAR + 'Guardar ou partilhar';
  $('#fDown').innerHTML = ICONE_GUARDAR + (partilha ? 'Descarregar' : 'Guardar imagem');
  $('#fDown').classList.toggle('sec', partilha);
  $('#fDown').href = F.url; $('#fDown').download = F.file.name;
  F.prox = paginasDe(p.cat).find(q => q.id !== p.id && !G.works.get(q.id)?.done) || null;
  $('#fNext').style.setProperty('--pano', (LIVROS[p.cat] || ['#4a4640'])[0]);
  $('#fNext').innerHTML = F.prox ? `<button aria-label="Próxima página: ${esc(F.prox.name)}"><img src="${imagemDe(F.prox)}" alt=""><small>Próxima página</small><b>${esc(F.prox.name)}</b><span>Abrir <svg viewBox="0 0 24 24"><path d="M4 12h15M13 5l7 7-7 7"/></svg></span></button>` : '';
}
$('#doneBtn').addEventListener('click', terminar);
$('#fBack').addEventListener('click', () => { mostrar('editor'); fitView(); });
$('#fShelf').addEventListener('click', async () => { E.page = null; await showGallery(); });
$('#fNext').addEventListener('click', (e) => { if (e.target.closest('button') && F.prox) { E.page = null; openPage(F.prox); } });
$('#fShare').addEventListener('click', async () => {
  try { await navigator.share({ files: [F.file], title: E.page.name }); }
  catch (err) { if (err.name !== 'AbortError') toast('Partilha indisponível aqui: use “Descarregar” ou o toque longo na imagem'); }
});

// ---------- Controlos ----------
const REG = { size: { min: 2, max: 160, txt: (v) => v }, opacity: { min: 5, max: 100, txt: (v) => v + '%' } };
function setTool(t) {
  if (t !== E.tool) E.prevTool = E.tool;
  E.tool = t; LS.set('tool', t);
  document.querySelectorAll('.tool').forEach(b => { b.classList.toggle('on', b.dataset.tool === t); b.setAttribute('aria-pressed', String(b.dataset.tool === t)); });
  if (t !== 'brush' && t !== 'eraser') hideCursor();
}
function setColor(c) {
  E.color = c.toUpperCase(); LS.set('color', E.color);
  document.body.style.setProperty('--cor', E.color);
  $('#colorInput').value = E.color.toLowerCase();
  $('.tool[data-tool="brush"]').innerHTML = O.svgLapisFerramenta(E.color);
  document.querySelectorAll('#swatches .lap').forEach(s => { const on = s.dataset.c === E.color; s.classList.toggle('on', on); s.setAttribute('aria-pressed', String(on)); });
  $('#livre').classList.toggle('on', !PALETTES[E.palette].some(x => x.toUpperCase() === E.color));
  if (E.tool === 'eraser' || E.tool === 'picker') setTool(E.prevTool === 'eraser' || E.prevTool === 'picker' ? 'fill' : E.prevTool);
}
function rememberColor(c) {
  E.recent = [c, ...E.recent.filter(x => x !== c)].slice(0, 8);
  LS.set('recent', E.recent);
  renderRecent();
}
// Quanto mais a cor foi usada nesta página, mais curto e rombo está o lápis.
const gasto = (c) => Math.min(2.6, (E.usos[c.toUpperCase()] || 0) * 0.2);
function gastarLapis() {
  document.querySelectorAll('#swatches .lap').forEach(b => {
    const g = gasto(b.dataset.c), romba = g > 1;
    b.style.top = g + 'rem';
    if (b.dataset.romba !== String(romba)) { b.dataset.romba = romba; b.innerHTML = O.svgLapis(b.dataset.c, 240, { nome: b.getAttribute('aria-label'), romba }); }
  });
}
function renderSwatches(entra = false) {
  $('#swatches').innerHTML = PALETTES[E.palette].map((c, i) => `<button class="lap" data-c="${c.toUpperCase()}" aria-label="${NOMES[E.palette][i]}"></button>`).join('');
  $('#paletteName').textContent = E.palette;
  $('#estojo').style.setProperty('--pano', PANOS[E.palette]);
  gastarLapis(); setColorMarks();
  if (entra) { const l = $('#lapis'); l.classList.remove('entra'); void l.offsetWidth; l.classList.add('entra'); }
}
function setColorMarks() { const t = E.tool; setColor(E.color); if (E.tool !== t) setTool(t); }
function renderRecent() {
  $('#recent').innerHTML = E.recent.filter(c => c !== E.color).slice(0, 3).map(c => `<button data-c="${c}" aria-label="Cor recente: ${nomeCor(c)}">${O.svgLapisDeitado(c, 170, 'e', nomeCor(c), 76)}</button>`).join('');
}
function renderAmostra() {
  const i = $('#fitBtn .amostra i'); if (!i) return;
  const d = Math.max(2, E.size * E.view.s) + 'px';
  i.style.width = i.style.height = d; i.style.opacity = E.opacity / 100;
}
function renderRegua(k) {
  const el = $('#' + k), r = REG[k], v = E[k], c = el.querySelector('.cursor'), p = (v - r.min) / (r.max - r.min);
  el.setAttribute('aria-valuemin', r.min); el.setAttribute('aria-valuemax', r.max); el.setAttribute('aria-valuenow', v);
  const g = el.querySelector('.grad'), deitada = document.body.dataset.forma !== 'deitado';
  g.innerHTML = O.graduacao(deitada);
  c.style.left = deitada ? g.offsetLeft + p * g.offsetWidth + 'px' : '';
  c.style.top = deitada ? '' : g.offsetTop + (1 - p) * g.offsetHeight + 'px';
  c.textContent = r.txt(v);
  renderAmostra();
}
for (const k of Object.keys(REG)) {
  const el = $('#' + k), r = REG[k];
  const por = (v) => { E[k] = Math.round(clamp(v, r.min, r.max)); LS.set(k, E[k]); renderRegua(k); };
  const mover = (e) => {
    const g = el.querySelector('.grad').getBoundingClientRect();
    const p = document.body.dataset.forma !== 'deitado' ? (e.clientX - g.left) / g.width : 1 - (e.clientY - g.top) / g.height;
    por(r.min + clamp(p, 0, 1) * (r.max - r.min));
  };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); mover(e); });
  el.addEventListener('pointermove', (e) => { if (el.hasPointerCapture(e.pointerId)) mover(e); });
  el.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) { e.preventDefault(); por(E[k] + d); } });
}
function escolherEstojo() {
  const card = openSheet(`<h2>Estojos</h2><p>Doze lápis em cada um. Os recentes ficam sempre à mão.</p><div class="list">${Object.keys(PALETTES).map(p =>
    `<button class="btn pal" data-p="${p}" aria-pressed="${p === E.palette}">${p}<i>${PALETTES[p].map(c => `<u style="background:${c}"></u>`).join('')}</i></button>`).join('')}</div>`);
  card.addEventListener('click', (e) => {
    const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return;
    closeSheet(); E.palette = p; LS.set('palette', p); renderSwatches(true); renderRecent();
  });
}
$('.tool[data-tool="fill"]').innerHTML = O.svgBalde;
$('.tool[data-tool="eraser"]').innerHTML = O.svgBorracha;
$('.tool[data-tool="picker"]').innerHTML = O.svgGotas;
$('#fitBtn').innerHTML = `<span class="amostra"><i></i></span>${O.svgLupa}`;
$('#clipToggle').innerHTML = O.svgMolde;
$('#doneBtn').innerHTML = O.svgSinete;
$('#livre').insertAdjacentHTML('beforeend', O.svgLapis('#ddd5c4', 240, { nome: 'Livre', livre: true }));
$('#paletteBtn').addEventListener('click', escolherEstojo);
$('#swatches').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) setColor(b.dataset.c); });
$('#recent').addEventListener('click', (e) => {
  const c = e.target.closest('[data-c]')?.dataset.c; if (!c) return;
  const tem = (p) => PALETTES[p].some(x => x.toUpperCase() === c), p = Object.keys(PALETTES).find(tem);
  E.color = c;
  if (p && !tem(E.palette)) { E.palette = p; LS.set('palette', p); renderSwatches(true); }   // o lápis recente traz o seu estojo
  setColor(c); renderRecent();
});
$('#colorInput').addEventListener('input', (e) => setColor(e.target.value));
$('#tools').addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
function renderClip() { $('#clipToggle').setAttribute('aria-pressed', String(E.clip)); $('#clipToggle .sim').textContent = E.clip ? 'sim' : 'não'; }
$('#clipToggle').addEventListener('click', () => { E.clip = !E.clip; LS.set('clip', E.clip); renderClip(); });
function renderGrao() { document.body.classList.toggle('sem-grao', !E.grao); }
renderGrao();
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#fitBtn').addEventListener('click', alternarZoom);
$('#backBtn').addEventListener('click', async () => {
  await save();
  E.page = null;
  await showGallery();
});
window.addEventListener('keydown', (e) => {
  if (!$('#editor').classList.contains('active') || !E.page) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  const map = { b: 'fill', p: 'brush', e: 'eraser', i: 'picker' };
  if (!e.metaKey && !e.ctrlKey && map[e.key]) setTool(map[e.key]);
});
window.addEventListener('resize', () => {
  ajustarMesa();
  for (const k of Object.keys(REG)) renderRegua(k);
  if ($('#gallery').classList.contains('active')) renderLivro();
  if (E.page) fitView();
});

$('#eMenuBtn').addEventListener('click', () => {
  const card = openSheet(`<h2>${esc(E.page.name)}</h2>
    <p>Com o Apple Pencil, o lápis pinta e os dedos movem e ampliam a folha. Toque com dois dedos para desfazer.</p>
    <div class="list">
      <button class="btn" data-a="grao">${E.grao ? 'Tirar o grão do lápis (cor lisa)' : 'Pôr o grão do lápis'}</button>
      <button class="btn danger" data-a="reset">Recomeçar esta página</button>
      <button class="btn" data-a="close">Fechar</button>
    </div>`);
  card.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') closeSheet();
    if (a === 'grao') { E.grao = !E.grao; LS.set('grao', E.grao); renderGrao(); closeSheet(); }
    if (a === 'reset') {
      closeSheet();
      if (!await confirmDialog('Recomeçar?', 'Toda a cor desta página será apagada.', 'Recomeçar')) return;
      const before = colorCtx.getImageData(0, 0, E.W, E.H);
      colorCtx.clearRect(0, 0, E.W, E.H);
      pushUndo(0, 0, before, colorCtx.getImageData(0, 0, E.W, E.H));
      E.usos = {}; gastarLapis();
      markDirty();
    }
  });
});

// ============================================================
// Cópia de segurança
// ============================================================
async function exportBackup() {
  toast('A preparar cópia…', 0);
  const [works, imports] = await Promise.all([DB.all('works'), DB.all('imports')]);
  const enc = async (o) => o ? blobToDataURL(fromStored(o)) : null;
  const data = {
    app: 'colorir', version: 1, date: new Date().toISOString(),
    imports: await Promise.all(imports.map(async i => ({ id: i.id, name: i.name, w: i.w, h: i.h, created: i.created, line: await enc(i.line), thumb: await enc(i.thumb) }))),
    works: await Promise.all(works.map(async w => ({ id: w.id, updated: w.updated, usos: w.usos, done: w.done, color: await enc(w.color), thumb: await enc(w.thumb) }))),
  };
  hideToast();
  const file = new File([JSON.stringify(data)], `colorir-copia-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  offerFile(file, 'Cópia de segurança', `${works.length} pintura(s) e ${imports.length} página(s) importada(s). Guarde o ficheiro na app Ficheiros ou no iCloud Drive.`, false);
}
async function restoreBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'colorir') throw new Error('Ficheiro inválido');
    const dec = async (u) => u ? toStored(await dataURLToBlob(u)) : null;
    for (const i of data.imports || []) await DB.put('imports', { ...i, line: await dec(i.line), thumb: await dec(i.thumb) });
    for (const w of data.works || []) await DB.put('works', { ...w, color: await dec(w.color), thumb: await dec(w.thumb) });
    toast(`Restaurado: ${(data.works || []).length} pintura(s)`);
    await refreshData(); renderGaleria();
  } catch (err) { console.error(err); toast('Não foi possível restaurar este ficheiro'); }
}
$('#restoreInput').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restoreBackup(f); });

$('#menuBtn').addEventListener('click', () => {
  const card = openSheet(`<h2>Colorir</h2>
    <p>As pinturas ficam guardadas neste dispositivo. Faça de vez em quando uma cópia de segurança.</p>
    <div class="list">
      <button class="btn" data-a="backup">Exportar cópia de segurança</button>
      <button class="btn" data-a="restore">Restaurar cópia de segurança</button>
      <button class="btn" data-a="help">Ajuda</button>
      <button class="btn" data-a="creditos">Créditos das páginas</button>
      <button class="btn" data-a="close">Fechar</button>
    </div>`);
  card.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') closeSheet();
    if (a === 'backup') { closeSheet(); exportBackup(); }
    if (a === 'restore') { closeSheet(); $('#restoreInput').click(); }
    if (a === 'creditos') {
      openSheet(`<h2>Créditos das páginas</h2>
        <p>Estas páginas vêm do <a href="https://www.supercoloring.com" target="_blank" rel="noopener">Supercoloring</a>. Foram recortadas e convertidas em vetor. As que têm licença <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt" target="_blank" rel="noopener">CC BY-SA 4.0</a> mantêm-na nesta versão.</p>
        <ul class="creditos">${CATALOG.filter(p => p.credito).map(p => `<li><a href="${p.credito.url}" target="_blank" rel="noopener">${esc(p.name)}</a> <small>${esc(p.cat)}. ${esc(p.credito.autor)}, ${p.credito.licenca}</small></li>`).join('')}</ul>
        <div class="row-end"><button class="btn primary" data-a="close">Fechar</button></div>`)
        .addEventListener('click', (ev) => { if (ev.target.closest('[data-a]')) closeSheet(); });
    }
    if (a === 'help') {
      openSheet(`<h2>Ajuda</h2>
        <p><b>Balde</b>: toque numa área para a preencher.<br>
        <b>Lápis</b>: pinta com pressão do Apple Pencil. Com “Dentro das linhas” ligado, a cor fica na área onde começou o traço.<br>
        <b>Borracha</b> apaga; <b>Conta-gotas</b> apanha uma cor da pintura.<br>
        <b>Lupa</b>: amplia a folha ou volta a ajustá-la. A régua muda o tamanho e a opacidade.<br>
        <b>Terminar</b>: destaca a folha, com data, para guardar ou partilhar. Pode sempre voltar a pintá-la.<br><br>
        <b>Gestos</b>: dois dedos para ampliar e mover; toque com dois dedos para desfazer. Quando usa o Pencil, um dedo também move a folha.<br><br>
        <b>Mais páginas</b>: descarregue páginas para colorir gratuitas (imagem ou PDF) e use “Importar”. Funciona melhor com desenhos de linhas pretas e áreas fechadas.</p>
        <div class="row-end"><button class="btn primary" data-a="close">OK</button></div>`)
        .addEventListener('click', (ev) => { if (ev.target.closest('[data-a]')) closeSheet(); });
    }
  });
});

// ============================================================
// Chave de acesso no link (?k=...). Guarda-se o resumo SHA-256, não a chave.
// ============================================================
const KEY_HASH = '5d4c369eed7d4d267e6dde9642f6c8732fa2f0aafe333a84cf2221ab1fd09a85';
// Chaves anteriores: já não abrem a app num dispositivo novo, mas continuam a servir onde ficaram
// memorizadas. A app instalada no iPad abre sempre com o link antigo e guarda lá as pinturas.
const OLD_KEY_HASHES = ['64360e2ffd287662a045419580853c815733ff3a613f0e460524bc01dd2ac4a3'];
async function sha256(t) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
async function hasAccess() {
  try {
    const k = new URL(location.href).searchParams.get('k');
    if (k && await sha256(k) === KEY_HASH) { LS.set('key', k); return true; }
    const saved = LS.get('key', null);
    return !!saved && [KEY_HASH, ...OLD_KEY_HASHES].includes(await sha256(saved));
  } catch { return false; }
}

// ============================================================
// Arranque
// ============================================================
(async function init() {
  if (!await hasAccess()) {
    document.body.innerHTML = '<p style="font:17px -apple-system,system-ui;text-align:center;padding:30vh 24px;color:#e9dfc9">Este link não é válido.<br>Peça o link completo a quem o partilhou.</p>';
    return;
  }
  setTool(E.tool); renderSwatches(); renderRecent(); renderClip();
  for (const k of Object.keys(REG)) renderRegua(k);
  const ok = await DB.init();
  $('#storageWarn').hidden = ok;
  try { await navigator.storage?.persist?.(); } catch { }
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let framed = false; try { framed = window.top !== window.self; } catch { framed = true; }
  $('#installHint').hidden = !(isIOS && !standalone && !framed && !LS.get('hintClosed', false));
  $('#installHintClose').addEventListener('click', () => { LS.set('hintClosed', true); $('#installHint').hidden = true; });
  await showGallery();
  try { if ('serviceWorker' in navigator && !framed) {
    await navigator.serviceWorker.register('sw.js');
    // Descarrega as páginas ilustradas em segundo plano, para também abrirem sem internet.
    const reg = await navigator.serviceWorker.ready;
    reg.active.postMessage({ guardar: CATALOG.filter(p => p.file).map(p => p.file) });
  } } catch { }
})();

// Para testes automáticos
window.__colorir = { E, openPage, findPage, doFill, save, undo, setTool, setColor, DB };
