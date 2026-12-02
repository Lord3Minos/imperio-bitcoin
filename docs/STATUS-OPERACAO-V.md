# Estado da Operação V

Branch local `feat/curia-imperialis`. A operação não envolve push.

## A. Auditoria e preservação

- Checkpoint `b0943b7` contém as 34 alterações manuais inspecionadas, incluindo as evidências anteriores e os testes de base. O índice Git estava vazio ao iniciar. Bancos, logs, exportações operacionais e credenciais foram excluídos do checkpoint.
- Foram lidos os quatro logs. O host mantinha Vite em `5173`, Editorial em `8080`, Cadastro em `8081`, Compartilhamento em `8082` e Notificações em `8083`. A JVM Editorial que continuava ativa tinha descritores voltados para o JAR substituído no disco. A tentativa anterior de subir outra JVM falhou porque o banco já estava aberto. Antes da intervenção, a consulta direta e pelo Vite ao acervo expirava e a rota privada de imagem devolvia `404`.
- Os quatro serviços foram encerrados e retomados sequencialmente. Cada arquivo H2 foi copiado sob bloqueio exclusivo depois do encerramento da JVM, gravado e comparado por SHA-256. As cópias e os JARs utilizados na retomada ficaram no diretório ignorado `logs/backup-operacao-v-a/`. O diretório foi criado com permissão `0700` e as cópias com `0600`. As quatro verificações de saúde retornaram `200`. O Editorial voltou com o JAR do Tabularium testado em banco isolado. As rotas `/mine` e `/{id}/draft` voltaram a retornar `401` sem sessão e `/{id}` retornou `404` para o ID inexistente.
- Nenhuma identidade real foi reprovisionada. As verificações com escrita ocorrem exclusivamente em bancos descartáveis. Builds de homologação usam árvore separada em `/tmp` para preservar os JARs abertos no host.

## B. Tabularium

- Commit `2457178` corrige caminhos Java nos importadores e exportador e troca a associação textual por imagens da árvore CommonMark. O endpoint público revalida referências de vínculos criados antes da correção. A cota é verificada sob bloqueio da credencial e coberta por teste de uploads concorrentes.
- O cenário com HTTP real confirmou acervo, JPEG e PNG, isolamento, prévias, preservação das mídias após reinício, publicação, arquivamento e rejeição de SVG. O Chromium verificou upload de capa e corpo, inserção no cursor, reutilização pelo acervo, imagem HTTPS e leitura pública. A API recusou multipart acima de 2 MiB com `413` e a consulta de acervo de Civis com `403`.

## C. Entrega acadêmica e infraestrutura

- `79f6151` configura os health checks, o proxy Nginx e os volumes independentes em `compose.yaml`. Docker e Podman não estavam instalados. A homologação de build, isolamento e persistência em containers permanece pendente e tem roteiro reproduzível no README e no relatório.
- `scripts/test-services.cjs` passou com quatro JVMs em portas efêmeras. Verificou integração REST, falha isolada, recuperação do outbox após reinício do produtor, convite concorrente, reinícios independentes, persistência em arquivo e SCAR. Foram verificados aprovação de Examen, áreas de competência, notificações editoriais e SCAR, contagem agregada e deduplicação por link e visitante.

## D. Estação editorial

- `2c87526` reorganiza `curia.html`, `curia.js` e `design-system.css` em seis ambientes com permissões por papel. Inclui controles de Markdown, visualização dividida, tabelas, bloco de código, incorporação controlada, mídia reutilizável, aviso de alterações e recuperação versionada da sessão.
- Chromium passou nas 14 rotas em viewport de 390 px, nas combinações dos três modos de tema com os cinco acentos, e na continuidade de rádio ao alternar os ambientes na mesma página. Verificou navegação Conta/Autor e ausência do controle de edição após logout. Foram capturadas evidências de Officium antes e depois, e do Tabularium. O ajuste final do gradiente em `a6863aa` mantém contraste mínimo de 4,76:1 para os pares cromáticos avaliados.

## E. Revisio

- `62612ce` cria `article_working_revisions`. Os endpoints privados mantêm o conteúdo público disponível até promover a revisão. O teste HTTP comprovou um sucesso e um conflito em salvamentos simultâneos, persistência da revisão privada após reinício, histórico, referências públicas atualizadas, identidade preservada e exportação sincronizada.
- Antes da migração local, o H2 Editorial foi fechado, copiado sob bloqueio exclusivo e conferido por SHA-256 pela segunda vez em `logs/backup-operacao-v-revisio/`. O Editorial voltou em `8080` com catálogo histórico, rota Revisio e acervo respondendo. O Vite foi retomado em `5173` com o lockfile auditado (`e643917`) e o proxy voltou a responder. A conta fundacional real não foi usada nos testes.

## F. Verificação final e limites

- `e2f9e35` consolida o cenário HTTP e o teste real de navegador. Dez testes Java e os quatro pacotes Maven aprovados. Build Vite e cenário HTTP/Chromium aprovados. A auditoria npm do lockfile revisado retornou zero alertas no registro consultado. `npm run lint` já dependia de uma configuração ESLint não presente no repositório.
- Permanecem pendentes o sexto teste acadêmico em containers, salvamento automático no servidor, exclusão/limpeza de mídias órfãs, exportação de binários e SEO/Open Graph por publicação. O teste de vídeo verifica o iframe e o domínio com resposta de rede simulada para o player. A conta fundacional real e seus controles seguem preservados, com regressão automatizada por identidades sintéticas.
- O [relatório](RELATORIO-OPERACAO-V.md) contém a matriz R1–R10, arquitetura e roteiro. Para a próxima etapa, execute a demonstração em Docker Compose com volumes descartáveis e anexe as evidências.

## Retomada

```bash
MAVEN_BIN=mvn ./scripts/test-curia.sh
node scripts/test-services.cjs
PLAYWRIGHT_MODULE=/caminho/para/playwright CHROMIUM_BIN=/caminho/para/chromium node scripts/test-services.cjs
```

Use uma cópia da árvore para recompilar quando os JARs dessa árvore estiverem em execução. Os testes de serviços criam bancos temporários e escolhem portas efêmeras. O módulo Playwright e o binário Chromium são opcionais para o teste de navegador. Configure `BROWSER_EVIDENCE` com um diretório existente se precisar guardar capturas.
