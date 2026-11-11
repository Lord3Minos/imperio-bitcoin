const { resolve } = require('node:path');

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
  publicDir: resolve(__dirname, 'src'),
  // DEV B: o frontend segue chamando fetch('/api/...')
  // e o Vite encaminha para o Spring Boot em http://localhost:8080
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  },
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

        mercado: resolve(__dirname, 'src/pages/mercado.html'),
        comunidade: resolve(__dirname, 'src/pages/comunidade.html'),
        exclusivo: resolve(__dirname, 'src/pages/exclusivo.html'),
        privacidade: resolve(__dirname, 'src/pages/privacidade.html'),
        contato: resolve(__dirname, 'src/pages/contato.html')
      }
    }
  }
};
