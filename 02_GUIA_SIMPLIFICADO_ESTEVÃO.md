# IMPÉRIO BITCOIN — GUIA SIMPLIFICADO DE ARQUITETURA E IMPLEMENTAÇÃO

Guia para Estevão Fernandes · 11/11/2026

## 1. O que é o projeto e o que a disciplina exige

O Império Bitcoin publica notícias, análises e debates e foi pensado para reunir serviços do grupo. O recorte do semestre é uma publicação editorial que registra **quem escreveu, quem publicou e quem revisou**. O IFBA exige três serviços independentes, REST com JSON, dados próprios por serviço, fila, tolerância a falhas, concorrência, interface, implantação reproduzível, saúde/logs e documentação. Os seis cenários obrigatórios precisam ser executados ao vivo com evidências. O tema fora do catálogo depende da aprovação do professor.

## 2. O que já temos funcionando

O frontend lê artigos compilados de Markdown, exibe o autor e organiza as categorias. O build foi confirmado em cópia temporária. Falta o Markdown de um dos cinco registros do índice. O JAR existente do Scar respondeu às rotas de saúde, criação de raiz e filho, consulta de árvore e revogação em teste local. Ele usou H2 em memória. Consulte as evidências na [auditoria](01_AUDITORIA_TECNICA.md).

## 3. O que ainda precisamos desenvolver

Construir o Editorial e Notificações, ligar os registros do Scar a autores e artigos, acrescentar publicação e histórico na interface, configurar banco durável, fila e Compose, e ensaiar os testes. O recorte acadêmico usa avisos locais e contas fictícias. Talon, envio pelo Telegram, audiência real, pagamentos e cálculo de repasses ficam para o produto futuro.

## 4. Os três microsserviços

```text
Portal Vite ── HTTP ──► Editorial ── REST/JSON ──► Scar
                            │                       ▲
                       banco + outbox               │ fila do Scar
                            ▼                       │
                         RabbitMQ ──────────────────┘
                            │ fila de avisos
                            ▼
                       Notificações
```

- **Editorial** possui artigo, versão e vaga. Decide se a publicação é aceita.
- **Scar** possui raiz e trilha de tokens. Responde à consulta de autoria e registra os fatos editoriais recebidos.
- **Notificações** possui o histórico de avisos. Pode parar e retomar enquanto Editorial continua publicando.

Cada serviço tem processo e banco lógico próprios. Vite é a interface. RabbitMQ é infraestrutura de mensagens.

## 5. Como vai funcionar o Editorial

O serviço novo autentica a conta de teste, obtém o operador da sessão e verifica permissão. Carrega o artigo, identifica o autor, consulta o Scar e tenta reservar uma vaga. Em uma única transação local confirma a publicação e registra um evento pendente na outbox. A interface passa a buscar lista, detalhe e histórico no Editorial. Os artigos Markdown existentes entram como carga inicial, com mapeamento dos IDs e slugs e tratamento explícito do registro sem arquivo. Depois da carga, as publicações e revisões são feitas pela API.

## 6. Como funciona o Scar hoje

[TokenController](scar-backend/src/main/java/com/scar/scar/controller/TokenController.java) encaminha as rotas para [TokenService](scar-backend/src/main/java/com/scar/scar/service/TokenService.java). `POST /tokens/new` cria um UUID ativo sem pai. `POST /tokens/use` deriva um filho de pai ativo e grava o IP informado pelo solicitante. `GET /tokens/tree` sobe até a raiz e devolve os descendentes. `POST /tokens/revoke` revoga o token indicado. Um filho já ativo continua ativo após a revogação do pai. `/tokens/info` e `/tokens/status` consultam dados e estado. O modelo tem campo para usuário, mas o fluxo atual não o preenche. Ainda não há vínculo editorial nem autenticação de editor.

## 7. O que vai mudar no Scar

Preservar o motor pai/filho. Adicionar vínculo estável entre autor e raiz, consulta interna da raiz, trilha por artigo/publicação/versão e consumidor de eventos. Uma publicação gera um filho da raiz e as revisões ficam sob o nó da publicação. A trilha guarda autor, operador, instante e ID de evento. Para reentrega, gravar efeito e ID processado na mesma transação. Proteger rotas administrativas e usar DTOs que exponham só o necessário. Uma raiz revogada impede validações novas. Um evento já aceito é histórico e deve seguir a política acordada de registro, mesmo que a raiz seja revogada entre a validação e o consumo.

## 8. Como Editorial e Scar conversam

Exemplo **ilustrativo**, com IDs abreviados para leitura. Editorial chama `GET /autores/a1/raiz` no Scar e recebe HTTP 200.

```json
{"autorId":"a1","raizId":"r1","status":"ACTIVE"}
```

O Editorial verifica o vínculo e o estado da raiz. Se não existir raiz válida, devolve 422 ao navegador. Se o Scar não responder no tempo previsto de dois segundos, devolve 503 e conserva a vaga. A referência da raiz não funciona como senha de editor. As rotas e os DTOs finais devem ser acordados entre Arthur e Estevão.

## 9. Como os eventos passam pelo RabbitMQ

A outbox é uma tabela do Editorial com eventos ainda por encaminhar. Um processo do próprio Editorial envia eventos pendentes em segundo plano. Só marca o envio após confirmar a entrega ao broker e o roteamento. O RabbitMQ encaminha `ArtigoPublicado` para duas filas duráveis, uma do Scar e outra de Notificações. `ArtigoRevisado` vai à fila do Scar. Usar mensagens persistentes e confirmar consumo depois da gravação no banco. Exemplo ilustrativo, com IDs abreviados:

```json
{
  "schemaVersion": 1, "eventId": "e1", "eventType": "ArtigoPublicado",
  "artigoId": "art1", "publicacaoId": "p1", "versao": 1,
  "autorId": "a1", "operadorId": "editor1", "raizId": "r1",
  "ocorridoEm": "2026-11-27T13:00:00Z"
}
```

## 10. Como funcionam as Notificações

O consumidor recebe `ArtigoPublicado`, grava um aviso local com referência ao artigo e confirma a mensagem. Uma chave única por evento impede aviso duplicado. O histórico pode ser consultado pela API na demonstração. Com o serviço parado, a fila acumula mensagens. Ao voltar, ele continua do ponto pendente.

## 11. Como organizar os bancos

Um servidor PostgreSQL pode hospedar três bancos lógicos com credenciais separadas. Editorial escreve artigos, versões, vagas e outbox. Scar escreve tokens, vínculos e deduplicação. Notificações escreve avisos e deduplicação. Um serviço consulta outro por contrato de rede. Migrações versionadas criam os esquemas e volumes conservam os dados após reinício. O H2 do Scar atual serve como referência local, mas o JAR testado não conserva dados entre processos.

## 12. Ferramentas e onde entram

| Ferramenta | Função e motivo | Uso e estado |
| --- | --- | --- |
| HTML, CSS, JavaScript e Vite | Manter o portal e gerar arquivos estáticos sem reescrever a interface | Já configurados. Navegador lê JSON estático hoje e chamará Editorial |
| Markdown, gray-matter e marked | Reaproveitar o conteúdo editorial em arquivos e convertê-lo para HTML | Já usados no compilador. Servem de fonte da carga inicial |
| Java 17 e Spring Boot | Reaproveitar o Scar e usar o mesmo ecossistema nos serviços novos | Scar existente. Editorial e Notificações por criar |
| Maven Wrapper | Fixar e executar o build Java e seus testes | Já no Scar. Hoje também dispara o build do Vite com Node incompatível |
| Node e npm | Rodar Vite e o compilador do portal | Já no frontend. Fixar versão compatível com o lockfile |
| REST/JSON | Fazer consulta síncrona com resposta e código HTTP | API do Scar existente. Contrato Editorial–Scar por implementar |
| Spring Data JPA e H2 | Mapear entidades e rodar banco embarcado | Presentes no Scar. Teste do JAR mostrou H2 em memória |
| PostgreSQL e migrações | Garantir dados duráveis e esquemas reproduzíveis | Propostos. Cada serviço recebe seu banco e credencial |
| RabbitMQ | Entregar eventos com consumidor temporariamente parado | Proposto. Editorial produz, Scar e Notificações consomem |
| Outbox | Gravar a publicação e a intenção de enviar o evento na mesma transação | Tabela e publicador ainda por implementar no Editorial |
| Docker e Compose | Empacotar e orquestrar processos, rede e volumes | Propostos. Compose inicia os três serviços, banco e broker |
| Git e GitHub | Registrar contribuições, revisões, versão final e evidências | Git interno no frontend. Repositório acadêmico unificado ainda precisa ser confirmado |

## 13. Como iniciar localmente

**Hoje**, a partir da raiz, rode o portal em um terminal. Use uma versão de Node que satisfaça o lockfile, como a linha 22 a partir de 22.13 ou a versão 26 usada no teste.

```bash
cd imperio-frontend
npm ci
npm run dev
```

Abra `http://localhost:5173`. O conteúdo atual funciona em arquivos. O build padrão tolera o Markdown ausente e o modo estrito falha. Para experimentar o Scar, em outro terminal a partir da raiz, use o JAR já disponível nesta pasta com Java 17:

```bash
java -jar scar-backend/target/scar-0.0.1-SNAPSHOT.jar --server.address=127.0.0.1
curl -fsS http://localhost:8080/health
```

Esse JAR pré-compilado foi testado localmente em porta temporária. A receita do README com Maven ainda precisa ser validada a partir das fontes, considerando a versão Node fixada no POM. **Na versão acadêmica**, o fluxo previsto é copiar `.env.example`, subir com `docker compose up --build -d` e checar `docker compose ps`. Esses comandos dependem de arquivos e serviços que ainda serão criados.

## 14. Como publicar do começo ao fim

Exemplo **ilustrativo**: Ana escreveu o artigo e Bruno, editor autenticado, publica. O navegador envia `POST /api/artigos/art1/publicacoes` com `Idempotency-Key: publicar-art1` e corpo `{"edicaoId":"dia-27"}`. Editorial identifica Bruno pela sessão, consulta a raiz de Ana e tenta reservar a última vaga. Se confirmar, retorna 201 com `{"publicacaoId":"p1","rastreabilidade":"PENDENTE"}`. A publicação já pode ser lida. Scar cria o vínculo quando processar o evento. Notificações grava o aviso. O histórico passa a mostrar `REGISTRADO` após consultar a confirmação do Scar.

## 15. Como revisar e registrar a alteração

Bruno envia uma revisão com o novo texto e a versão esperada. Editorial guarda a nova versão e `ArtigoRevisado` na mesma transação. A revisão não consome vaga de publicação. Se a versão esperada já estiver desatualizada, a resposta é 409. No Scar, o evento aponta para a publicação já registrada. O histórico mostra a sequência pelo número de versão.

## 16. Falhas, duplicatas e concorrência

- **Notificações fora do ar.** O artigo é publicado. A fila fica pendente e o aviso aparece após a volta.
- **Scar indisponível antes da validação.** O catálogo segue disponível e a tentativa de publicar recebe 503. Depois do commit, falhas do consumidor do Scar deixam o registro pendente.
- **Rastreabilidade.** `PENDENTE` cobre fila e indisponibilidade temporária. `REGISTRADO` exige confirmação no Scar. `FALHA_DE_REGISTRO` exige falha terminal identificada, com possibilidade de investigação e reprocessamento.
- **Duplicata ou evento fora de ordem.** Deduplicar por `eventId`. Se uma revisão chegar antes do pai, tentar de novo com atraso e limite. Mensagem inválida vai à fila de erro.
- **Última vaga.** Duas solicitações diferentes competem por uma atualização atômica no banco. Apenas uma confirma. Repetição da mesma solicitação usa a chave de idempotência e não consome outra vaga.

## 17. Como executar os seis testes do IFBA

Na versão final, carregar dois editores e artigos fictícios, raiz ativa e edições com capacidade conhecida. Usar uma edição limpa no teste de concorrência.

1. **Integração.** Publicar pela interface. Capturar 201 e logs da chamada REST com o mesmo ID de correlação.
2. **Falha isolada.** Executar `docker compose stop notificacoes` e publicar. Conferir o artigo visível e a mensagem pendente.
3. **Recuperação.** Executar `docker compose start notificacoes`. Consultar um aviso. Reentregar o mesmo evento e confirmar que o total não cresce.
4. **Concorrência.** Disparar dois POST em paralelo para a última vaga, com artigos e chaves diferentes. Conferir 201, 409 e uma publicação.
5. **Independência.** Parar somente o Scar. Conferir leitura e 503 na escrita. Subir o Scar sem reiniciar os demais e repetir a escrita.
6. **Persistência.** Registrar os IDs, rodar `docker compose down` sem excluir volumes, subir a pilha e consultar artigo, árvore e aviso com os mesmos IDs.

Nomes de serviços e rotas são ilustrativos até o Compose e o contrato existirem. Guardar requisições, logs e capturas associados ao commit. Estes são passos de aceitação futuros.

## 18. Divisão de trabalho

**Arthur** assume Editorial, API e interface de publicação, integridade de vagas, chamada REST e testes de integração/concorrência. **Estevão** assume adaptação do Scar, consumo dos eventos, Notificações, RabbitMQ, bancos e Compose, com testes de falha, recuperação e persistência. Ambos fecham o contrato, revisam o código e ensaiam. Confirmar tema, regra de capacidade e terceiro integrante com o professor.

## 19. Cronograma e prioridades

- **13/11** · Fechar contratos e encaminhar proposta e equipe.
- **20/11** · Publicar via REST, com última vaga protegida.
- **27/11** · Integrar fila, consumidores, persistência e Compose.
- **01/12/2026** · Versão final pronta, seis testes executados e evidências anexadas.
- **05/12/2026** · Limite de entrega. Reservar o intervalo para correções e conferência.

## 20. Glossário

- **Raiz e filho** · Tokens ligados por parentesco. Na proposta, autor tem raiz e publicação ganha um descendente.
- **Operador** · Pessoa autenticada que executou uma ação editorial, inclusive em artigo de outro autor.
- **REST e JSON** · Chamada HTTP e formato dos dados trocados.
- **Outbox e broker** · Tabela de eventos pendentes e servidor que entrega esses eventos às filas.
- **Idempotência** · Repetir a operação com a mesma identidade sem duplicar seus efeitos.
- **Consistência eventual** · O artigo pode estar publicado enquanto o registro no Scar e o aviso ainda estão pendentes.
- **Commit e rollback** · Confirmação ou reversão das gravações de uma transação.
- **Migração e volume** · Evolução versionada do esquema e armazenamento que sobrevive ao contêiner.
- **Health check e ID de correlação** · Verificação de saúde e identificador que conecta registros de uma mesma operação.
