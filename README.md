# Colorir

Livro de colorir para adultos (PWA), pensado para iPad com Apple Pencil.

- 56 páginas ilustradas em SVG (Natal, animais, paisagens, monumentos, Dia dos Mortos, jardins) em quatro níveis de dificuldade.
- 30 páginas do Supercoloring, com domínio público ou CC BY-SA 4.0. O autor, a licença e a origem de cada uma estão em `paginas/indice.js` e no menu da app, em "Créditos das páginas". As CC BY-SA continuam com essa licença.
- Catálogo gerado por código (mandalas, vitrais, quilts, espirógrafos, mosaicos) e importação de imagens/PDF.
- Interface "Estojo": os livros temáticos estão na estante, o livro aberto mostra as páginas (com atalhos para a primeira e a última) e o editor é uma mesa com lápis, régua e lupa. Adapta-se a iPad deitado, iPad ao alto e telemóvel ao alto.
- Os lápis gastam-se com o uso em cada página e a pintura tem grão de lápis (desliga-se no menu do editor).
- Balde, lápis com pressão e "dentro das linhas", borracha, conta-gotas, desfazer.
- Gravação automática no dispositivo (IndexedDB), exportação PNG e cópia de segurança.
- Acesso por chave no link: `?k=<chave>` (só o resumo SHA-256 está no código).

As páginas ilustradas estão em `paginas/`. Os scripts que as desenham e o guia estão em `ferramentas/` (ver `ferramentas/GUIA.md`); a app não precisa deles.

Os objetos da mesa são SVG gerados em `objetos.js`; `imagens/` tem as gravações das capas e as texturas. As medidas do `style.css` são unidades de mesa: `ajustarMesa()` em `app.js` escolhe o formato e a escala.

Ficheiros estáticos, sem build. `fontes/` contém Cormorant Garamond e Jost (SIL Open Font License 1.1). `vendor/` contém pdf.js (Apache-2.0).
