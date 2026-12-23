// Desenho dos objetos da mesa: lápis, frascos, ferramentas. Só devolve SVG em texto, sem estado.

const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function luminancia(h) {
  const v = (i) => lin(parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * v(1) + 0.7152 * v(3) + 0.0722 * v(5);
}
// Cor da gravação sobre um lápis: dourado claro nos escuros, tinta nos claros.
export const gravacao = (h) => (luminancia(h) < 0.2 ? '#f6e9c8' : '#241c14');

// Gradientes partilhados por todos os objetos (injetados uma vez na página).
export const DEFS = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
<linearGradient id="g-madeira"><stop offset="0" stop-color="#ecd0a4"/><stop offset=".35" stop-color="#e2bd88"/><stop offset=".65" stop-color="#c99860"/><stop offset="1" stop-color="#8f6237"/></linearGradient>
<linearGradient id="g-laca"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".1" stop-color="#fff" stop-opacity=".1"/><stop offset=".22" stop-color="#fff" stop-opacity=".42"/><stop offset=".3" stop-color="#fff" stop-opacity=".08"/><stop offset=".6" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".48"/></linearGradient>
<linearGradient id="g-mina"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
<linearGradient id="g-latao" x2="0" y2="1"><stop offset="0" stop-color="#f3e2b2"/><stop offset=".3" stop-color="#c6a45f"/><stop offset=".65" stop-color="#97763a"/><stop offset="1" stop-color="#5f4820"/></linearGradient>
<linearGradient id="g-latao-h"><stop offset="0" stop-color="#8d6d33"/><stop offset=".25" stop-color="#eed9a3"/><stop offset=".5" stop-color="#b8954f"/><stop offset="1" stop-color="#5f4820"/></linearGradient>
<linearGradient id="g-arco" x2="0" y2="1"><stop offset="0" stop-color="#b3434a"/><stop offset=".35" stop-color="#cf9b45"/><stop offset=".68" stop-color="#3f7f76"/><stop offset="1" stop-color="#4a5794"/></linearGradient>
<radialGradient id="g-ebano" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#5d5450"/><stop offset=".4" stop-color="#2b2523"/><stop offset="1" stop-color="#0f0c0b"/></radialGradient>
<radialGradient id="g-tinta" cx=".7" cy=".78" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<radialGradient id="g-lente" cx=".3" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".4" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#0b1c1b" stop-opacity=".22"/></radialGradient>
<linearGradient id="g-cilindro" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".22" stop-color="#fff" stop-opacity=".35"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
</defs></svg>`;

const PONTA = 'M20 2C21 2 21.6 5 22.3 9L23.6 15.5Q20 18 16.4 15.5L17.7 9C18.4 5 19 2 20 2Z';
const ROMBA = 'M16.9 12.5C17.4 9.6 22.3 10 23 12.8L23.6 15.5Q20 18 16.4 15.5Z';

// Lápis lacado na vertical, ponta para cima, 40 de largura.
export function lapis(cor, alt, { nome = '', romba = false, livre = false, ty = 74, fs = 16 } = {}) {
  const corpo = `M6 60Q9.5 49 13 58Q20 44 27 58Q30.5 49 34 60V${alt}H6Z`;
  const ponta = romba ? ROMBA : PONTA;
  return `<path d="M16.6 14H23.4L34 62H6Z" fill="url(#g-madeira)"/><path d="M18 18L12 56M21 18L22 48M23 18L29 56" stroke="#6d4522" stroke-opacity=".25" stroke-width=".7" fill="none"/>
<path d="${ponta}" fill="${livre ? 'url(#g-arco)' : cor}"/><path d="${ponta}" fill="url(#g-mina)"/>
<path d="${corpo}" fill="${cor}"/><path d="${corpo}" fill="url(#g-laca)"/><path d="M6 ${68}H34" stroke="url(#g-latao-h)" stroke-width="2.4"/>
${nome ? `<text transform="translate(25.2 0) rotate(-90)" x="-${ty}" text-anchor="end" fill="${gravacao(cor)}" font-size="${fs}" letter-spacing=".3">${nome}</text>` : ''}`;
}
export const svgLapis = (cor, alt, o) => `<svg viewBox="0 0 40 ${alt}" aria-hidden="true">${lapis(cor, alt, o)}</svg>`;
// Lápis deitado, ponta para a direita (d) ou para a esquerda (e).
export function svgLapisDeitado(cor, comp, lado, texto = '', x = 80) {
  const t = lado === 'd' ? `translate(${comp} 0) rotate(90)` : 'matrix(0 1 1 0 0 0)';
  return `<svg viewBox="0 0 ${comp} 40" aria-hidden="true"><g transform="${t}">${lapis(cor, comp)}</g>${texto ? `<text x="${x}" y="25.5" fill="${gravacao(cor)}" font-size="17" letter-spacing=".3">${texto}</text>` : ''}</svg>`;
}

export const svgBalde = `<svg viewBox="0 0 230 150" aria-hidden="true">
<circle cx="76" cy="74" r="64" fill="#cfdcda" fill-opacity=".38"/><circle cx="76" cy="74" r="64" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.6"/><circle cx="76" cy="74" r="51" class="cor-atual"/><circle cx="76" cy="74" r="51" fill="url(#g-tinta)"/><circle cx="76" cy="74" r="51" fill="none" stroke="#071312" stroke-opacity=".5" stroke-width="2"/>
<path d="M38 58A43 43 0 0 1 68 34" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4.5" stroke-linecap="round"/>
<circle cx="172" cy="94" r="46" fill="#0b0908"/><circle cx="172" cy="94" r="44" fill="url(#g-ebano)"/><circle cx="172" cy="94" r="36" fill="none" stroke="url(#g-latao)" stroke-width="1.4"/><text x="172" y="100" text-anchor="middle" fill="#ecd9a8" font-size="19">Balde</text></svg>`;

export const svgLapisFerramenta = (cor) => svgLapisDeitado(cor, 230, 'd', 'Lápis', 92);

export const svgBorracha = `<svg viewBox="0 0 230 84" aria-hidden="true">
<path d="M6 8H196C214 8 224 16 226 34C228 54 222 74 200 76H6Z" fill="#d9d4cb"/><path d="M6 8H196C214 8 224 16 226 34C228 54 222 74 200 76H6Z" fill="url(#g-cilindro)" opacity=".55"/><path d="M206 14C216 22 220 40 214 62" stroke="#6e6861" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M6 5H172V79H6Z" fill="#24282a"/><path d="M6 14H172M6 70H172" stroke="#c6a45f" stroke-width="1.4"/><path d="M6 5H172V79H6Z" fill="url(#g-cilindro)" opacity=".6"/><text x="80" y="48" fill="#ecd9a8" font-size="19">Borracha</text></svg>`;

export const svgGotas = `<svg viewBox="0 0 250 60" aria-hidden="true">
<path d="M146 17H204C216 17 220 26 230 27H248V33H230C220 34 216 43 204 43H146Z" fill="#dfeceb" fill-opacity=".4"/><path d="M164 23H203C213 25 218 28.5 230 29H247V31H230C218 32 213 36 203 37H164Z" class="cor-atual"/><path d="M146 17H204C216 17 220 26 230 27H248V33H230C220 34 216 43 204 43H146Z" fill="url(#g-cilindro)" opacity=".7" stroke="#fff" stroke-opacity=".5"/>
<path d="M4 7C50 0 106 3 136 12V48C106 57 50 60 4 53Z" fill="#231e1c"/><path d="M4 7C50 0 106 3 136 12V48C106 57 50 60 4 53Z" fill="url(#g-cilindro)" opacity=".75"/><path d="M134 10H150V50H134Z" fill="url(#g-latao)"/><text x="42" y="36" fill="#ecd9a8" font-size="17">Conta-gotas</text></svg>`;

export const svgLupa = `<svg viewBox="0 0 150 180" aria-hidden="true"><path d="M103 112L112 105L144 152C149 162 134 173 126 165Z" fill="#1c1715"/><path d="M99 106L108 99L114 108L105 115Z" fill="url(#g-latao)"/><path d="M110 112L142 157" stroke="#fff" stroke-opacity=".25" stroke-width="2.4"/><circle cx="66" cy="66" r="56" fill="url(#g-lente)"/><circle cx="66" cy="66" r="57" fill="none" stroke="url(#g-latao)" stroke-width="7"/><circle cx="66" cy="66" r="60.5" fill="none" stroke="#3f2f12" stroke-opacity=".5"/><path d="M33 47A39 39 0 0 1 56 29" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".75" stroke-linecap="round"/></svg>`;

// Escudo de latão com recortes: a peça de desenho técnico que protege o que está fora da linha.
export const svgMolde = `<svg viewBox="0 0 142 118" aria-hidden="true"><path fill-rule="evenodd" d="M10 3H132Q139 3 139 10V108Q139 115 132 115H10Q3 115 3 108V10Q3 3 10 3ZM16 27a12 12 0 1 0 24 0a12 12 0 1 0-24 0ZM50 36Q52 16 76 15Q75 35 50 36ZM88 19H124a4 4 0 0 1 0 8H88a4 4 0 0 1 0-8ZM88 33H110a3 3 0 0 1 0 6H88a3 3 0 0 1 0-6Z" fill="url(#g-latao)"/><path d="M8 4.5H133" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/><g fill="#241a08" font-size="17"><text x="14" y="66">Dentro</text><text x="14" y="86">das linhas</text><text x="14" y="106" class="sim" font-weight="500"></text></g></svg>`;

export const svgSinete = `<svg viewBox="0 0 140 160" aria-hidden="true"><rect x="8" y="112" width="124" height="42" rx="2" fill="#efe8d8"/><rect x="12" y="116" width="116" height="34" fill="none" stroke="#97763a" stroke-width="1"/><text x="70" y="140" text-anchor="middle" fill="#241c14" font-size="20">Terminar</text><circle cx="73" cy="60" r="47" fill="#000" fill-opacity=".3"/><circle cx="70" cy="54" r="47" fill="url(#g-latao)"/><circle cx="70" cy="54" r="40" fill="url(#g-ebano)"/><circle cx="70" cy="54" r="24" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2"/><path d="M44 40A30 30 0 0 1 61 26" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/></svg>`;

// Graduação da régua (em percentagem do comprimento, para servir ao alto e ao baixo).
export function graduacao(deitada) {
  let d = '';
  for (let i = 0; i <= 40; i++) {
    const p = i * 25, c = i % 10 === 0 ? 34 : i % 5 === 0 ? 24 : 14;
    d += deitada ? `M${p} 0V${c}` : `M0 ${p}H${c}`;
  }
  return `<svg viewBox="${deitada ? '0 0 1000 100' : '0 0 100 1000'}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="#2a251f" stroke-width="1.5" vector-effect="non-scaling-stroke" fill="none"/></svg>`;
}

export function carimbo(linha1, linha2, linha3) {
  return `<svg viewBox="0 0 180 104" aria-hidden="true"><g fill="none" stroke="#7a2f38"><rect x="4" y="4" width="172" height="96" rx="4" stroke-width="2.4"/><rect x="10" y="10" width="160" height="84" rx="2" stroke-width="1"/></g><g fill="#7a2f38" text-anchor="middle"><text x="90" y="33" font-size="16">${linha1}</text><text x="90" y="65" font-size="33" class="titulo">${linha2}</text><text x="90" y="86" font-size="15">${linha3}</text></g></svg>`;
}
