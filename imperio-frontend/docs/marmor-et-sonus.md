# IMPERIVM III.1 · Marmor et Sonus

## Navegação e ciclo de vida

O Vite continua produzindo 14 entradas HTML a partir de [routes.json](../src/pages/routes.json). O plugin de partials insere a região da página, o player e o ponto de entrada do shell em cada HTML. Assim, artigos com `slug` e `scar`, perfis e listagens com filtros continuam acessíveis por URL direta. Os estilos da capa, das páginas internas e do player ficam disponíveis no documento inicial.

O [navegador do shell](../src/assets/js/navigation.js) intercepta cliques comuns em destinos da lista, dentro do mesmo diretório e origem. Ele busca o HTML, confere o tipo da resposta e o marcador da rota, atualiza título e metadados e troca a região editorial. O player fica fora dessa região. Links externos, abertura em outra aba e downloads seguem o navegador. As âncoras internas mantêm a página montada. A busca na capa conserva o método GET e entrega a consulta na URL.

Cada página recebe um `AbortSignal`. A troca cancela as consultas, o temporizador do Terminal, o debounce dos filtros, os observadores e os listeners de escopo global da página. Os módulos Conta e Curia são importados quando usados. O Terminal reaproveita a cadência de consultas entre Capa e Mercado. O histórico usa `pushState` e `popstate`, conserva a consulta e os fragmentos e guarda a posição de rolagem de cada entrada durante a vida do shell.

Respostas HTML inesperadas, redirecionamentos e falhas ao carregar uma entrada recorrem à navegação integral do navegador. Esse caminho encerra o documento e interrompe o áudio. Formulários em andamento e rascunhos ainda por salvar continuam vinculados à página em que foram abertos.

## Radio Imperialis

O [player](../src/assets/js/radio.js) muda de estado visual sem remontar a mídia. Minimizado, oferece acesso e indica a reprodução. No compacto, mantém faixa, reprodução, troca de faixa e volume. O expandido também abre seleção de estação, posição, reprodução aleatória e créditos.

O [estado da rádio](../src/assets/js/radio-state.js) coordena o único `HTMLAudioElement`, seleciona a faixa, preserva a posição e escuta eventos da mídia. O `localStorage` guarda preferências. A sessão da aba guarda uma fotografia da última reprodução para a recarga completa. Em uma visita nova, tocar exige ação do usuário. Ao recarregar uma aba que já tocava, o player tenta retomar a posição caso a política de mídia do navegador permita. Se a reprodução for bloqueada, o usuário pode retomá-la nos controles. Durante uma troca de rota, a mídia permanece no mesmo documento e continua mesmo com o player minimizado.

O [provedor local](../src/assets/js/radio-provider.js) publica estações e faixas por `catalogue()`. `source(faixa)` devolve a URL e informa se a posição é ajustável. Arquivos e podcasts podem usar uma origem sob demanda. Um provedor futuro pode resolver a programação vigente para a faixa selecionada ou apontar para uma transmissão ao vivo com ajuste de posição desativado. Formatos além do suporte nativo do navegador exigirão um adaptador próprio. Nesta entrega, o catálogo serve os seis MP3 locais e seus créditos.

## Verificação

- Build Vite com 14 entradas e regressões sobre os módulos emitidos, com DOM e APIs simuladas. Foram cobertos acesso direto, histórico, URL SCAR, filtros, montagem e desmontagem, temas, teclado, retomada, progresso de leitura, importação e exportação na Curia, cadastro, login, migração, logout, expiração, contadores e notificações.
- Firefox headless executou o shell com documentos locais e um MP3 da rádio. O teste percorreu as 14 páginas, incluindo um artigo com SCAR, e voltou à Capa. O tempo do áudio avançou em cada troca, de 0,12 s a 7,48 s no percurso completo. O elemento, a origem e o carregamento de mídia permaneceram os mesmos. O teste foi feito com áudio silenciado. O ambiente `file:` exigiu que a mudança de caminho do histórico fosse adaptada no cenário de teste. Os caminhos reais e voltar/avançar foram verificados separadamente no teste de DOM.
- O Firefox conferiu 30 combinações de cena e largura, em 320, 390, 768, 1024 e 1440 CSS px. O documento e os painéis couberam nessas larguras sem rolagem horizontal indevida. Os mínimos de contraste no tema claro foram 4,99:1 para texto, 7,34:1 para botões preenchidos, 5,67:1 para foco, 3,84:1 para contornos de controle e 3,87:1 para o progresso de leitura. O cálculo inclui os cinco acentos e o hover.
- `npm run preview` retornou `EPERM` ao abrir a porta no ambiente. A integração HTTP com os serviços reais, a consulta ao vivo ao Mempool.space e a verificação com leitor de tela ficaram pendentes. O build mantém o aviso de uma notícia já presente no catálogo sem arquivo Markdown. A sintaxe JavaScript passou no Node. O lint requer a configuração do ESLint 10, ausente no projeto.

[Capturas da homologação](evidencias/iii-1/README.md)
