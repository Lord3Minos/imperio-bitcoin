# Império Bitcoin

O portal Vite roda com quatro serviços independentes em Java 17, Spring Boot 4.0.2 e Maven. Cada serviço tem seu próprio POM, Maven Wrapper, porta e endpoint `GET /health`.

| Serviço | Porta | Responsabilidade e dados |
| --- | --- | --- |
| [imperio-back-end](imperio-back-end/) | 8080 | Curia, identidade editorial, publicação, versões, exportação, mídia e outbox. Importa o catálogo histórico na primeira inicialização. |
| [cadastro-back-end](cadastro-back-end/) | 8081 | Cadastro, autenticação por desafio assinado e sessões. Banco próprio com contas, sessões e vínculo fundacional. |
| [Compartilhamento-back-end](Compartilhamento-back-end/) | 8082 | Links rastreáveis, relação pai/filho, visualizações e fila de saída de eventos. Banco próprio. |
| [notificacao-back-end](notificacao-back-end/) | 8083 | Consome eventos editoriais e SCAR. Mantém caixa de notificações e estados de leitura em banco próprio. |

A pasta `imperivm-scar-merged/` contém a versão anterior que empacotava o portal com o Scar. Os documentos numerados e a proposta Word registram o planejamento anterior.

## Rodar localmente

Use um JDK 17 e Node 22 a partir da versão 22.13. O Maven Wrapper baixa o Maven e as dependências na primeira execução.

No frontend, as etapas `predev` e `prebuild` geram o catálogo lido pelo Editorial. O catálogo também pode ser gerado separadamente com `node scripts/build-posts.mjs` dentro da pasta do portal.

```bash
cd imperio-frontend
npm ci
npm run dev
```

A partir da raiz do repositório, execute cada linha de backend em um terminal separado.

```bash
cd imperio-back-end && ./mvnw spring-boot:run
cd cadastro-back-end && ./mvnw spring-boot:run
cd Compartilhamento-back-end && ./mvnw spring-boot:run
cd notificacao-back-end && ./mvnw spring-boot:run
```

Abra `http://localhost:5173` e use **Conta**. O proxy Vite encaminha as rotas públicas às quatro portas. Em cada pasta, `./mvnw clean package` gera o JAR executável em `target/`. Execute-o a partir da pasta do serviço para conservar os caminhos relativos do catálogo e do banco.

Os quatro bancos H2 ficam em `data/` dentro das respectivas pastas de serviço. Reiniciar um processo mantém os registros enquanto esses arquivos forem preservados. As portas e o endereço de escuta são configuráveis via `SERVER_PORT` e `SERVER_ADDRESS`. Para mudar o catálogo, use `IMPERIO_CATALOG` com o caminho de `posts.compiled.json`. Os endereços dos serviços podem ser ajustados com `EDITORIAL_URL`, `CADASTRO_URL`, `COMPARTILHAMENTO_URL` e `NOTIFICACAO_URL`.

A configuração padrão escuta apenas em loopback e tem uma chave interna de demonstração. Para um ambiente compartilhado, configure a mesma chave privada em `IMPERIO_INTERNAL_KEY` nos quatro serviços, encaminhe as rotas públicas por HTTPS e mantenha `/internal/*` na rede privada.

O SCAR consulta os vínculos de autoria diretamente no Editorial. Abra a [documentação da Curia](docs/CURIA-IMPERIALIS.md) para APIs, permissões, Tabularium, Revisio e exportações. Consulte o [relatório acadêmico](docs/RELATORIO-OPERACAO-V.md) para arquitetura, roteiro e resultados.

### Instalação nova via Docker Compose

Use Docker com o plugin Compose v2. Configure `IMPERIO_INTERNAL_KEY` no ambiente local e escolha a porta do portal. Use um nome de projeto próprio para isolar redes e volumes. As imagens utilizam as versões major de Node e Java e as dependências são resolvidas de `package-lock.json` e dos POMs.

```bash
read -rs IMPERIO_INTERNAL_KEY; export IMPERIO_INTERNAL_KEY
export PORTAL_PORT=15173
export COMPOSE_PROJECT_NAME=imperio-demonstracao

docker compose config --quiet
docker compose build
docker compose up -d --wait
```

Em instalação nova somente, pare Cadastro e abra o provisionamento no terminal privado. Confirme a solicitação localmente, sem registrar a saída ou compartilhar a frase gerada. Reinicie Cadastro e entre pela interface do portal para que o Editorial estabeleça os vínculos históricos.

```bash
docker compose stop cadastro
docker compose run --rm --no-deps cadastro --provision-founder
docker compose up -d --wait cadastro
```

O Compose usa quatro volumes nomeados e publica apenas o Nginx em loopback. `docker compose down` mantém os volumes. Preserve-os para testar reinício e cópia de segurança. A configuração Compose está documentada no relatório com o estado de validação.

## Fluxo para a apresentação

1. Em **Conta**, crie um usuário e guarde a frase BIP-39 de 12 palavras gerada no navegador. Ao entrar, o navegador usa a frase para assinar um desafio de uso único. O Cadastro verifica a assinatura com o endereço público da conta e emite um JWT de 24 horas. Para atualizar uma conta antiga, entre uma vez com a frase de 22 palavras e guarde a nova frase exibida pelo portal.
2. Abra uma notícia com conteúdo e selecione **Gerar link rastreável**. O Compartilhamento identifica a conta da sessão, consulta o autor no Editorial e garante uma raiz da notícia em nome do autor vinculado. Na URL da notícia sem link de origem, o autor recebe a raiz e as demais contas geram links filhos dessa raiz.
3. Abra o link em outro perfil de navegador. A primeira abertura conta para o dono do link. Recarregamentos com o mesmo identificador de navegador não acrescentam outra visualização ao mesmo link.
4. Entre com outro usuário e gere um novo link a partir do link recebido. O novo compartilhamento registra o ID do link pai. Uma abertura conta como visualização direta do link aberto e integra o total da cadeia de cada ancestral. Um mesmo identificador de navegador pode contar uma vez em cada link que abrir.
5. Abra **Conta** e clique em **Atualizar**. O painel mostra as visualizações diretas, o total de cada cadeia e os avisos recebidos. Raízes antigas de uma notícia passam a compor a árvore do autor vinculado quando ele consulta o painel ou quando alguém gera um novo link da notícia. Os links antigos e suas visualizações são preservados.
6. Para demonstrar falha isolada, pare Notificações e abra um link em um perfil novo. A visualização é gravada junto com o evento pendente em uma transação do Compartilhamento. Ao subir Notificações de novo, o Compartilhamento reenvia o evento por HTTP e marca a entrega. O ID único do evento impede avisos duplicados.

## APIs públicas

Passe `Authorization: Bearer <token>` nas operações da conta. Cada serviço define seus próprios endpoints HTTP.

| Método e caminho | Entrada ou retorno |
| --- | --- |
| `GET /api/posts` e `GET /api/posts/{slug}` | Catálogo ou postagem individual. |
| `POST /api/auth/desafio` | Recebe `username`. Retorna `nonce`, `message` e `expiresAt`. O desafio expira em cinco minutos. |
| `POST /api/auth/cadastro` | Recebe `username`, `publicAddress`, `nonce` e `signature`. Retorna `account`. |
| `POST /api/auth/login` | Recebe `username`, `nonce` e `signature`. Retorna `account`, `token` (JWT) e `expiresAt`. |
| `POST /api/auth/migracao` | Recebe `username`, a frase antiga em `mnemonic`, `publicAddress`, `nonce` e `signature` da nova credencial. Retorna `account` com o mesmo identificador. |
| `POST /api/auth/logout` | Encerra a sessão usada na requisição. |
| `POST /api/compartilhamentos` | Recebe `slug` e `parentId` opcional. Retorna o novo ID do link. |
| `POST /api/compartilhamentos/{id}/views` | Recebe `slug` e `visitorId` (UUID). Retorna `counted`. |
| `GET /api/compartilhamentos/meus` | Links do usuário, IDs dos pais, visualizações diretas (`views`) e total do link e de seus descendentes (`totalViews`). |
| `GET /api/notificacoes` | Até 100 notificações recentes do usuário. |
| `PATCH /api/notificacoes/{id}/lida` | Marca um aviso do usuário como lido. |

Os clientes derivam a chave mestra BIP-32 (`m`) da frase BIP-39 com passphrase vazia e assinam o texto exato de `message` em UTF-8 com o prefixo Ethereum EIP-191. Envie `signature` como `0x` seguido dos 65 bytes hexadecimais de `r`, `s` e `v`.
