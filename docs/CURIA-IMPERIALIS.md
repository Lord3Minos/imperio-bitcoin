# Curia Imperialis

A Curia é a estação editorial do portal. O Atrium reúne indicadores. Edictum concentra consulta e candidatura. Officium abre a redação. Publicationes acompanha rascunhos, publicados, arquivos e versões. Tabularium é o acervo privado. Administratio reúne candidaturas, editais, convites e credenciais em painéis recolhíveis.

## Permissões

- Visitantes consultam editais, autores, artigos e imagens publicadas.
- Civis autenticados enviam e acompanham candidaturas por Examen ou resgatam convites.
- Centuriones ativos usam Officium, Publicationes e Tabularium, e editam o próprio perfil. A publicação exige competência ativa na área do artigo.
- Imperator administra a instituição e pode operar os perfis e artigos associados aos vínculos fundacionais `arthur` e `imperivm`. Artigos de outros autores passam pelas mesmas verificações de propriedade.

O Cadastro autentica a assinatura de um desafio e comunica a validade da sessão ao Editorial. O Editorial é autoridade sobre credenciais, competências, vínculos de autoria e permissões. As verificações de backend aplicam-se inclusive às solicitações feitas fora da interface.

## Contratos editoriais

As rotas abaixo usam o prefixo `/api/editorial`. As operações privadas usam `Authorization: Bearer <token>` e retornam `401` para sessão ausente ou expirada, `403` para permissão insuficiente, `404` quando o recurso é inacessível ou inexistente e `409` para conflito de versão, unicidade ou cota. As listagens públicas de artigos são `GET /api/posts` e `GET /api/posts/{slug}`.

- **Identidade e metadados.** `GET /me`, `GET /areas`, `GET /categories`, `GET /tags`, `GET /authors`. `PUT /authors/{id}/profile` recebe `name`, `biography`, `x`, `telegram`, `website` e `avatarBase64` opcional. `GET /authors/{id}/avatar` serve a fotografia pública. O ID autoral permanece estável depois de renomeações.
- **Editais.** `GET /admission/notices` lista os editais. `POST /admin/notices` cria e `PUT /admin/notices/{id}` atualiza. O documento contém título, finalidade, critérios, modalidades, compromissos, áreas e estado aberto/encerrado.
- **Admissão.** `POST /admission/applications` envia Examen, `GET /admission/applications/me` consulta o estado, `POST /admission/applications/{id}/withdraw` retira a candidatura. `GET /admin/applications` é a fila administrativa. `POST /admin/applications/{id}/approve` concede as áreas declaradas e `POST /admin/applications/{id}/reject` rejeita a candidatura.
- **Convites e competências.** `GET|POST /admin/invites` lista ou emite convites (`areas`, `days`, `uses`). `POST /admin/invites/{id}/revoke` revoga. `POST /admission/invites/redeem` recebe código e dados da candidatura. `GET /admin/credentials`, `PUT /admin/credentials/{id}/areas` e `POST /admin/credentials/{id}/revoke` gerenciam competência e credencial.
- **Rascunhos.** `POST /articles` cria, `GET /articles/me` lista e `GET|PUT /articles/{id}` abre ou salva. O corpo inclui `title`, `excerpt`, `markdown`, `category`, `area`, `authorId` opcional, `coverImage` e `tags`. O `PUT` exige `version` atual. `POST /articles/{id}/publish` publica e `POST /articles/{id}/archive` arquiva.
- **Revisio.** `GET /articles/{id}/revision` abre a versão publicada ou a revisão privada existente. `PUT /articles/{id}/revision` grava conteúdo com `version` pública e `reviewVersion`. `POST /articles/{id}/revision/publish` recebe esses dois contadores e substitui atomicamente o conteúdo público. `GET /articles/{id}/history` retorna as versões persistidas em ordem decrescente. O ID, o slug, a autoria, a área, a categoria e a data original de publicação permanecem estáveis.
- **Tabularium.** `POST /media` recebe `multipart/form-data`, campo `file`, e responde com `id`, `filename`, `url` e `size`. `GET /media/mine` lista o acervo do operador com quantidade de vínculos de artigo. `GET /media/{id}/draft` retorna bytes ao proprietário ativo. `GET /media/{id}` serve o binário quando capa ou imagem Markdown de artigo publicado o referencia de fato.

## Imagens, vídeo e documentos

O upload aceita JPEG e PNG decodificáveis, de até 2 MiB e 2048 × 2048 pixels. O Editorial recodifica o raster, limita o resultado a 4 MiB e contabiliza até 100 MiB por conta. A cota é verificada sob o bloqueio da credencial. Até 50 mídias gerenciadas podem ser vinculadas a um artigo. HTML e SVG ficam fora do pipeline de imagem.

As referências usam `/api/editorial/media/{id}`. A prévia privada requisita `/{id}/draft` com autenticação em cabeçalho e cria uma URL temporária revogada ao carregar, falhar ou sair da prévia. O vínculo público usa nós de imagem da árvore Markdown e o campo próprio de capa. Links, código e texto ilustrativo não concedem visibilidade. O MVP admite imagens externas HTTPS no corpo. A edição e a página do artigo usam o mesmo renderizador, com sanitização por lista de elementos permitidos.

Incorporação controlada usa um link como `[Título](https://youtu.be/XXXXXXXXXXX "video")` ou `[Título](https://vimeo.com/123456789 "video")`. O renderizador deriva o endereço do player a partir do identificador e executa o iframe em sandbox. Links regulares continuam como links.

O exportador guarda `authors.json`, `posts.json`, Markdown e JSON individual em `IMPERIO_PUBLICATIONS`. Exportações preservam as referências da publicação, inclusive capa e Markdown. Para portar essas referências a outra instalação, é preciso restaurar o respectivo banco de mídia ou criar um exportador de binários e reescrever as referências. O MVP conserva BLOBs e histórico no H2, com backups do arquivo inteiro. Armazenamento de objetos pode manter o contrato de IDs e transferir os bytes para um backend próprio com autorização no Editorial. Operações de exclusão devem considerar vínculos de versões históricas e revisões privadas.
