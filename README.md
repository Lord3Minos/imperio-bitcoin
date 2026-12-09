# Império Bitcoin

Portal de notícias desenvolvido para a disciplina de **Sistemas Distribuídos**. O visitante pode ler publicações e consultar perfis públicos. Com uma conta, pode publicar, compartilhar notícias por links rastreáveis e acompanhar visualizações e notificações.

[Funcionalidades](#funcionalidades) · [Arquitetura](#arquitetura) · [Como executar](#como-executar) · [Fluxo demonstrado](#fluxo-demonstrado) · [Diagramas](#diagramas) · [Requisitos](#requisitos-do-sistema) · [Equipe](#equipe)

## Funcionalidades

| Área | O que o portal oferece |
| --- | --- |
| **Leitura pública** | Feed cronológico de notícias e compartilhamentos, com texto, fotos e acesso ao perfil de quem publicou ou compartilhou. |
| **Cadastro e conta** | Criação de conta, login por desafio assinado no navegador com a credencial derivada da frase BIP-39, encerramento de sessão e migração de credenciais antigas. |
| **Publicação** | Criação de notícias pelo feed ou pelo próprio perfil. A publicação aceita título, descrição e até quatro fotos PNG ou JPEG. |
| **Perfil** | Exibição de nome, foto, bio, publicações e compartilhamentos. O titular pode editar seus dados e consultar as visualizações de cada notícia e o total do perfil. |
| **Compartilhamento** | Geração de links rastreáveis e recompartilhamento com vínculo ao link de origem. O cartão identifica quem compartilhou e preserva o autor da notícia. |
| **Notificações** | Caixa individual com avisos de publicação, compartilhamento e visualização, consulta sob demanda e marcação como lida. |

## Arquitetura

O frontend usa Vite e JavaScript. O Editorial é a API do portal e coordena as chamadas HTTP aos três microsserviços Spring Boot. Cada back-end usa seu próprio banco H2 em arquivo, com acesso por JDBC.

Veja o [diagrama de componentes do sistema integrado](#diagrama-de-componentes-do-sistema-integrado) para acompanhar as chamadas HTTP e o acesso aos bancos.

| Aplicação | Porta padrão | Responsabilidade |
| --- | --- | --- |
| [imperio-frontend](imperio-frontend/) | 5173 | Interface pública e autenticada. O proxy do Vite encaminha `/api` ao Editorial no ambiente de desenvolvimento. |
| [imperio-back-end](imperio-back-end/) | 8080 | Feed, catálogo, perfis, notícias, fotos, métricas editoriais e integração com os microsserviços. |
| [cadastro-back-end](cadastro-back-end/) | 8081 | Contas, desafios de autenticação, sessões JWT e consultas internas de identidade. |
| [Compartilhamento-back-end](Compartilhamento-back-end/) | 8082 | Árvore de links, contagem por visitante e link, métricas por notícia e envio de avisos de visualização. |
| [notificacao-back-end](notificacao-back-end/) | 8083 | Recepção idempotente de avisos, caixa por destinatário e registro de leitura. |

O Editorial consulta o Cadastro para autenticar contas e identificar destinatários. O Compartilhamento também valida sessões no Cadastro e consulta a autoria da notícia no Editorial antes de criar um link. Editorial e Compartilhamento enviam eventos ao Notificações, que valida a sessão do destinatário ao receber consultas ou pedidos de marcação de leitura. Os esquemas H2 ficam nas respectivas pastas de serviço.

### Autoria e cálculo de visualizações

Cada notícia rastreável tem uma raiz canônica vinculada ao autor original. O Compartilhamento conta a leitura uma vez por par **link e identificador de visitante**. O total de um link soma as leituras nele e em seus descendentes. Por exemplo, uma leitura na raiz, duas no filho e três no neto resultam em seis visualizações na raiz.

No perfil, o Editorial combina as visualizações rastreadas com as leituras diretas. Quando o mesmo visitante abriu a notícia diretamente e também pelo link raiz, a leitura direta já representada na raiz é deduplicada. O total do perfil soma as notícias atribuídas à conta. A métrica se refere aos registros por navegador e link.

### Entrega de notificações

Publicações e compartilhamentos geram avisos editoriais às contas registradas, incluindo a conta da ação quando ela consta da lista consultada. Uma visualização rastreada inédita gera aviso para o dono do link. O Editorial avisa o autor nas leituras diretas inéditas e nas leituras rastreadas inéditas que reconhece como vindas de um link de terceiro.

Editorial e Compartilhamento mantêm os eventos pendentes em seus bancos até a entrega. O Notificações deduplica reenvios equivalentes pelo ID e conserva a primeira data de leitura. Quando Compartilhamento está indisponível, o Editorial usa sua contagem local. Quando o Editorial está indisponível e o catálogo compilado está disponível, o frontend apresenta o acervo.

## Como executar

Use um JDK compatível com o alvo **Java 17** e **Node.js 22.13 ou posterior na série 22**. Use a mesma cópia do projeto para executar todas as aplicações. A etapa `predev` do Vite gera o catálogo Markdown que o Editorial consulta.

Em um terminal aberto na raiz do projeto, execute o frontend.

```bash
cd imperio-frontend
npm ci
npm run dev
```

Em quatro terminais separados, cada um aberto na raiz do projeto, execute um back-end.

```bash
cd cadastro-back-end && ./mvnw spring-boot:run
cd Compartilhamento-back-end && ./mvnw spring-boot:run
cd notificacao-back-end && ./mvnw spring-boot:run
cd imperio-back-end && ./mvnw spring-boot:run
```

Abra o endereço exibido pelo Vite. Com a configuração padrão, o feed fica em [http://localhost:5173/noticias.html](http://localhost:5173/noticias.html). A raiz do portal também encaminha para o feed.

<details>
<summary>Configuração local e verificação dos serviços</summary>

- Cada back-end oferece `GET /health` na própria porta. É possível consultar as quatro respostas com `curl`.
- O Maven Wrapper baixa as dependências na primeira execução. Cada back-end também pode ser empacotado com `./mvnw clean package` e executado por JAR a partir da pasta do serviço.
- Os bancos H2 padrão ficam em `data/` dentro das pastas de cada back-end. A persistência após reiniciar depende da conservação desses arquivos.
- `SERVER_PORT` e `SERVER_ADDRESS` configuram porta e endereço de escuta. `EDITORIAL_URL`, `CADASTRO_URL`, `COMPARTILHAMENTO_URL` e `NOTIFICACAO_URL` configuram os destinos HTTP.
- `IMPERIO_CATALOG` aponta para o catálogo compilado, e `IMPERIO_AUTHOR_ACCOUNTS` vincula um autor do acervo Markdown a uma conta. As notícias publicadas pelo portal usam o vínculo da própria sessão.
- Em ambiente compartilhado, configure a mesma chave privada em `IMPERIO_INTERNAL_KEY` nos quatro serviços, sirva as rotas públicas por HTTPS e mantenha `/internal/*` na rede privada.

```bash
curl -fsS http://127.0.0.1:8080/health
curl -fsS http://127.0.0.1:8081/health
curl -fsS http://127.0.0.1:8082/health
curl -fsS http://127.0.0.1:8083/health
curl -fsS http://127.0.0.1:8080/api/feed
```

</details>

## Fluxo demonstrado

As capturas em `Para_README/Prints` registram a navegação como visitante, a entrada na conta, a publicação da notícia de exemplo sobre o Drex, seu compartilhamento e os avisos recebidos.

### 1. Ler notícias e visitar perfis

O visitante abre o feed com as opções **Notícias** e **Entrar**. No cartão de um compartilhamento, a identificação no topo leva ao perfil de quem compartilhou. A informação da autoria original permite abrir também o perfil de quem publicou.

[![Feed público do Império Bitcoin com uma notícia compartilhada](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-57-33.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-57-33.png)

*Feed público com a indicação de quem compartilhou a notícia.*


<details>
<summary>Ver a notícia original, a notícia rastreada e os perfis públicos</summary>

[![Feed público com o cartão da publicação original e entradas do acervo](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-57-49.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-57-49.png)

*O feed também inclui publicações originais e itens do acervo.*

[![Detalhe de uma notícia acessada pelo link rastreável](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-58-32.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-58-32.png)

*O detalhe mostra o conteúdo da notícia e identifica a origem do compartilhamento.*

[![Perfil público do compartilhador na aba Compartilhamentos](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-58-47.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-58-47.png)

*A aba Compartilhamentos do perfil público reúne os links criados por essa conta.*

[![Perfil público do autor com a sua publicação original](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-59-06.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2011-59-06.png)

*O perfil do autor apresenta seus dados públicos e a publicação original.*


</details>

### 2. Criar uma conta e entrar

Na tela **Sua conta**, a pessoa escolhe um nome de usuário e clica em **Gerar frase de acesso**. O navegador mostra a frase de 12 palavras. A pessoa guarda a frase e a usa em **Entrar**. O navegador então assina o desafio, e o Cadastro valida a assinatura e devolve a sessão.

As capturas de 11h59min49s, 12h00min18s e 12h00min46s mostram a frase da conta de demonstração. Essa etapa está descrita em texto para proteger a credencial. As imagens abaixo retomam a sequência após o login, com **Notificações**, **Perfil**, **Sair** e **Nova notícia** disponíveis.

[![Feed autenticado com botão Nova notícia](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-00-55.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-00-55.png)

*As opções da sessão autenticada aparecem no cabeçalho, e o feed oferece Nova notícia.*


<details>
<summary>Ver a navegação autenticada com a foto do perfil</summary>

[![Feed autenticado com a foto na opção Perfil](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-02-35.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-02-35.png)

*A foto da conta aparece junto ao atalho Perfil na navegação.*


</details>

### 3. Publicar uma notícia e consultar o próprio perfil

Em **Nova notícia**, a pessoa informa o título e pelo menos uma descrição ou foto. A sequência registra o preenchimento com o exemplo **O FIM do DREX?**, a seleção de um arquivo PNG e a exibição do conteúdo publicado. O Editorial salva a notícia e a mídia no seu H2. No perfil do autor, a publicação também aparece em **Publicações**, ao lado das ações **Nova notícia** e **Editar perfil**.

[![Notícia sobre o Drex publicada no feed, com resumo e imagem](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-17.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-17.png)

*Cartão da notícia recém-publicada, com autoria, descrição e foto.*


<details>
<summary>Ver edição, anexo, leitura da notícia e publicações do autor</summary>

[![Formulário Nova notícia com título, descrição e prévia de imagem](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-11-31.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-11-31.png)

*Preenchimento do título e da descrição no formulário com a prévia da imagem selecionada.*

[![Formulário Nova notícia com arquivo PNG selecionado](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-13-45.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-13-45.png)

*Seleção do PNG e conferência da prévia antes de publicar.*

[![Página de leitura da notícia sobre o Drex após publicar](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-02.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-02.png)

*A página da notícia apresenta o texto completo e a identificação de autoria.*

[![Perfil do autor com ações Nova notícia e Editar perfil](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-43.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-43.png)

*No próprio perfil, o autor pode editar seus dados e ver suas publicações.*


</details>

### 4. Compartilhar como outra conta

Uma segunda conta vê **Compartilhar** na publicação. Após a ação, o cartão apresenta **Ver compartilhamento** e **Copiar link**. O perfil dessa conta passa a mostrar o item compartilhado ao lado de suas próprias publicações, com a autoria original indicada.

[![Cartão da notícia após compartilhar, com ações Ver compartilhamento e Copiar link](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-15-38.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-15-38.png)

*Após o compartilhamento, o portal oferece o link rastreável e a opção de copiá-lo.*


<details>
<summary>Ver a ação antes de compartilhar e a presença do item no perfil</summary>

[![Notícia de outro autor com a opção Compartilhar](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-15-16.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-15-16.png)

*A publicação vista por outra conta oferece o botão Compartilhar.*

[![Perfil de quem compartilhou com o item compartilhado e uma publicação própria](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-16-06.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-16-06.png)

*O perfil mostra o compartilhamento e a publicação própria, com as respectivas autorias.*


</details>

### 5. Conferir avisos e visualizações

Na primeira captura, a caixa do autor mostra avisos de publicação e visualização. Na captura posterior ao compartilhamento, ela inclui **Notícia compartilhada** e o quadro da notícia passa de uma para duas visualizações no exemplo. Cada aviso oferece **Ver notícia** quando há referência e **Marcar como lida** quando está pendente de leitura.

[![Caixa do autor com avisos de publicação, compartilhamento e visualizações](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-16-32.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-16-32.png)

*A caixa inclui o aviso de compartilhamento e o quadro de visualizações da notícia.*


<details>
<summary>Ver a caixa de avisos antes do compartilhamento</summary>

[![Caixa de notificações do autor antes do compartilhamento](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-25.png)](Para_README/Prints/Prints%20das%20telas%20do%20trabalho%20de%20paranhos/Screenshot%20From%202026-12-08%2012-14-25.png)

*A caixa mostra o aviso de publicação e o primeiro aviso de visualização.*


</details>

## Diagramas

Os 16 arquivos de [Para_README/Diagramas](Para_README/Diagramas/) estão agrupados por serviço e pela visão integrada. Os diagramas de classes mostram as responsabilidades no código. Os de casos de uso (DCU) mostram os atores e suas operações. Os de banco de dados mostram tabelas e relações, e o de componentes mostra a comunicação entre aplicações. Clique em uma imagem para abrir o arquivo original.

### Cadastro

Centraliza a identidade. O fluxo passa por desafio assinado, cadastro ou login e armazenamento da sessão.

#### Diagrama de classes

[![Classes do Cadastro](Para_README/Diagramas/Cadastro/Diagrama%20de%20Classe.png)](Para_README/Diagramas/Cadastro/Diagrama%20de%20Classe.png)

AccountsController delega a Accounts, que usa Credenciais e JwtSessions para verificar a prova e gerenciar a sessão.

#### Diagrama de casos de uso

[![Casos de uso do Cadastro](Para_README/Diagramas/Cadastro/Diagrama%20de%20Casos%20de%20Uso.png)](Para_README/Diagramas/Cadastro/Diagrama%20de%20Casos%20de%20Uso.png)

O Editorial encaminha operações de conta. Editorial, Compartilhamento e Notificações consultam a sessão pelas rotas internas.

#### Diagrama de banco de dados

[![Banco H2 do Cadastro](Para_README/Diagramas/Cadastro/Diagrama%20de%20Banco%20de%20Dados.png)](Para_README/Diagramas/Cadastro/Diagrama%20de%20Banco%20de%20Dados.png)

accounts se relaciona com sessions pela chave da conta. auth_challenges guarda os desafios e jwt_key guarda a chave de assinatura.

### Compartilhamento

Mantém os links rastreáveis, seu parentesco e as contagens. A visualização inédita grava um evento para entrega posterior.

#### Diagrama de classes

[![Classes do Compartilhamento](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Classe.png)](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Classe.png)

ShareController chama ShareService e ServicosRemotos. NotificationPublisher tenta entregar os avisos pendentes.

#### Diagrama de casos de uso

[![Casos de uso do Compartilhamento](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Casos%20de%20Uso.png)](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Casos%20de%20Uso.png)

O Editorial cria links, consulta métricas e envia leituras. O Cadastro informa a sessão e o Editorial informa a autoria.

#### Diagrama de banco de dados

[![Banco H2 do Compartilhamento](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Banco%20de%20Dados.png)](Para_README/Diagramas/Compartilhamento/Diagrama%20de%20Banco%20de%20Dados.png)

shares referencia o link pai. share_views deduplica a leitura por link e visitante, e notification_outbox preserva os envios pendentes.

### Notificações

Recebe avisos dos emissores, organiza a caixa por destinatário e mantém o estado de leitura.

#### Diagrama de classes

[![Classes de Notificações](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Classes.png)](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Classes.png)

NotificationController usa NotificationService para persistir e CadastroClient para confirmar a identidade do destinatário.

#### Diagrama de casos de uso

[![Casos de uso de Notificações](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Casos%20de%20Uso.png)](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Casos%20de%20Uso.png)

Editorial e Compartilhamento enviam eventos, e o Editorial consulta ou marca avisos em nome da pessoa autenticada.

#### Diagrama de banco de dados

[![Banco H2 de Notificações](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Banco%20de%20Dados.png)](Para_README/Diagramas/Notifica%C3%A7%C3%A3o/Diagrama%20de%20Banco%20de%20Dados.png)

notifications guarda destinatário, tipo, conteúdo, referências opcionais e a primeira data de leitura.

### Editorial

Atende o frontend e reúne os dados dos microsserviços para montar feed, perfis, publicações e métricas.

#### Diagrama de classes

[![Classes do Editorial](Para_README/Diagramas/Editorial/Diagrama%20de%20Classe.png)](Para_README/Diagramas/Editorial/Diagrama%20de%20Classe.png)

Os controladores de feed, catálogo, perfis e portal chamam os serviços locais. EditorialClients concentra as chamadas REST.

#### Diagrama de casos de uso

[![Casos de uso do Editorial](Para_README/Diagramas/Editorial/Diagrama%20de%20Casos%20de%20Uso.png)](Para_README/Diagramas/Editorial/Diagrama%20de%20Casos%20de%20Uso.png)

Visitantes e contas autenticadas usam a API do portal. Cadastro, Compartilhamento e Notificações são externos a essa fronteira.

#### Diagrama de banco de dados

[![Banco H2 do Editorial](Para_README/Diagramas/Editorial/Diagranma%20de%20Banco%20de%20Dados.png)](Para_README/Diagramas/Editorial/Diagranma%20de%20Banco%20de%20Dados.png)

O Editorial armazena perfis, artigos e fotos, o espelho de links, os registros de visualização e os avisos pendentes.

### Sistema integrado

Os diagramas abaixo mostram o navegador, o Editorial e os três microsserviços como partes do mesmo portal.

#### Diagrama de componentes do sistema integrado

[![Diagrama de componentes com o frontend, o Editorial, os microsserviços e quatro bancos H2](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Componentes.png)](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Componentes.png)

O navegador usa a API do Editorial, que chama Cadastro, Compartilhamento e Notificações por HTTP. Compartilhamento consulta a autoria no Editorial, e cada back-end acessa seu próprio H2 por JDBC.

#### Diagrama de classes

[![Classes e módulos JavaScript do sistema integrado](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Classe.png)](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Classe.png)

O diagrama conecta os módulos do frontend aos controladores do Editorial e às classes centrais dos microsserviços.

#### Diagrama de casos de uso

[![Casos de uso do sistema integrado](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Casos%20de%20Uso.png)](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Casos%20de%20Uso.png)

Visitante e usuário autenticado interagem com o portal. O fluxo reúne leitura, conta, publicação, compartilhamento e avisos.

#### Diagrama de banco de dados

[![Modelo integrado com os quatro bancos H2](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Banco%20de%20Dados.png)](Para_README/Diagramas/Sistema%20Integrado/Diagrama%20de%20Banco%20de%20Dados.png)

O modelo agrupa as 15 tabelas por serviço. Linhas contínuas indicam chaves estrangeiras locais, e tracejadas indicam referências lógicas por UUID ou slug.

## Requisitos do sistema

A [Especificação de Requisitos de Software](Para_README/Requisitos%20de%20Software%20-%20Imperio%20Bitcoin.docx) descreve o sistema integrado e usa como referência o capítulo 4 da 9ª edição de *Engenharia de software*, de Ian Sommerville, publicada em 2011. As tabelas abaixo reproduzem os 72 enunciados do documento com seus critérios de aceitação. Os critérios orientam a verificação da versão especificada.

<details>
<summary>Necessidades dos usuários</summary>

| ID | Necessidade | Resultado esperado |
| --- | --- | --- |
| RU-01 | Leitura pública | O visitante deve poder consultar o feed, abrir notícias e acessar os perfis de quem publicou ou compartilhou. |
| RU-02 | Conta | A pessoa deve poder criar uma conta, entrar com a frase de acesso, atualizar uma credencial antiga e sair. |
| RU-03 | Publicação e perfil | O usuário autenticado deve poder publicar notícias com texto ou fotos e personalizar seu perfil. |
| RU-04 | Compartilhamento e alcance | O usuário autenticado deve poder compartilhar notícias de terceiros, acompanhar seus links e consultar as visualizações de suas publicações. |
| RU-05 | Avisos | O usuário autenticado deve poder consultar e marcar como lidos os avisos que recebeu. |
| RU-06 | Operação acadêmica | A equipe deve poder iniciar e verificar os serviços em separado e demonstrar como o portal se comporta diante de falhas de comunicação. |

</details>

### Funcionais

Comportamentos observáveis do portal e das operações de integração.

<details>
<summary>Ver 22 requisitos funcionais</summary>

| ID | Requisito | Enunciado | Critério de aceitação |
| --- | --- | --- | --- |
| RF-01 | Consultar o feed público | O sistema deve apresentar notícias originais e compartilhamentos conhecidos pelo Editorial a visitantes e usuários autenticados. | Abrir o feed sem sessão com uma notícia e um compartilhamento cadastrados. Verificar a presença dos dois cartões e a indicação de quem compartilhou. |
| RF-02 | Abrir notícia | O sistema deve permitir a leitura pública da notícia por slug, com o texto disponível, as fotos associadas e a identificação de autoria ou compartilhamento. | Abrir uma notícia com duas fotos e depois um link válido de compartilhamento. Conferir conteúdo, autor original e compartilhador. Consultar um slug inexistente na API e verificar HTTP 404. |
| RF-03 | Consultar perfil | O sistema deve apresentar o perfil público de quem publicou ou compartilhou, com dados de apresentação e as notícias originais e compartilhadas que o Editorial conhece. | Abrir o perfil de um terceiro a partir de seu cartão sem sessão. Conferir nome, foto ou avatar padrão, bio e publicações. |
| RF-04 | Emitir desafio de autenticação | O sistema deve emitir um desafio ligado ao nome de usuário para assinatura no cadastro, no login ou na migração de credencial. | Solicitar um desafio para um nome válido. Conferir nonce, mensagem a assinar e vencimento cinco minutos após a emissão. |
| RF-05 | Cadastrar conta | O sistema deve criar uma conta com UUID, nome de usuário e endereço público depois de validar a assinatura do desafio. | Cadastrar uma identidade com prova válida. Conferir o UUID retornado e repetir o fluxo com nome ou endereço já utilizado para verificar HTTP 409. |
| RF-06 | Iniciar sessão | O sistema deve autenticar a conta mediante uma assinatura válida para o desafio e retornar um JWT com vencimento após 24 horas. | Entrar com uma credencial de teste válida, usar o token em uma rota privada e verificar rejeição de um desafio expirado ou já consumido por uma operação bem-sucedida. |
| RF-07 | Encerrar sessão | O sistema deve revogar a sessão enviada pelo usuário e retirar o token da sessão local do navegador após o encerramento. | Sair e refazer uma consulta privada com o mesmo token. A API deve responder HTTP 401. |
| RF-08 | Migrar credencial antiga | O sistema deve aceitar a migração de uma conta elegível de uma frase legada de 22 palavras para uma nova credencial, preservando o UUID da conta. | Migrar uma conta legada de teste e conferir o mesmo UUID na resposta. Verificar que a conta pode entrar com a nova credencial. |
| RF-09 | Publicar notícia | O sistema deve permitir que o usuário autenticado publique uma notícia ligada à própria conta, com título e conteúdo conforme RD-03. | Publicar uma notícia de texto e outra com duas fotos. Conferir a autoria, a presença no feed e a recuperação dos arquivos pela API. |
| RF-10 | Editar nome e bio | O sistema deve permitir que o titular da sessão altere o nome de exibição e a bio do próprio perfil. | Salvar os dados em Editar perfil e conferir os novos valores em uma consulta pública. Tentar o mesmo envio sem sessão e verificar HTTP 401. |
| RF-11 | Atualizar foto de perfil | O sistema deve permitir que o titular da sessão envie ou substitua a foto do próprio perfil. | Enviar uma foto PNG ou JPEG aceita. Abrir o perfil público em outra sessão e conferir a nova foto. |
| RF-12 | Criar compartilhamento rastreável | O sistema deve criar ou devolver um link rastreável para uma notícia elegível e admitir recompartilhamento a partir de um link pai da mesma notícia. | Compartilhar como leitor antes do autor, abrir o link gerado e recompartilhar com outra conta. Conferir que a raiz pertence ao autor original e que o novo link tem o pai esperado. |
| RF-13 | Listar e sincronizar compartilhamentos próprios | O sistema deve listar os links da conta da sessão com o total direto e o total da cadeia, sincronizando no Editorial os links retornados por Compartilhamento. | Consultar os links de duas contas com sessões diferentes. Cada lista deve conter os links daquele titular. Um link antigo recuperado deve ficar conhecido pelo Editorial após a consulta do seu dono. |
| RF-14 | Registrar leitura direta | O sistema deve registrar a visualização de uma notícia disponível recebida com um identificador de visitante válido e aplicar a deduplicação de RD-06. | Registrar duas leituras diretas da mesma notícia com o mesmo UUID e conferir a contribuição de uma visualização na métrica. |
| RF-15 | Registrar leitura de link rastreável | O sistema deve registrar a visualização em um link compatível com a notícia informada e indicar se a visualização foi contabilizada. | Enviar a mesma leitura rastreável duas vezes. Conferir counted verdadeiro na primeira e falso na segunda. Usar um slug de outra notícia e verificar HTTP 404. |
| RF-16 | Consultar visualizações por publicação e no total | O sistema deve fornecer as visualizações de cada notícia atribuída ao perfil e o somatório de suas publicações, segundo o cálculo de RD-08. | Usar uma cadeia com neto, leituras diretas e um visitante em comum entre abertura direta e raiz. Conferir o total da notícia e o total do perfil em relação à fórmula. |
| RF-17 | Gerar avisos de atividade | O sistema deve gerar eventos de publicação, compartilhamento ou visualização nas condições e para os destinatários definidos em RD-10 e RD-11. | Publicar, compartilhar e abrir um link de terceiro com contas de teste. Conferir o tipo e o destinatário de cada aviso aplicável. |
| RF-18 | Receber notificação | O sistema deve receber por uma rota interna eventos de notificação válidos dos emissores autorizados, persistindo um aviso individual por evento aceito. | Enviar um evento completo e um evento sem referência opcional. Reenviar o primeiro de forma equivalente e verificar que há um único aviso para aquele ID. |
| RF-19 | Consultar caixa de avisos | O sistema deve devolver até 100 avisos da conta autenticada, ordenados pela data do evento do mais recente ao mais antigo. | Semear mais de 100 eventos para uma conta e ao menos um para outra. Conferir o limite, a ordenação e o isolamento da lista. |
| RF-20 | Marcar aviso como lido | O sistema deve permitir que o destinatário marque como lido um aviso que lhe pertence, preservando a primeira data de leitura. | Marcar duas vezes com a sessão do destinatário e comparar readAt. Usar uma segunda conta para o mesmo aviso e verificar HTTP 404. |
| RF-21 | Resolver identidade para integração | O sistema deve fornecer aos serviços autorizados a identidade de uma sessão ativa e disponibilizar ao Editorial a consulta interna de contas, com filtro opcional por UUID. | Consultar sessão e conta com a chave interna. Conferir UUID e nome de usuário. Enviar chave inválida e verificar HTTP 403. |
| RF-22 | Consultar estado dos processos | O sistema deve disponibilizar um ponto de verificação próprio para cada um dos quatro back-ends em execução. | Consultar GET /health de cada processo iniciado. Conferir HTTP 200, status UP e a identificação do serviço. |

</details>

### Não funcionais

Qualidades do produto, restrições da organização e padrões externos adotados.

<details>
<summary>Ver 16 requisitos não funcionais</summary>

| ID | Requisito | Enunciado | Critério de aceitação |
| --- | --- | --- | --- |
| RNF-01 | Proteção por sessão | O sistema deve restringir ações de conta a sessões ativas e vincular consultas privadas e alterações de perfil ao titular autenticado. | Testar sem token e com token revogado. Com duas contas, verificar que a edição afeta o próprio perfil e que somente o destinatário pode marcar seu aviso. |
| RNF-02 | Proteção da credencial atual | O sistema deve manter a frase BIP-39 de 12 palavras e a chave privada no navegador durante cadastro e login. O Cadastro deve persistir o endereço público e o hash do token da sessão. | Inspecionar os corpos das requisições e o esquema H2 dos fluxos atuais. Conferir que a prova assinada segue pela API e que a frase nova permanece fora da requisição. |
| RNF-03 | Proteção das rotas internas | O sistema deve exigir uma chave compartilhada configurada e não vazia para acesso aos contratos internos. | Chamar as rotas internas de sessão, contas, métricas e eventos sem a chave ou com chave divergente e observar HTTP 403. |
| RNF-04 | Cache das respostas privadas | O sistema deve retornar Cache-Control com no-store nas respostas de consulta privada de perfil, compartilhamentos e notificações e nas respostas de autenticação encaminhadas pelo Editorial. | Inspecionar os cabeçalhos no proxy do Editorial após login e ao consultar perfil próprio, links próprios e caixa de avisos. |
| RNF-05 | Durabilidade no armazenamento local | O sistema deve recuperar registros persistidos após reiniciar os serviços com os mesmos arquivos H2. | Criar uma conta, publicar com uma foto, gerar link e marcar um aviso. Reiniciar os processos e conferir dados e estado de leitura. |
| RNF-06 | Gravação atômica no banco responsável | O sistema deve persistir, na mesma transação local, uma notícia com suas fotos e seu evento editorial. O Compartilhamento deve gravar a leitura inédita e a entrada de envio correspondente na mesma transação local. | Simular falha em uma das escritas antes do commit em cada serviço. Consultar o H2 e verificar que nenhum conjunto ficou incompleto. |
| RNF-07 | Retentativa de avisos | O Editorial e o Compartilhamento devem conservar eventos pendentes diante de falha de entrega e tentar enviá-los novamente. A recepção deve ser idempotente por ID de evento equivalente. | Parar Notificações, publicar e registrar uma leitura rastreável. Após restabelecer o serviço, conferir os avisos únicos e a marcação das entregas. |
| RNF-08 | Leitura do acervo em contingência | O frontend deve recorrer ao catálogo estático disponível para exibir o feed de notícias quando a consulta ao Editorial falhar. | Manter o Vite e o arquivo posts.compiled.json disponíveis, parar o Editorial e abrir o feed. Conferir a leitura do acervo e a indicação de contingência. |
| RNF-09 | Métricas durante falha de integração | O Editorial deve usar a contagem local quando a consulta de métricas ao Compartilhamento estiver indisponível. | Obter a métrica integrada, parar Compartilhamento e revisar o perfil. Conferir a contagem local e a volta do total integrado após a recuperação. |
| RNF-10 | Limites de comunicação | O sistema deve aplicar 2 s aos limites de conexão dos clientes REST. O limite de leitura deve ser de 3 s no Editorial e de 2 s no Compartilhamento e em Notificações. | Inspecionar a configuração dos clientes e usar uma dependência controlada que demore a responder. Conferir que a chamada falha ou aciona a contingência conforme a operação. |
| RNF-11 | Limites de processamento de avisos | O Editorial deve selecionar até 20 eventos pendentes por ciclo e Compartilhamento até 30. Cada agendador deve iniciar o próximo ciclo 2 s após a conclusão do anterior. | Criar volume acima dos limites e observar os dois agendadores. Conferir o tamanho dos lotes e o intervalo configurado entre as execuções. |
| RNF-12 | Leitura em telas de tamanhos diferentes | O portal deve adaptar navegação, feed e formulários às larguras de tela usadas na demonstração acadêmica. | Abrir o feed e conferir a navegação a 390 px e 1.440 px. O conteúdo principal deve caber na largura da janela sem rolagem horizontal da página. |
| RNF-13 | Separação de processos e persistência | A solução deve manter quatro back-ends iniciáveis em separado, cada um com seu banco H2 em arquivo. Os serviços devem trocar dados por HTTP sem acesso SQL ao banco de outro serviço. | Iniciar os back-ends separadamente, identificar um arquivo de banco por serviço e inspecionar as configurações JDBC e os contratos HTTP. |
| RNF-14 | Ambiente de execução acadêmico | Os back-ends devem ser empacotáveis como JARs Spring Boot com alvo Java 17. O frontend deve compilar com Vite no ambiente Node 22 indicado pelo projeto. | Executar o build Maven de cada back-end e o build do frontend usando as ferramentas descritas no README. |
| RNF-15 | Implantação em rede compartilhada | Em ambiente compartilhado, a implantação deve expor as rotas públicas por HTTPS, limitar /internal/* à rede privada e usar uma chave interna privada configurada nos quatro serviços. | Em uma implantação compartilhada, inspecionar o proxy, as regras de rede e a configuração de chave. O ambiente de demonstração local usa loopback. |
| RNF-16 | Interoperabilidade de assinatura | O fluxo de credencial atual deve usar frase BIP-39, derivação da chave mestra BIP-32 e assinatura de mensagem com prefixo EIP-191, conforme o contrato de autenticação adotado. | Gerar a prova com uma implementação independente para um desafio de teste e verificar que o Cadastro aceita a assinatura no formato especificado. |

</details>

### De interface

Contratos das telas, da API HTTP, das integrações e da operação.

<details>
<summary>Ver 20 requisitos de interface</summary>

| ID | Requisito | Enunciado | Critério de aceitação |
| --- | --- | --- | --- |
| RI-01 | Navegação e feed | A navegação deve oferecer Notícias e Entrar sem sessão, e Notícias, Notificações, Perfil e Sair com sessão. O feed deve exibir título, descrição disponível, fotos quando houver e identificação clicável do autor ou compartilhador. | Alternar entre visita e sessão ativa em noticias.html e conferir as opções e o destino do link de perfil. |
| RI-02 | Endereço público da notícia | A página post.html deve receber slug e aceitar scar com o UUID do link de compartilhamento. Quando o link é conhecido, a página deve identificar o compartilhador e indicar a autoria original. | Abrir post.html?slug=&lt;slug&gt; e a variante com &amp;scar=&lt;uuid&gt;. Comparar os cabeçalhos e o conteúdo. |
| RI-03 | Navegação do perfil | A página autor.html deve aceitar um UUID público, um identificador do acervo ou o seletor do próprio perfil. Deve permitir alternar entre todas as entradas, publicações e compartilhamentos. | Abrir um perfil público, selecionar cada filtro e usar Perfil na navegação com sessão. Conferir que as ações de edição ficam disponíveis ao titular. |
| RI-04 | Telas de acesso e sessão | A tela conta.html deve oferecer criação de conta e login por frase. O frontend deve armazenar o token em sessionStorage e redirecionar uma visita sem sessão às páginas protegidas para a tela de acesso. | Cadastrar, entrar e verificar a persistência do token na sessão da aba. Acessar Notificações e Configurações sem sessão e conferir o redirecionamento. |
| RI-05 | Formulário de notícia | O comando Nova notícia deve estar disponível no feed e no perfil do titular com sessão. O formulário deve oferecer título, descrição e seleção múltipla de fotos, com retorno de erro de validação. | Abrir o formulário nos dois pontos de entrada. Publicar pelo perfil e verificar a mensagem ao tentar publicar sem descrição nem fotos. |
| RI-06 | Configurações e caixa de avisos | configuracoes.html deve oferecer edição de nome, bio e foto. notificacoes.html deve oferecer lista de avisos, ação Atualizar, ação Marcar como lida e um quadro com visualizações próprias. | Acessar ambas as páginas com sessão. Salvar nome ou foto, atualizar avisos e marcar um aviso como lido. |
| RI-07 | Contrato do feed | GET /api/feed deve devolver uma lista JSON de itens com post, author, actor, shareId e date. O filtro opcional autor deve aceitar o UUID do perfil emissor da entrada. | Consultar com e sem ?autor=&lt;uuid&gt;. Conferir JSON, filtragem e shareId nos itens de compartilhamento. |
| RI-08 | Contratos do catálogo e das fotos | GET /api/posts deve devolver um objeto com a lista posts. GET /api/posts/{slug} deve devolver a notícia individual. GET /api/posts/{slug}/fotos/{number} deve devolver o arquivo da foto numerada e seu tipo de mídia. | Consultar catálogo, notícia e uma foto existentes. Conferir o tipo de conteúdo da foto e HTTP 404 para notícia ou foto inexistente. |
| RI-09 | Contratos de autenticação | As operações de autenticação devem usar POST em /api/auth e seguir os contratos do Quadro 1. O Editorial deve encaminhá-las ao Cadastro. | Executar a sequência desafio, cadastro, novo desafio, login e logout. Conferir entradas, códigos de sucesso e token revogado. |
| RI-10 | Contratos de perfil | A API deve expor GET /api/perfis/{id} e GET /api/perfis/me com perfil, publicações, links e métricas. As variantes /resumo devem retornar a ficha do perfil. PUT /api/perfis/me deve receber name e bio, e PUT /api/perfis/me/foto deve receber o campo multipart foto. A foto pública deve estar em GET /api/perfis/{id}/foto. | Consultar um perfil público e o próprio perfil. Atualizar metadados e imagem com Bearer válido e conferir o resultado por GET. |
| RI-11 | Contrato de publicação | POST /api/posts deve retornar HTTP 201 com a notícia criada. Em JSON, deve aceitar title, body e excerpt opcional. Em multipart, deve aceitar title, body e partes repetidas fotos, observados os limites de RD-03. | Enviar uma publicação em cada formato e conferir HTTP 201. Enviar dados incompletos e conferir HTTP 400 quando a validação editorial rejeitar o conteúdo. |
| RI-12 | Contratos de compartilhamento | POST /api/compartilhamentos deve receber slug em minúsculas, dígitos e hífens, até 160 caracteres, e parentId opcional. Deve retornar HTTP 201 com id, slug, parentId, views e totalViews. GET /api/compartilhamentos/meus deve listar os links da conta autenticada. No Editorial, GET /api/compartilhamentos/{id} deve resolver o dono de um link conhecido. | Criar um link, recuperar os links do titular e consultar os metadados do link no Editorial. Enviar um pai de outra notícia e conferir HTTP 409. |
| RI-13 | Contratos de visualização | POST /api/posts/{slug}/views deve aceitar visitorId e responder HTTP 204 à operação válida. POST /api/compartilhamentos/{id}/views deve aceitar slug e visitorId e devolver counted. O navegador deve persistir o UUID de visitante em localStorage quando disponível e tentar registrar a leitura ao abrir a notícia ou tornar visível ao menos 65% de seu bloco de conteúdo no feed. | Repetir uma leitura rastreável com o mesmo UUID e conferir a transição de counted de verdadeiro para falso. Recarregar a página e conferir o reaproveitamento do UUID. |
| RI-14 | Contratos da caixa de avisos | GET /api/notificacoes deve devolver a lista com id, type, title, message, referenceId, slug, occurredAt e readAt. PATCH /api/notificacoes/{id}/lida deve retornar HTTP 204 em caso de sucesso. | Consultar com sessão válida e marcar um aviso. Consultar novamente para verificar readAt preenchido. |
| RI-15 | Cabeçalhos, formatos e erros | As rotas protegidas da conta devem usar Authorization: Bearer. As rotas internas protegidas devem exigir X-Imperio-Internal. O contrato deve usar JSON para dados, multipart para uploads e o tipo de mídia da imagem no download. | Verificar o cabeçalho exigido em cada grupo. Em rotas protegidas, conferir HTTP 401 para sessão ausente ou inválida e HTTP 403 para chave interna inválida. Usar detail quando a API retornar detalhes do problema. |
| RI-16 | Sessões e lista de contas | Cadastro deve oferecer GET /internal/sessao com chave interna e Bearer, devolvendo id e username. GET /internal/contas deve aceitar id opcional e devolver uma lista de pares id e username a partir da chave interna. | Consultar uma sessão ativa, uma consulta de contas sem filtro e uma filtrada por UUID. Comparar a identidade com a retornada no cadastro. |
| RI-17 | Autoria e métricas rastreadas | Compartilhamento deve consultar GET /api/posts/{slug} no Editorial para resolver category e authorAccountId, com authorId como referência legada. POST /internal/compartilhamentos/metricas deve receber uma lista de slugs e devolver slug, totalViews e rootVisitors para as entradas retornadas. | Criar uma notícia de teste, criar o link rastreável e consultar métricas pelo contrato interno com a chave correta. Conferir a raiz e uma visualização registrada. |
| RI-18 | Eventos internos de notificação | POST /internal/notificacoes deve receber id, recipientId, type, title, message e occurredAt. occurredAt deve ser uma data com offset em ISO 8601. referenceId e slug são opcionais. Para SHARE_VIEWED, Compartilhamento também deve enviar shareId para compatibilidade com o receptor legado. O contrato deve devolver HTTP 204 para recepção ou repetição equivalente e HTTP 409 quando o ID já estiver associado a outro evento. | Enviar um evento válido e repetir o ID com o mesmo conteúdo e depois com conteúdo diferente. Conferir HTTP 204, 204 e 409, respectivamente. |
| RI-19 | Sondas de serviço | Cada back-end deve disponibilizar GET /health. Quando o processo responder com sucesso, o corpo deve conter service e status UP. | Consultar cada serviço pela porta configurada e conferir sua identidade. Tratar a sonda como resposta do processo que a expõe. |
| RI-20 | Portas e acervo compilado | O frontend em desenvolvimento deve encaminhar /api ao Editorial pelo proxy do Vite. As portas padrão devem ser 5173 para o Vite e 8080, 8081, 8082 e 8083 para Editorial, Cadastro, Compartilhamento e Notificações. O acervo deve ser compilado em posts.compiled.json. | Verificar o proxy, testar o redirecionamento da raiz do portal para as notícias e abrir o feed com o endereço Editorial configurado. |

</details>

### De domínio

Regras de autoria, conteúdo, rastreamento, perfis e avisos.

<details>
<summary>Ver 14 requisitos de domínio</summary>

| ID | Requisito | Enunciado | Critério de aceitação |
| --- | --- | --- | --- |
| RD-01 | Autoria original | A notícia publicada pelo portal deve pertencer ao UUID da conta que a publicou. Compartilhar cria um link para a notícia existente e conserva sua autoria. | Publicar como A, compartilhar como B e consultar a notícia. authorAccountId deve continuar sendo A, e o link deve pertencer a B. |
| RD-02 | Composição e ordenação do feed | O feed deve reunir entradas da categoria notícias em ordem decrescente de publicação ou compartilhamento. Um compartilhamento sem data registrada usa a data da notícia original para ordenação. A raiz do autor fica representada pela notícia original. | Criar uma notícia, sua raiz e um link de terceiro. Conferir duas entradas distintas e a ordem temporal no feed. |
| RD-03 | Conteúdo e limites da notícia | Toda notícia nova deve ter título de até 160 caracteres e pelo menos uma descrição ou foto. A descrição deve admitir até 30.000 caracteres e o resumo, até 300. São aceitas até quatro imagens PNG ou JPEG, cada uma com até 2 MiB e 2.000 pixels em cada dimensão. | Conferir título obrigatório e os casos texto apenas, foto apenas e ambos. Validar a rejeição por excesso de fotos, tamanho ou dimensões. |
| RD-04 | Raiz canônica e acervo antigo | Cada notícia rastreável deve ter uma única raiz canônica, atribuída à conta do autor original. Uma notícia do acervo deve ter um vínculo autor–conta para gerar links rastreáveis. | Pedir a criação simultânea de links para o mesmo slug e conferir a unicidade da raiz. Consultar uma notícia do acervo sem vínculo. Conferir HTTP 503 na criação do link e leitura pública disponível. |
| RD-05 | Vínculo entre pai e descendentes | Um recompartilhamento deve apontar para um link pai da mesma notícia. Em um pedido de terceiro sem parentId, o link novo deve ficar sob a raiz canônica. Os links legados podem ser vinculados à raiz sem perder as visualizações associadas. | Criar raiz, filho e neto e verificar o pai de cada um. Enviar um identificador de pai de outra notícia e conferir a rejeição. |
| RD-06 | Unidade de visualização | A leitura direta deve contar no máximo uma vez por notícia e UUID de visitante. A leitura rastreável deve contar no máximo uma vez por link e UUID de visitante. O mesmo navegador pode contar em links diferentes. | Enviar leituras repetidas do mesmo visitante para a mesma notícia e para dois links distintos. Conferir uma contribuição em cada contexto válido. |
| RD-07 | Total de cadeia | O total de um link deve somar as visualizações registradas no próprio link e em todos os seus descendentes, independentemente da profundidade. | Registrar 1 visualização na raiz, 2 no filho e 3 no neto. Conferir totalViews de 6 para a raiz, 5 para o filho e 3 para o neto. |
| RD-08 | Total da notícia e do perfil | Com a integração disponível, o total da notícia deve somar as visualizações rastreadas da notícia e as leituras de visitantes exclusivos da entrada direta em relação ao conjunto de visitantes da raiz. O total do perfil deve somar os totais das notícias atribuídas à conta. | Com 3 visualizações rastreadas e dois visitantes diretos, um deles já contado na raiz, conferir total de 4 para a notícia. Somar uma segunda notícia para validar o total do perfil. |
| RD-09 | Identidade e apresentação do perfil | O perfil deve pertencer ao UUID da conta e usar o nome de usuário como nome inicial. O titular deve poder definir nome de exibição não vazio de até 80 caracteres e bio de até 500. A foto deve ser PNG ou JPEG de até 2 MiB e 1.200 pixels em cada dimensão. | Criar conta sem personalização, conferir o perfil inicial e testar os limites de nome, bio e imagem. Uma alteração de exibição deve conservar o UUID. |
| RD-10 | Destinatários de publicação e compartilhamento | No processamento de ARTICLE_PUBLISHED e POST_SHARED, o Editorial deve obter a lista de contas registradas no Cadastro e encaminhar o aviso a cada destinatário, incluindo o autor da ação quando constar da lista. | Cadastrar duas contas, publicar e compartilhar uma notícia. Conferir os avisos para as duas contas elegíveis, inclusive uma conta criada diretamente no Cadastro. |
| RD-11 | Destinatários de visualização | Uma visualização rastreada inédita deve gerar SHARE_VIEWED para o dono do link. O Editorial deve gerar ARTICLE_VIEWED ao autor vinculado em leituras diretas inéditas e em leituras rastreadas inéditas quando reconhece o link de terceiro. | Acessar diretamente a notícia e depois o link de um terceiro com identificadores de teste. Conferir os destinatários e a ausência de novo evento ao repetir a mesma visualização do link. |
| RD-12 | Identidade e credencial de conta | O nome de usuário deve ser normalizado em minúsculas, com 3 a 32 letras ASCII, dígitos ou sublinhados. Nome e endereço público associado à credencial atual devem ser únicos. Uma migração bem-sucedida deve preservar a identidade da conta. | Cadastrar com maiúsculas e repetir com o mesmo nome normalizado. Conferir conflito e verificar a preservação do UUID em uma migração válida. |
| RD-13 | Notificação individual e leitura | Cada aviso deve ser identificado por ID e associado a um único destinatário. type deve admitir até 80 caracteres, title até 160, message até 1.000 e slug opcional até 160. Um aviso passa de não lido para lido na primeira confirmação. A recepção de tipos novos deve seguir o mesmo contrato. | Enviar um tipo de teste que não pertença aos eventos editoriais conhecidos, com todos os campos exigidos. Conferir o isolamento por destinatário, a deduplicação por ID e a data da primeira leitura. |
| RD-14 | Preservação de avisos legados | Ao atualizar uma base de Notificações V1, o sistema deve preservar ID, destinatário, referência, data do evento e leitura. O histórico de visualizações deve receber o tipo SHARE_VIEWED e conservar títulos e mensagens ausentes. | Inicializar a versão atual com uma base H2 V1. Consultar um aviso antigo e conferir a referência migrada e as datas originais. Reenviar o evento compatível e conferir um único aviso. |

</details>

<details>
<summary>Cenários propostos de validação</summary>

| Cenário | Procedimento e resultado esperado | Cobertura |
| --- | --- | --- |
| CV-01 · Acesso público | Abrir pelas telas iniciais sem sessão, consultar uma notícia e navegar até o perfil. Conferir as opções do visitante e a identidade pública apresentada. | RF-01 a RF-03 · RI-01 a RI-03 · RD-02 |
| CV-02 · Credencial e revogação | Cadastrar, pedir novo desafio, entrar e sair. Comparar respostas privadas com sessão válida e depois revogada. Inspecionar as requisições do fluxo atual. | RF-04 a RF-07 · RNF-01, RNF-02, RNF-16 · RI-09 |
| CV-03 · Migração de conta | Partir de uma conta legada conhecida, migrar e entrar com a nova frase. Conferir a continuidade do UUID. | RF-08 · RI-09 · RD-12 |
| CV-04 · Publicação multimídia | Testar texto, fotos e o caso misto. Consultar a publicação por um visitante, testar limites e reiniciar o Editorial preservando seu H2. | RF-02, RF-09 · RNF-05, RNF-06 · RI-11 · RD-03 |
| CV-05 · Segregação de perfis | Editar nome, bio e foto na própria conta. Confirmar que a alteração afeta o perfil correto e aparece para um visitante. | RF-03, RF-10, RF-11 · RI-06, RI-10 · RD-09 |
| CV-06 · Raiz, cadeia e deduplicação | Compartilhar antes do autor, gerar filho e neto e incluir repetição do mesmo visitante. Verificar raiz, valores em cada nível e união da leitura direta com a raiz. | RF-12 a RF-16 · RI-12, RI-13, RI-17 · RD-04 a RD-08 |
| CV-07 · Avisos e isolamento | Gerar os tipos previstos, tentar enviar um ID repetido e marcar o aviso com o titular e com outra conta. Conferir as respostas e a primeira data de leitura. | RF-17 a RF-20 · RI-14, RI-18 · RD-10, RD-11, RD-13, RD-14 |
| CV-08 · Falha e recuperação | Suspender Notificações, depois Compartilhamento e Editorial em testes separados. Conferir retentativas, contagem local e exibição do acervo compilado, nas respectivas falhas. | RNF-07 a RNF-11 · RI-20 |
| CV-09 · Operação local | Executar os builds, iniciar cada aplicação e consultar as sondas. Testar rotas internas com chave inválida e conferir cache das respostas privadas. | RF-21, RF-22 · RNF-03, RNF-04, RNF-13, RNF-14 · RI-15 a RI-20 |
| CV-10 · Navegação responsiva | Exercitar feed e navegação a 390 px e 1.440 px com visitante e sessão ativa. Conferir layout, identificação e leitura do conteúdo principal. | RNF-12 · RI-01 a RI-03, RI-05 |

</details>

## Equipe

| Pessoa | Desenvolvimento |
| --- | --- |
| **Estevão** | Microsserviços [cadastro-back-end](cadastro-back-end/) e [Compartilhamento-back-end](Compartilhamento-back-end/). |
| **Arthur** | Back-end [imperio-back-end](imperio-back-end/), microsserviço [notificacao-back-end](notificacao-back-end/) e frontend [imperio-frontend](imperio-frontend/). |
| **Estevão e Arthur** | Integração entre as aplicações e correções do sistema integrado. |
