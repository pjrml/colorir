// Páginas ilustradas: um SVG por página em paginas/<id>.svg.
// level: 1 Fácil, 2 Médio, 3 Avançado, 4 Mestre.
const p = (cat, prefix, list) => list.map(([slug, name], i) => ({ id: `${prefix}-${slug}`, cat, name, level: i + 1, file: `paginas/${prefix}-${slug}.svg` }));

export const ILUSTRADAS = [
  ...p('Natal', 'natal', [['bolas', 'Bolas de Natal'], ['coroa', 'Coroa de Natal'], ['arvore', 'Árvore de Natal'], ['aldeia', 'Aldeia na neve']]),
  ...p('Floresta', 'floresta', [['raposa', 'Raposa'], ['coruja', 'Coruja ao luar'], ['veado', 'Veado em flor'], ['urso', 'Urso e a floresta']]),
  ...p('Raposas', 'raposas', [['cria', 'Cria de raposa'], ['neve', 'Raposa na neve'], ['retrato', 'Raposa de outono'], ['familia', 'Família de raposas']]),
  ...p('Cães', 'caes', [['cachorro', 'Cachorro com bola'], ['teckel', 'Teckel de camisola'], ['retrato', 'Serra da Estrela'], ['parque', 'Cães no jardim']]),
  ...p('Gatos', 'gatos', [['novelo', 'Gatinho e novelo'], ['janela', 'Gato à janela'], ['retrato', 'Gato majestoso'], ['livraria', 'Gatos na livraria']]),
  ...p('Outros animais', 'animais', [['coelhos', 'Coelhos'], ['panda', 'Panda-vermelho'], ['cavalo', 'Cavalo lusitano'], ['lobos', 'Lobos ao luar']]),
  ...p('Selva e savana', 'selva', [['tucano', 'Tucano'], ['camaleao', 'Camaleão'], ['leao', 'Leão'], ['elefante', 'Elefante em festa']]),
  ...p('Oceano', 'oceano', [['baleia', 'Baleia'], ['tartaruga', 'Tartaruga marinha'], ['polvo', 'Polvo'], ['recife', 'Recife de coral']]),
  ...p('Aves e insetos', 'aves', [['borboleta', 'Borboleta'], ['colibri', 'Colibri'], ['pavao', 'Pavão'], ['escaravelho', 'Escaravelho e grinalda']]),
  ...p('Paisagens', 'paisagem', [['montanha', 'Lago na montanha'], ['farol', 'Farol'], ['douro', 'Vale do Douro'], ['lisboa', 'Colinas de Lisboa']]),
  ...p('Monumentos', 'monumentos', [['evora', 'Templo romano de Évora'], ['guimaraes', 'Castelo de Guimarães'], ['belem', 'Torre de Belém'], ['pena', 'Palácio da Pena']]),
  ...p('Monumentos', 'monumentos', [['gize', 'Pirâmides de Gizé'], ['taj', 'Taj Mahal'], ['coliseu', 'Coliseu de Roma'], ['notredame', 'Notre-Dame de Paris']]),
  ...p('Dia dos Mortos', 'mortos', [['caveira', 'Caveira de açúcar'], ['gato', 'Gato calavera'], ['catrina', 'Catrina'], ['calavera', 'Calavera ornamentada']]),
  ...p('Jardins e fantasia', 'jardim', [['cogumelos', 'Cogumelos'], ['bonsai', 'Bonsai'], ['arvore', 'Árvore da vida'], ['dragao', 'Dragão na torre']]),
];
