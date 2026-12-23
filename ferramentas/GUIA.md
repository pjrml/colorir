# Guia de desenho das páginas

Cada página é um SVG quadrado em `paginas/<id>.svg`, gerado por um script em `ferramentas/paginas/` com a ajuda de `ferramentas/kit.mjs`. Depois de gerar, correr `node ferramentas/verificar.mjs <pasta> <id>` e ver as duas imagens.

## O que os bons livros fazem

Referências: Johanna Basford (jardins e pequenos mundos cheios de pormenor), Millie Marotta (silhuetas de animais cheias de padrões vegetais), Kerby Rosanes (animais que se transformam em paisagens), Hanna Karlzon (traço médio e nítido, linhas mais finas só para textura, pontinhos decorativos, animais com joias). São referências de abordagem: não copiar nenhuma ilustração nem personagem.

- Um assunto claro, reconhecível em miniatura, com silhueta forte, anatomia credível e pose com vida.
- Hierarquia de traço: contorno principal mais grosso, interior médio, textura fina.
- Pormenor em zonas, com áreas calmas a dar descanso. Densidade uniforme cansa.
- Sobreposição e profundidade: elementos à frente tapam os de trás.
- Assimetria e variação à mão. Só usar simetria onde o tema a pede (caveira de frente, coroa).
- Composição que ocupa a página, com margem de cerca de 30 unidades ou moldura intencional.

## Regras técnicas (a app pinta com balde)

- Só preto e branco. Sem cinzentos, gradientes, filtros, texto, `<image>` ou recursos externos.
- As áreas a pintar têm de estar fechadas. Uma linha aberta só serve para textura dentro de uma área.
- Pretos sólidos só em pupilas, narinas e pequenos acentos.
- Sem tramas densas nem pelo linha a linha: criam centenas de lascas impossíveis de pintar. Pelo e penas fazem-se com madeixas ou penas fechadas.
- Sem espaços minúsculos: evitar regiões com menos de 6 unidades de largura. Regiões "minúsculas" no verificador devem ficar abaixo de 8% do total.
- O fundo também conta: dividi-lo (colinas, nuvens, folhas, moldura) a partir do nível Médio.
- Ficheiro abaixo de 400 KB.

## Níveis

| level | Nome | Regiões | Traço base | Carácter |
|---|---|---|---|---|
| 1 | Fácil | 25 a 80 | 5 a 6 | Formas grandes, poucas, bonitas. Simples não quer dizer infantil. |
| 2 | Médio | 80 a 220 | 3.8 a 4.5 | Assunto com alguns padrões e um cenário simples. |
| 3 | Avançado | 220 a 550 | 2.8 a 3.4 | Ornamentação rica, cenário completo. |
| 4 | Mestre | 550 a 1400 | 2 a 2.6 | Página cheia, camadas, pequenas descobertas escondidas. |
