# Operação V · Perfectio Imperialis

## Escopo e resultados

A operação recuperou o Tabularium, organizou a Curia em seis ambientes e introduziu a Revisio. A auditoria encontrou uma JVM Editorial em execução enquanto o JAR aberto era substituído, além de uma tentativa de inicialização concorrente que encontrou o H2 bloqueado. O proxy Vite encaminhava as solicitações para a JVM antiga. A recuperação combinou o fechamento controlado e backup dos quatro bancos com a retomada do Editorial a partir de um JAR estável. O código passou a resolver propriedades de caminho explicitamente, incluindo diretórios ainda por criar.

A homologação foi executada com dados sintéticos, quatro JVMs em portas efêmeras, bancos H2 independentes e Chromium atrás do proxy Vite. O cenário de login usa desafios assinados por carteiras descartáveis e prepara o vínculo administrativo somente no banco temporário de Cadastro, com o processo parado. Isso verifica a identidade Imperator e os contratos HTTP sem usar ou reprovisionar a conta fundacional real.

## Arquitetura

```mermaid
flowchart LR
    Navegador --> Portal[Portal Vite ou Nginx]
    Portal --> Cadastro
    Portal --> Editorial
    Portal --> SCAR[Compartilhamento SCAR]
    Portal --> Avisos[Notificações]
    Editorial -->|REST sessão| Cadastro
    SCAR -->|REST sessão| Cadastro
    SCAR -->|REST artigo e vínculo autoral| Editorial
    Avisos -->|REST sessão para operações do usuário| Cadastro
    Editorial -.->|Eventos editoriais| Avisos
    SCAR -.->|Eventos de visualização| Avisos
    Cadastro --- B1[(H2 Cadastro)]
    Editorial --- B2[(H2 Editorial)]
    SCAR --- B3[(H2 SCAR)]
    Avisos --- B4[(H2 Notificações)]
```

Os eventos vão para rotas distintas das operações autenticadas de Notificações. O recebimento de eventos usa a chave interna e um ID idempotente. O Editorial nunca consulta a API de avisos para concluir uma publicação. O endpoint de vínculo autoral resolve o `authorId` e valida a chave interna. O portal não encaminha `/internal/`. Cada operação transacional escreve apenas nas tabelas do serviço proprietário.

## Fluxo assíncrono

```mermaid
sequenceDiagram
    participant U as Usuário
    participant P as Editorial ou SCAR
    participant DB as H2 do produtor
    participant W as Entregador periódico
    participant N as Notificações
    participant ND as H2 de Notificações
    U->>P: Aprovar, publicar ou registrar visualização
    P->>DB: Alteração + evento na mesma transação
    P-->>U: Resposta da operação principal
    loop Eventos pendentes
        W->>DB: Ler lote pendente
        W->>N: POST interno com ID do evento
        alt Consumidor indisponível
            N--xW: Falha ou timeout
            Note over DB: Evento continua pendente
        else Consumidor online
            N->>ND: Inserção idempotente por ID
            N-->>W: Confirmação HTTP
            W->>DB: Marcar entregue
        end
    end
```

O outbox dá entrega ao menos uma vez com efeito idempotente no consumidor. Se houver falha entre a confirmação e a marcação local, a próxima tentativa usa o mesmo ID. Não há broker externo. A equivalência com fila do R4 decorre da durabilidade, do desacoplamento temporal e da recuperação demonstrada. Há uma instância de cada serviço no MVP. Uma mensagem permanentemente inválida pode atrasar eventos seguintes no lote. Métricas de backlog e uma fila de mensagens mortas ficam fora desta entrega.

## Modelo de persistência

- **Cadastro.** `accounts`, `auth_challenges`, `sessions`, `jwt_key`, `founding_account`. A conta fundacional continua no banco existente e o vínculo autoral é consultado por contrato.
- **Editorial.** `editorial_credentials`, `credential_areas`, `author_profiles`, `author_avatars`, editais, candidaturas, convites, auditoria e `editorial_outbox`. Um resgate da última utilização bloqueia a linha do convite dentro da transação que concede a credencial.
- **Publicações.** `articles` contém o estado público ou de rascunho e tem `slug` único. `article_revisions` guarda snapshots numerados. `article_working_revisions` guarda a proposta privada com contador próprio e base da versão pública. `article_media` vincula o conteúdo corrente a `editorial_media`. A publicação de revisão troca a seleção de mídias e tags, escreve o histórico e marca a exportação pendente na mesma transação. Os binários permanecem disponíveis ao proprietário e a versão pública só entrega mídias ainda referenciadas.
- **SCAR.** `shares` usa raiz canônica por slug e links derivados com pai persistido. `share_views` deduplica o par `(share_id, visitor_id)`. `views` conta aberturas diretas e `totalViews` é a soma da subárvore. Um visitante pode contar uma vez em cada link diferente. `notification_outbox` registra avisos na mesma transação que registra a visualização.
- **Notificações.** `notifications` registra IDs de evento únicos, destinatário, data e leitura. A reentrega do mesmo evento não cria nova linha.

[Contratos públicos, limites de mídia e documentação de exportação](CURIA-IMPERIALIS.md)

## Matriz de rastreabilidade R1–R10

Fonte oficial. *Atividade Prática Sistemas Distribuídos*, IFBA Campus Eunápolis, seções 7–10, páginas 3–5. Consulte `../referencias/Atividade_Pratica_Sistemas_Distribuidos.pdf` no workspace acadêmico. A matriz registra a verificação no ambiente utilizado.

| Req. | Implementação e componentes | Cenário e evidência | Resultado e limite |
| --- | --- | --- | --- |
| R1 | Quatro processos separados, `compose.yaml`, `GET /health` em cada backend | Reinícios sequenciais em `scripts/test-services.cjs`, pausa de Cadastro com leitura pública ativa no Editorial | Verificado em JVMs. Ciclo de container pendente |
| R2 | `SessionAuthority`, `ServicosRemotos`, `AuthorBinding`, contrato de sessão e autoria em JSON | Credenciais reais no cenário isolado, `401`, `403`, `503` e geração de SCAR canônico | Verificado por HTTP |
| R3 | Quatro esquemas e URLs H2 independentes, quatro volumes Compose | Preservação após reinício usando quatro arquivos temporários separados | Verificado em JVMs. Volumes Compose pendentes |
| R4 | `editorial_outbox`, `notification_outbox`, `EditorialDelivery`, `NotificationPublisher` e `NotificationController` | Consumidor fora durante publicação e visualização. Reinício do Editorial antes da recuperação. Avisos recebidos ao subir consumidor | Verificado como mecanismo de fila equivalente e persistente |
| R5 | Entregadores assíncronos, timeouts de REST e catálogo independente | Aprovação, publicação e visualização persistem sem Notificações. Sessão recebe `503` sem Cadastro | Verificado. Operações autenticadas dependem da disponibilidade do Cadastro |
| R6 | Transação de resgate, trava da credencial para cota e versionamento na revisão | Resgate simultâneo, dois PUTs concorrentes e teste Java de cota | Verificado. Os pares incompatíveis resultaram em `200` e `409` |
| R7 | Curia, Conta, Autor, Tabularium, catálogo e leitura de artigos | Navegador Chromium e Vite com HTTP real, incluindo upload, rascunho, publicação, Conta/Autor e 14 rotas móveis | Verificado no navegador automatizado |
| R8 | `Dockerfile`, `compose.yaml`, `deploy/portal.conf`, instruções de instalação no README | Inspeção do YAML, health checks declarados, volumes separados e limite do Nginx | Implantação pendente. Docker e Podman indisponíveis neste host |
| R9 | `GET /health`, logs Spring, auditoria editorial, logs do consumidor e de entregadores | Quatro endpoints locais responderam após manutenção. Logs identificaram conflito de abertura H2 | Verificado para saúde e logs. Sem painel de métricas |
| R10 | README, [documentação de contratos](CURIA-IMPERIALIS.md), este relatório e [estado da operação](STATUS-OPERACAO-V.md) | Arquitetura, eventos, persistência, endpoints, demonstração, decisões e limitações versionados | Documentação entregue. Evidência Compose permanece pendente |

## Roteiro dos seis testes obrigatórios

1. **Integração REST.** Abra Conta e consulte a credencial. Publique como Centurio e gere um link SCAR. Confirme que a raiz pertence ao autor identificado pelo Editorial e que outro autor recebe `403` ao tentar alterar o artigo.
2. **Falha isolada.** Pare Notificações. Aprove uma candidatura e publique um artigo ilustrado. Abra um link filho SCAR com um visitante novo. A credencial e o artigo devem persistir, e a visualização deve contar imediatamente.
3. **Recuperação.** Reinicie Editorial com Notificações ainda indisponível. Suba Notificações e consulte Conta. Verifique avisos de aprovação, publicação e visualização. Uma segunda consulta deve mostrar um único aviso por evento.
4. **Concorrência.** Emita um convite de uma utilização. Dispare resgates paralelos com usuários de teste diferentes. Confirme uma concessão e um `409`, com saldo zero. Execute também o teste de dois salvamentos concorrentes da Revisio.
5. **Independência.** Reinicie serviços um de cada vez. Ao parar Cadastro, confira a leitura pública no Editorial e o erro temporário da operação autenticada. Ao retomar Cadastro, a sessão existente deve voltar a funcionar.
6. **Persistência em containers.** Em um projeto descartável, registre os IDs de artigo, mídia, perfil, visualização e aviso. Execute `docker compose restart` e consulte os mesmos registros. Remova apenas os containers com `docker compose down`, suba novamente com `docker compose up -d --wait` e compare os resultados preservados nos volumes. A homologação desta última etapa continua pendente no ambiente atual.

Para a demonstração Compose, comece pelo procedimento de instalação nova do README. Use `docker compose stop notificacoes` e `docker compose up -d --wait notificacoes` nos cenários de falha e retorno. Use `docker compose ps`, `docker compose logs --tail 80` e verifique `GET /internal/sessao` no endereço público do portal, que deve responder `404`. Teste `413` com requisição acima do limite e confira a persistência de uma mídia PNG válida. Preserve os volumes nomeados durante a demonstração.

## Registro de execução

- `MAVEN_BIN=mvn scripts/test-curia.sh` em árvore isolada. Build Vite das 14 páginas e quatro pacotes Java. Dez testes Java aprovados, somando Cadastro (1), Editorial (7), SCAR (1) e Notificações (1).
- `node scripts/test-services.cjs` com Chromium configurado. REST, perfil autorizado, identidade reservada/duplicada, autoria preservada, upload multipart, rejeição de SVG e de payload acima de 2 MiB, acervo, recuperação privada, publicação, revisão concorrente, histórico, SCAR, convites, arquivamento, reentrega e reinícios independentes. Exportações `authors.json`, `posts.json`, Markdown e JSON individual conferidas.
- Chromium com o bundle publicado pelo Vite. Upload de capa e corpo, inserção no cursor, prévia autenticada, persistência e reabertura, renderização pública, viagem Conta/Autor, remoção do controle após logout recuperação de alterações após recarga, acervo por teclado, reutilização de imagens, imagem HTTPS, política de YouTube e Vimeo, continuidade da rádio ao alternar ambientes, e carregamento das 14 páginas a 390 px sem transbordamento horizontal. A interface respondeu às 15 combinações de tema e acento. O contraste estimado por sRGB para navegação ativa, botão primário e gradiente dos controles avaliados ficou acima de 4,5:1 após o ajuste final.
- O `npm audit` identificou 15 alertas no lockfile anterior. Após atualizar as versões compatíveis e substituir a dependência transitiva `ws` do ethers por `8.23.0`, a auditoria retornou zero alertas. A suíte final usou instalação limpa pelo novo lockfile. `npm run lint` permaneceu indisponível pela ausência de `eslint.config.*` na árvore.
- Os cinco primeiros cenários obrigatórios foram executados em processos reais. A persistência em arquivo foi verificada após reinício de JVMs. O sexto cenário em containers, o build Compose e o limite do Nginx em execução dependem do ambiente com Docker.

[Evidências de navegador](evidencias/operacao-v/) · [Evidências anteriores](evidencias/curia/)

## Limitações e próximos incrementos

Os backups H2 são integrais e o volume Editorial cresce com os binários e snapshots. O deploy usa dependências com versões declaradas e imagens de base por tag. A reprodução bit a bit exigiria fixar os digests das imagens. Não há exclusão de mídia na interface enquanto versões antigas puderem referenciar os arquivos. A exportação guarda referências. A recuperação do Officium usa o armazenamento da sessão no navegador, enquanto o salvamento servidor é explícito e versionado. A homologação de vídeos verifica o iframe e a política de origem. A reprodução de conteúdo externo depende do provedor. Salvamento automático no servidor, SEO/Open Graph por artigo e gerenciamento de mídias órfãs permanecem pendentes.
