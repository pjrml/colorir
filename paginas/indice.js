// Páginas ilustradas: um SVG por página em paginas/<id>.svg.
// level: 1 Fácil, 2 Médio, 3 Avançado, 4 Mestre.
const p = (cat, prefix, list) => list.map(([slug, name], i) => ({ id: `${prefix}-${slug}`, cat, name, level: i + 1, file: `paginas/${prefix}-${slug}.svg` }));

// Páginas do Supercoloring com licença aberta, recortadas e convertidas em vetor. As SA mantêm a licença CC BY-SA 4.0.
// credito: aparece em "Créditos das páginas" no menu da app. Sem autor indicado no site, o crédito vai para o Supercoloring.
const PD = 'Domínio público', SA = 'CC BY-SA 4.0';
const e = (cat, id, name, level, licenca, origem, autor = 'Supercoloring') => ({ id, cat, name, level, file: `paginas/${id}.svg`, credito: { autor, licenca, url: `https://www.supercoloring.com/media/coloring/${origem}` } });

export const ILUSTRADAS = [
  ...p('Natal', 'natal', [['bolas', 'Bolas de Natal'], ['coroa', 'Coroa de Natal'], ['arvore', 'Árvore de Natal'], ['aldeia', 'Aldeia na neve']]),
  // Livro dos animais: um só livro, com as páginas de cada tema seguidas.
  ...p('Animais', 'floresta', [['raposa', 'Raposa'], ['coruja', 'Coruja ao luar'], ['veado', 'Veado em flor'], ['urso', 'Urso e a floresta']]),
  e('Animais', 'floresta-coruja-padroes', 'Coruja ornamentada', 4, SA, '654429/owl-zentangle'),
  e('Animais', 'floresta-veado-padroes', 'Veado ornamentado', 3, SA, '654437/deer-zentangle'),
  ...p('Animais', 'raposas', [['cria', 'Cria de raposa'], ['neve', 'Raposa na neve'], ['retrato', 'Raposa de outono'], ['familia', 'Família de raposas']]),
  e('Animais', 'raposas-mascara', 'Raposa ornamentada', 3, PD, '775719/zentangle-fox-head'),
  e('Animais', 'raposas-sentada', 'Raposa sentada', 1, PD, '751013/red-fox'),
  ...p('Animais', 'caes', [['cachorro', 'Cachorro com bola'], ['teckel', 'Teckel de camisola'], ['retrato', 'Serra da Estrela'], ['parque', 'Cães no jardim']]),
  e('Animais', 'caes-pug', 'Pug ornamentado', 4, SA, '654427/pug-dog-zentangle'),
  e('Animais', 'caes-pastor', 'Pastor-alemão', 4, SA, '654434/german-shepherd-zentangle'),
  ...p('Animais', 'gatos', [['novelo', 'Gatinho e novelo'], ['janela', 'Gato à janela'], ['retrato', 'Gato majestoso'], ['livraria', 'Gatos na livraria']]),
  e('Animais', 'gatos-enroscado', 'Gato enroscado', 2, SA, '692937/zentangle-cat'),
  e('Animais', 'gatos-padroes', 'Gato de padrões', 3, SA, '692943/sitting-cat-in-zentangle-style'),
  e('Animais', 'gatos-rosto', 'Rosto de gato', 3, SA, '692935/zentangle-cat-head'),
  ...p('Animais', 'animais', [['coelhos', 'Coelhos'], ['panda', 'Panda-vermelho'], ['cavalo', 'Cavalo lusitano'], ['lobos', 'Lobos ao luar']]),
  e('Animais', 'animais-lobo', 'Rosto de lobo', 4, SA, '654422/wolf-head-zentangle'),
  e('Animais', 'animais-passo', 'Cavalo a passo', 4, SA, '654432/horse-zentangle'),
  ...p('Animais', 'selva', [['tucano', 'Tucano'], ['camaleao', 'Camaleão'], ['leao', 'Leão'], ['elefante', 'Elefante em festa']]),
  e('Animais', 'selva-elefante-padroes', 'Elefante ornamentado', 4, SA, '654435/elephant-zentangle'),
  e('Animais', 'selva-leao-padroes', 'Juba de leão', 4, SA, '654431/lion-head-zentangle'),
  e('Animais', 'selva-papagaios', 'Papagaios em vitral', 2, PD, '776031/parrots-stained-glass'),
  ...p('Animais', 'oceano', [['baleia', 'Baleia'], ['tartaruga', 'Tartaruga marinha'], ['polvo', 'Polvo'], ['recife', 'Recife de coral']]),
  e('Animais', 'oceano-golfinho', 'Golfinho', 3, SA, '654436/dolphin-zentangle'),
  e('Animais', 'oceano-peixe', 'Peixe-anjo', 4, SA, '654441/angelfish-zentangle'),
  ...p('Animais', 'aves', [['borboleta', 'Borboleta'], ['colibri', 'Colibri'], ['pavao', 'Pavão'], ['escaravelho', 'Escaravelho e grinalda']]),
  e('Animais', 'aves-borboleta-padroes', 'Borboleta ornamentada', 3, SA, '652798/zentangle-butterfly'),
  e('Animais', 'aves-cardeal', 'Cardeal', 3, SA, '654430/northern-cardinal-zentangle'),
  ...p('Paisagens', 'paisagem', [['montanha', 'Lago na montanha'], ['farol', 'Farol'], ['douro', 'Vale do Douro'], ['lisboa', 'Colinas de Lisboa']]),
  ...p('Monumentos', 'monumentos', [['evora', 'Templo romano de Évora'], ['guimaraes', 'Castelo de Guimarães'], ['belem', 'Torre de Belém'], ['pena', 'Palácio da Pena']]),
  ...p('Monumentos', 'monumentos', [['gize', 'Pirâmides de Gizé'], ['taj', 'Taj Mahal'], ['coliseu', 'Coliseu de Roma'], ['notredame', 'Notre-Dame de Paris']]),
  ...p('Dia dos Mortos', 'mortos', [['caveira', 'Caveira de açúcar'], ['gato', 'Gato calavera'], ['catrina', 'Catrina'], ['calavera', 'Calavera ornamentada']]),
  ...p('Jardins e fantasia', 'jardim', [['cogumelos', 'Cogumelos'], ['bonsai', 'Bonsai'], ['arvore', 'Árvore da vida'], ['dragao', 'Dragão na torre']]),
  e('Natal', 'natal-veado', 'Veado de Natal', 4, PD, '1962729/zentangle-christmas-deer'),
  e('Natal', 'natal-casa', 'Casa na neve', 2, SA, '445803/winter-village', 'Lena London'),
  e('Natal', 'natal-renas', 'Mandala de renas', 2, SA, '449500/christmas-mandala-with-reindeers', 'Anastasiia'),
  e('Natal', 'natal-vitral', 'Vitral de inverno', 1, SA, '445802/winter-stained-glass', 'Lena London'),
  e('Monumentos', 'monumentos-rosacea', 'Rosácea de Notre-Dame', 3, PD, '719515/rose-window-of-notre-dame'),
  e('Monumentos', 'monumentos-caravela', 'Caravela portuguesa', 2, SA, '507804/portuguese-caravel', 'Lena London'),
  e('Paisagens', 'paisagem-longstone', 'Farol de Longstone', 2, SA, '501969/longstone-lighthouse', 'Lena London'),
  e('Dia dos Mortos', 'mortos-rosas', 'Caveira com rosas', 2, SA, '372128/sugar-skull-and-roses', 'Artsashina'),
  e('Dia dos Mortos', 'mortos-noivas', 'Noivas calavera', 3, SA, '383622/day-of-the-dead-skeleton-brides', 'Artsashina'),
  e('Dia dos Mortos', 'mortos-sombrero', 'Caveira de sombrero', 3, SA, '787632/sugar-skull-in-sombrero'),
  e('Jardins e fantasia', 'jardim-vitral', 'Vaso em vitral', 2, SA, '370474/flower-vase-stained-glass', 'Artsashina'),
  e('Jardins e fantasia', 'jardim-magnolia', 'Magnólia', 1, SA, '548580/magnolia', 'Nata Silina'),
];
