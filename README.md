# Império Bitcoin

Portal editorial Vite e seis aplicações Spring Boot independentes. A organização por domínio permite compilar, iniciar e implantar cada serviço separadamente.

## Estrutura

```text
imperio-frontend/
imperio-backend/
  compartilhamento-backend/
  notificacoes-backend/
  cadastro-backend/
  algoritmos/
    scar-backend/
    imperivm-backend/
    sistema-pagamento-backend/
```

O portal mantém páginas, estilos, artigos Markdown e compilador existentes. O Scar foi movido de `scar-backend/` para `imperio-backend/algoritmos/scar-backend/`, com as classes de tokens preservadas. O POM do Scar passou a gerar somente seu próprio backend. Cada serviço tem POM, Maven Wrapper, classe principal e configuração de porta próprios.

## Responsabilidades e estágio

| Aplicação | Porta padrão | Responsabilidade | Implementação atual |
| --- | --- | --- | --- |
| Frontend | 5173 | Interface editorial do Império | Portal estático existente |
| Imperivm | 8080 | Artigos, publicações, revisões e coordenação editorial | Aplicação inicial e GET /health |
| Scar | 8081 | Linhagem e rastreabilidade de tokens | API de tokens existente e GET /health |
| Compartilhamento | 8082 | Regras e operações de distribuição de conteúdo | Aplicação inicial e GET /health |
| Notificações | 8083 | Processamento e histórico de avisos | Aplicação inicial e GET /health |
| Cadastro | 8084 | Cadastro de pessoas e identidade usada nos fluxos | Aplicação inicial e GET /health |
| SistemaPagamento | 8085 | Apuração de repasses e pagamentos | Aplicação inicial e GET /health |

A interpretação adotada é que Imperivm será o backend editorial e compartilhamento terá serviço próprio. A pasta `algoritmos/` agrupa três serviços independentes e serve apenas à organização do código.

## Executar

Pré-requisitos do backend são Java 17 e Maven ou o Maven Wrapper de cada pasta. Para o frontend, utilizar Node compatível com o lockfile do Vite, como Node 22 a partir de 22.13, e npm.

Na raiz, iniciar cada backend desejado em um terminal separado.

```bash
mvn -f imperio-backend/algoritmos/imperivm-backend/pom.xml spring-boot:run
mvn -f imperio-backend/algoritmos/scar-backend/pom.xml spring-boot:run
mvn -f imperio-backend/compartilhamento-backend/pom.xml spring-boot:run
mvn -f imperio-backend/notificacoes-backend/pom.xml spring-boot:run
mvn -f imperio-backend/cadastro-backend/pom.xml spring-boot:run
mvn -f imperio-backend/algoritmos/sistema-pagamento-backend/pom.xml spring-boot:run
```

Alternativamente, dentro da pasta de cada serviço, executar `./mvnw spring-boot:run`. A variável `SERVER_PORT` permite alterar sua porta. Compilar um serviço com `mvn -f <pasta-do-servico>/pom.xml clean package` e executar seu JAR em `target/`. Usar `clean` ao recompilar o Scar remove arquivos estáticos que possam ter restado do antigo empacotamento.

Para o portal, em outro terminal:

```bash
cd imperio-frontend
npm ci
npm run dev
```

Abrir `http://localhost:5173`. Conferir a saúde de um backend, por exemplo `curl http://localhost:8081/health`.

O proxy `/api` do Vite aponta para Imperivm em 8080. Os endpoints editoriais ainda precisam ser implementados com esse prefixo. O portal continua carregando o catálogo JSON estático. A API de tokens mantém `/tokens` no Scar em 8081.

## Próximas implementações

As cinco aplicações novas são bases executáveis com saúde HTTP. Seus fluxos de negócio, bancos próprios, autenticação, comunicação REST entre serviços, filas e contratos ainda precisam ser implementados. No Scar, o vínculo a artigos e autores continua pendente. Cada serviço deverá controlar seus dados e usar contratos de rede para acessar outros domínios.

Para o recorte da disciplina, priorizar o fluxo Editorial–Scar–Notificações e os seis testes obrigatórios. Cadastro e compartilhamento podem evoluir conforme os contratos desse fluxo forem definidos. SistemaPagamento fica preparado para a evolução de repasses.

Os documentos `01_AUDITORIA_TECNICA.md`, `02_GUIA_SIMPLIFICADO_ESTEVÃO.md`, `03_PLANO_DE_IMPLEMENTACAO.md` e a proposta Word registram o estado e o planejamento anteriores a esta reorganização. Suas referências ao antigo caminho `scar-backend/` correspondem agora à pasta dentro de `imperio-backend/algoritmos/`.
