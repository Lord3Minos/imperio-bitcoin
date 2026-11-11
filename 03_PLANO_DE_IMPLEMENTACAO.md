# Plano de implementação do Império Bitcoin

11/11/2026 · Arthur Sandes e Estevão Fernandes · versão pronta em **01/12/2026** · entrega até **05/12/2026**

## Escopo e caminho crítico

A operação principal é publicar um artigo por uma conta de editor, após consultar a raiz do autor no Scar e disputar uma vaga. O navegador acompanha a publicação e o histórico. A mesma publicação alimenta dois consumidores independentes. O caminho crítico é **contrato → publicação REST → transação da última vaga → entrega e consumo → Compose → seis testes**. Tratar autoria, credenciais, persistência e rastreabilidade como parte desse fluxo.

Reaproveitar páginas, estilos, dados de exemplo e o motor de tokens. Manter Talon, Telegram real, pagamentos, audiência real, repasses, AWS e gateway dedicado fora do recorte mínimo. Se houver atraso, reduzir acabamento visual e funcionalidades de produto. Preservar os requisitos e os seis cenários do IFBA.

## Etapas e critérios de aceite

| Etapa e prazo | Responsável sugerido | Dependências | Entrega e critério de conclusão | Como verificar |
| --- | --- | --- | --- | --- |
| 1 · Baseline e reaproveitamento · 12/11 | Arthur e Estevão | Auditoria e acesso à árvore de trabalho | Inventariar arquivos ativos e artefatos, identificar Git interno do frontend, preparar repositório acadêmico com histórico rastreável e excluir binários e segredos. Decidir corrigir ou excluir da carga o artigo sem Markdown | Em cópia limpa, rodar build do frontend e verificar o conjunto de artigos. Registrar versão e teste do Scar. Conferir arquivos rastreados |
| 2 · Contrato e proposta · 13/11 | Ambos. Arthur fecha operação web. Estevão fecha contrato do Scar | Etapa 1 | Acordar IDs, raiz por autor, DTOs, códigos, timeout, eventos e regra de revogação. Encaminhar tema e última vaga ao professor. Confirmar terceiro integrante ou orientação formal | Revisar exemplos de raiz ativa, ausente, revogada e timeout. Registrar decisões e pendências |
| 3 · Publicação REST e UI · 18/11 | Arthur no Editorial e portal. Estevão na API do Scar | Etapa 2 | Dois processos separados. Editorial autentica operador, carrega artigo, consulta Scar e cria publicação. Portal usa catálogo do Editorial e mantém slugs da carga inicial | Publicar pela UI com Scar ativo. Exercitar 422/503 e comprovar ausência de publicação para validação malsucedida |
| 4 · Concorrência e revisão · 20/11 | Arthur, com revisão de Estevão | Etapa 3 e PostgreSQL de desenvolvimento | Atualização atômica de vagas, publicação, idempotência e outbox na mesma transação. Revisão com versão esperada e histórico. A regra da última vaga é a proposta a validar com o professor | Dois POST simultâneos retornam 201 e 409. Repetir a chave vencedora e confirmar uma gravação. Forçar falha de escrita e conferir rollback da vaga |
| 5 · Eventos e consumidores · 24/11 | Arthur no publicador e outbox. Estevão em RabbitMQ, Scar e Notificações | Contrato da etapa 2 e gravações da etapa 4 | Filas duráveis separadas, mensagem persistente, confirmação de envio e consumo, deduplicação e fila de erro. Scar grava o vínculo editorial. Notificações grava aviso local | Parar e retomar cada consumidor, reentregar o mesmo evento e entregar revisão antes do pai. Verificar recuperação e ausência de efeito duplicado |
| 6 · Implantação e operação · 27/11 | Estevão, com teste de instalação por Arthur | Etapas 3–5 | Compose, volumes, migrações e credenciais por banco. Health e logs por serviço. README com comandos e variáveis de exemplo. Começar o esqueleto do Compose após a etapa 2 para reduzir risco de integração | Instalação em clone limpo, saúde de cada serviço, reinício isolado e consulta persistente |
| 7 · Demonstração e evidências · 30/11 | Arthur conduz integração e concorrência. Estevão conduz falha, recuperação e persistência. Ambos conduzem independência | Etapa 6 | Executar os seis testes. Guardar comandos, logs, capturas e IDs. Documentar limitações observadas e corrigir falhas que afetem o aceite | Repetir o roteiro com dados fictícios e registrar resultado, data e commit por cenário |
| 8 · Fechamento · 01/12 | Ambos | Etapa 7 | Código, tag, README, diagrama, endpoints, eventos, bancos, evidências e relatório breve. Cada integrante consegue explicar a própria contribuição | Validar R1–R10 contra evidências e ensaiar ao vivo. Conferir clone limpo a partir da tag |
| 9 · Entrega · até 05/12 | Ambos | Versão pronta em 01/12 | Usar o intervalo como margem para correções do ensaio. Entregar link e materiais pelo canal confirmado | Reexecutar testes afetados e conferir o pacote de entrega |

## Pontos de integração entre as pessoas

### Arthur Sandes

Define as rotas de catálogo, publicação, revisão e histórico. Cuida da sessão e permissão de editor e obtém `operadorId` no servidor. Implementa a carga inicial dos artigos, a consulta síncrona ao Scar, a reserva de vaga e a outbox. Na UI, adapta as páginas existentes para o catálogo dinâmico e o acompanhamento da publicação. Verifica que uma falha anterior ao commit não consome vaga e que o histórico distingue publicação confirmada de rastreabilidade pendente.

### Estevão Fernandes

Adapta o Scar preservando a linhagem de tokens. Entrega a consulta interna de raiz por autor e a trilha por publicação/revisão. Configura migrações, banco do Scar, deduplicação de eventos e política de reprocessamento. Constrói Notificações com aviso local e deduplicação. Configura filas RabbitMQ, volumes, bancos lógicos, health checks e Compose. Demonstra consumo após retomada, persistência e reinício isolado. Arthur valida o ambiente a partir do README.

### Decisões em conjunto até 13/11

- **Contrato de rede.** IDs estáveis, rotas, erros e timeout. Definir a representação da raiz sem expor o valor usado por rotas legadas.
- **Vaga e revisão.** Confirmar a última vaga da edição como disputa principal. Slot único de destaque é alternativa se o professor pedir uma regra mais próxima do domínio.
- **Rastreabilidade.** Confirmar quando registrar um evento autorizado cuja raiz foi revogada depois, e como o histórico apresenta pendência e falha terminal. Política sugerida na auditoria.
- **Equipe e entrega.** Confirmar tema, composição, horário e canal com o professor. Registrar atribuições no GitHub quando a composição estiver definida.

## Checklist de entrega

- [ ] Link GitHub com histórico de contribuições e referência da versão demonstrada.
- [ ] Compose, migrações, dados fictícios, volumes e `.env.example`.
- [ ] README com pré-requisitos, instalação, endpoints, fluxo de eventos e passos para limpar ou repor apenas dados de teste.
- [ ] Diagrama atualizado, propriedade de dados, autenticação de editor, timeout, regra de concorrência e política de reentrega.
- [ ] Evidências dos seis testes e roteiro de demonstração ao vivo.
- [ ] Relato breve de dificuldades, decisões e limitações, com requisitos pendentes identificados caso existam.

## Resumo executivo

- **Aproveitar imediatamente:** interface Vite, conteúdo e perfis, compilador como fonte para carga inicial, motor pai/filho do Scar e endpoint de saúde.
- **Implementar:** Editorial, Notificações, contrato de raiz, persistência durável, API dinâmica, disputa atômica, trilha editorial, outbox, fila, Compose e evidências.
- **Confirmar com o professor:** tema fora do catálogo, regra de capacidade, terceiro integrante e condições de entrega.
- **Corrigir na proposta:** separar validação de autoria e registro posterior, explicitar catálogo único, alinhar proxy e build e descrever estados pendentes sem confundir plano com comprovação.
- **Próximo passo técnico:** escrever em conjunto o contrato Editorial–Scar, com exemplos de raiz ativa, inexistente, revogada e timeout. Em seguida, implementar uma publicação real por REST antes de integrar o broker.

Referências: [auditoria técnica](01_AUDITORIA_TECNICA.md), [guia do Estevão](02_GUIA_SIMPLIFICADO_ESTEVÃO.md), proposta acadêmica em DOCX e enunciado do IFBA, §§7–10.
