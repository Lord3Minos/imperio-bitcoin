# Homologação da Operação IMPERIVM III

A consolidação partiu de `258fe1c` e usou a comparação registrada nas missões 00 e 00.1. A branch inclui apenas mudanças no frontend.

## Capturas

Renderizadas no Firefox 140.13 ESR, em modo headless, a partir dos estados HTML produzidos pelo build e preenchidos pelos scripts do portal. Os caminhos dos assets nas cópias temporárias foram ajustados para leitura local. A conta e o rascunho exibem dados fictícios. O Terminal mostra o estado de indisponibilidade.

- [Capa escura com laranja Bitcoin e ouro fundacional, 1440 × 1260](capa-escura-1440x1260.png)
- [Capa clara com acento Solferino, 390 × 970](capa-clara-solferino-390x970.png)
- [Notícias com filtros e catálogo local, 1280 × 1100](noticias-contingencia-1280x1100.png)
- [Leitura com autoria e compartilhamento, 1280 × 1050](leitura-1280x1050.png)
- [Conta com visualizações diretas, total da cadeia e notificações, 1280 × 760](conta-demonstracao-1280x760.png)
- [Rádio do Império aberta no tema escuro, 1280 × 760](radio-escura-1280x760.png)
- [Curia com rascunho e prévia local, 1024 × 900](curia-demonstracao-1024x900.png)

## Verificações concluídas

- Instalação offline pelo lockfile, build Vite com 14 entradas, sintaxe JavaScript e YAML do DESIGN.md.
- Em DOM de teste, os scripts do build abriram as 14 entradas. Os cenários verificaram temas e acentos, recuperação de preferências, Escape e devolução de foco, filtros na URL, paginação, catálogo local, cópia da sessão, nova tentativa, leitura e links de autoria.
- Com respostas REST simuladas, passaram cadastro, migração, login, logout, expiração, assinatura EIP-191, solicitação de visita com `scar`, criação de link com e sem pai, erros 401/404/503 e fallback de mensagem. A conta exibiu `views` e `totalViews`, atualizou os painéis de forma independente e marcou notificações como lidas.
- Na Curia, foram verificados importação, edição, prévia, persistência e exportação de Markdown. O Terminal foi testado sem provedor e com USD presente e BRL ausente. O teste de rádio exercitou os controles com mídia simulada. Os seis MP3 passaram por decodificação com FFmpeg.
- O Firefox verificou o refluxo da capa, das listagens, do leitor, da conta, da Biblioteca, da Curia e da rádio em 320, 390, 768, 1024 e 1440 CSS px. As 45 combinações verificaram rolagem horizontal e abertura dos controles de seções, aparência e busca onde aplicável.
- O cálculo dos contrastes dos tokens cobriu os cinco acentos nos dois temas, incluindo estados hover. Os menores valores foram 5,79:1 para texto, 7,34:1 para botões preenchidos e 3,40:1 para foco ou contorno.

## Limites da homologação

O ambiente retornou `EPERM` ao tentar abrir a porta do `npm run preview`. Ficaram pendentes a homologação com serviços Java reais, a consulta ao Mempool.space em tempo real, a reprodução audível no navegador, o zoom de 200% e a navegação assistida por leitor de tela. As telas foram renderizadas em Firefox. A variante WebKit da scrollbar foi conferida no CSS.

O ESLint 10 requer um arquivo de configuração ausente na branch de base. O build continua indicando que o catálogo contém uma notícia sem Markdown, `btc-rompe-resistencia-e-mercado-reage`. O leitor apresentou o estado de texto indisponível para ela durante o teste.
