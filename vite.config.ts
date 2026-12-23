import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const localRiskApiPlugin = (): Plugin => {
  let cachedPayload: unknown = null;
  let cachedAt = 0;

  return {
    name: 'local-risk-api',
    configureServer(server) {
      server.middlewares.use('/api/risk', async (req, res) => {
        const forceRefresh = req.url?.includes('refresh=1');
        const now = Date.now();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');

        if (!forceRefresh && cachedPayload && now - cachedAt < 5 * 60 * 1000) {
          res.statusCode = 200;
          res.end(JSON.stringify(cachedPayload));
          return;
        }

        try {
          const mod = (await server.ssrLoadModule('/api/risk.ts')) as {
            fetchRiskData: () => Promise<unknown>;
          };
          const payload = await mod.fetchRiskData();
          cachedPayload = payload;
          cachedAt = now;
          res.statusCode = 200;
          res.end(JSON.stringify(payload));
        } catch (error) {
          console.error('[local-risk-api] failed:', error);
          res.statusCode = 502;
          res.end(JSON.stringify({ error: 'Failed to fetch live market data' }));
        }
      });
    }
  };
};

export default defineConfig(() => ({
  server: {
    port: 3000,
    host: '0.0.0.0'
  },
  plugins: [react(), tailwindcss(), localRiskApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.')
    }
  }
}));
