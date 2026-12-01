# Imperivm Bitcoin · frontend editorial

O portal Vite multipágina da Operação IMPERIVM III.1 parte de `5e1175d`. Use Node.js 22 a partir de 22.13 ou Node.js 24 ou posterior.

```sh
npm ci
npm run dev
```

O endereço aparece no terminal. `npm run build` compila o catálogo Markdown e as 14 entradas HTML. `npm run preview` serve o build. Para a configuração dos serviços Java e os contratos REST, consulte o [README do repositório](../README.md).

- A Editio Diurna, o seletor editorial, a Biblioteca e os temas compartilham o sistema visual do [DESIGN.md](DESIGN.md).
- O catálogo consulta o Editorial. Em contingência, usa o catálogo gerado no build ou, nas listagens, a última cópia da sessão. Pesquisa, tema, ordenação e página podem ser endereçados por URL.
- **Conta** exibe visualizações diretas e total da cadeia de cada link. A geração de links depende do vínculo autor–conta do Compartilhamento. Os proxies aceitam `EDITORIAL_URL`, `CADASTRO_URL`, `COMPARTILHAMENTO_URL` e `NOTIFICACAO_URL`.
- O Terminal Bitcoin consulta o Mempool.space e identifica dados parciais, em cache ou indisponíveis. A rádio carrega o catálogo ao abrir o player. Os seis MP3 locais somam cerca de 15,3 MB no build e são carregados conforme a reprodução. Estação, faixa, posição, volume e modo aleatório são persistidos. O Application Shell mantém o mesmo elemento de áudio na navegação interna. Uma recarga completa tenta retomar apenas na mesma aba, se a reprodução já estava ativa e o navegador autorizar. Os créditos ficam no player e em `src/content/radio.json`.
- A Curia, em `curia.html`, importa, edita, salva no navegador e exporta rascunhos Markdown. A prévia apresenta imagens e links como texto.

A data de 30 de novembro de 2026 e a edição nº 001 identificam a edição de demonstração usada na capa.

Consulte a [arquitetura e a homologação de Marmor et Sonus](docs/marmor-et-sonus.md), as [capturas da III.1](docs/evidencias/iii-1/README.md) e a [homologação da consolidação anterior](docs/evidencias/README.md).
