const { resolve } = require('node:path');
const htmlPartials = require('./scripts/html-partials.cjs');

const proxy = {
  '/api/auth': { target: process.env.CADASTRO_URL || 'http://127.0.0.1:8081' },
  '/api/compartilhamentos': { target: process.env.COMPARTILHAMENTO_URL || 'http://127.0.0.1:8082' },
  '/api/notificacoes': { target: process.env.NOTIFICACAO_URL || 'http://127.0.0.1:8083' },
  '/api/posts': { target: process.env.EDITORIAL_URL || 'http://127.0.0.1:8080' },
};

/**
 * Vite multi-page (MPA)
 * - HTML fica em: src/pages
 * - Assets ficam em: src/assets
 *
 * Por quê: deixar o projeto "pré-montado" para um grupo preencher com conteúdo,
 * sem depender de framework.
 */
module.exports = {
  root: resolve(__dirname, 'src/pages'),
  base: './',
  plugins: [htmlPartials],
  publicDir: resolve(__dirname, 'src'),
  server: { proxy },
  preview: { proxy },
  // Nota: ao usar publicDir=src, você pode referenciar arquivos com:
  // /assets/...
  // Porém aqui estamos usando paths relativos (../assets/..), que também funcionam.

  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'src/pages/index.html'),
        noticias: resolve(__dirname, 'src/pages/noticias.html'),
        analises: resolve(__dirname, 'src/pages/analises.html'),
        debates: resolve(__dirname, 'src/pages/debates.html'),
        // ✅ adicionar estes dois:
        post: resolve(__dirname, 'src/pages/post.html'),
        autor: resolve(__dirname, 'src/pages/autor.html'),
        conta: resolve(__dirname, 'src/pages/conta.html'),
        curia: resolve(__dirname, 'src/pages/curia.html'),
        biblioteca: resolve(__dirname, 'src/pages/biblioteca.html'),

        mercado: resolve(__dirname, 'src/pages/mercado.html'),
        comunidade: resolve(__dirname, 'src/pages/comunidade.html'),
        exclusivo: resolve(__dirname, 'src/pages/exclusivo.html'),
        privacidade: resolve(__dirname, 'src/pages/privacidade.html'),
        contato: resolve(__dirname, 'src/pages/contato.html')
      }
    }
  }
};
