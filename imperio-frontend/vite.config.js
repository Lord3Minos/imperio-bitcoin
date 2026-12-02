const { resolve } = require('node:path');
const htmlPartials = require('./scripts/html-partials.cjs');
const routes = require('./src/pages/routes.json');

const proxy = {
  '/api/auth': { target: process.env.CADASTRO_URL || 'http://127.0.0.1:8081' },
  '/api/compartilhamentos': { target: process.env.COMPARTILHAMENTO_URL || 'http://127.0.0.1:8082' },
  '/api/notificacoes': { target: process.env.NOTIFICACAO_URL || 'http://127.0.0.1:8083' },
  '/api/editorial': { target: process.env.EDITORIAL_URL || 'http://127.0.0.1:8080' },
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
      input: Object.fromEntries(routes.map(page => [page, resolve(__dirname, `src/pages/${page}.html`)]))
    }
  }
};
