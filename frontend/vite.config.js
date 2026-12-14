import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function attachNo304Middleware(server) {
  server.middlewares.use((req, res, next) => {
    delete req.headers['if-none-match'];
    delete req.headers['if-modified-since'];

    const origSetHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) => {
      const lower = String(name).toLowerCase();
      if (lower === 'etag' || lower === 'last-modified') {
        return res;
      }
      if (lower === 'cache-control') {
        return origSetHeader(name, 'no-store');
      }
      return origSetHeader(name, value);
    };

    const origWriteHead = res.writeHead.bind(res);
    res.writeHead = (statusCode, statusMessage, headers) => {
      const code = statusCode === 304 ? 200 : statusCode;
      res.removeHeader('etag');
      res.removeHeader('last-modified');
      origSetHeader('Cache-Control', 'no-store');
      if (typeof statusMessage === 'object' && statusMessage !== null) {
        return origWriteHead(code, statusMessage);
      }
      return origWriteHead(code, statusMessage, headers);
    };

    const origEnd = res.end.bind(res);
    res.end = (...args) => {
      if (res.statusCode === 304) {
        res.statusCode = 200;
      }
      return origEnd(...args);
    };

    next();
  });
}

function no304DevPlugin() {
  return {
    name: 'no-304-dev',
    configureServer(server) {
      attachNo304Middleware(server);
    },
    configurePreviewServer(server) {
      attachNo304Middleware(server);
    },
  };
}

export default defineConfig({
  plugins: [react(), no304DevPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
            return 'vendor-react';
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('axios') || id.includes('socket.io-client') || id.includes('engine.io')) {
            return 'vendor-network';
          }
          return 'vendor-misc';
        },
      },
    },
  },
  server: {
    host: 'localhost',
    port: 5173,
    headers: {
      'Cache-Control': 'no-store',
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/seed-assets': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://127.0.0.1:5000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: 'localhost',
    port: 5173,
    headers: {
      'Cache-Control': 'no-store',
    },
  },
});
