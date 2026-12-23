# Colorir

Livro de colorir para adultos (PWA), pensado para iPad com Apple Pencil.

- 56 páginas ilustradas em SVG (Natal, animais, paisagens, monumentos, Dia dos Mortos, jardins) em quatro níveis de dificuldade.
- Catálogo gerado por código (mandalas, vitrais, quilts, espirógrafos, mosaicos) e importação de imagens/PDF.
- Balde, pincel com pressão e "dentro das linhas", borracha, conta-gotas, desfazer.
- Gravação automática no dispositivo (IndexedDB), exportação PNG e cópia de segurança.
- Acesso por chave no link: `?k=<chave>` (só o resumo SHA-256 está no código).

As páginas ilustradas estão em `paginas/`. Os scripts que as desenham e o guia estão em `ferramentas/` (ver `ferramentas/GUIA.md`); a app não precisa deles.

Ficheiros estáticos, sem build. `vendor/` contém pdf.js (Apache-2.0).
