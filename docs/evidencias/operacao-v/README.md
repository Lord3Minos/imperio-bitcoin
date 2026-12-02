# Evidências da Operação V

As capturas foram feitas em Chromium usando a versão Vite e serviços reais com contas sintéticas e bancos temporários.

- [Officium antes da divisão em ambientes](officium-antes.png)
- [Officium depois da reforma com Markdown e prévia lado a lado](officium-depois.png)
- [Tabularium com imagem selecionada, controles de reutilização e contador de vínculos](tabularium.png)

O cenário executado por `scripts/test-services.cjs` registrou estes resultados finais.

```text
PASS · REST, perfis, Tabularium, Revisio, SCAR, outbox e reinícios de JVMs
PASS · Chromium com Vite e HTTP real, áudio, acervo, vídeo permitido, recuperação, publicação, Conta/Autor e 14 rotas a 390 px
PASS · REST real, admissão, perfis, mídia, publicação, SCAR, concorrência, recuperação e reinícios
```

Build Vite aprovado e dez testes Java aprovados em quatro projetos. Docker Compose e persistência em containers ficaram pendentes por indisponibilidade do Docker no host.
