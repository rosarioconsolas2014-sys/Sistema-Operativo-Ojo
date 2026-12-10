import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import {
  attachSignalingServer,
  getLanSubnetKey,
  getServerLanAddresses,
  normalizeIp,
} from './signaling.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    maxHttpBufferSize: 1024 * 1024, // 1 MB max per signaling/relay packet
    pingInterval: 15000,
    pingTimeout: 20000,
    cors: {
      origin: true,
      credentials: true,
    },
  });

  const signaling = attachSignalingServer(io);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'FileDesk Signaling & Relay',
      activeDevices: signaling.getActiveCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/network-info', (req, res) => {
    const rawIp =
      req.headers['x-forwarded-for'] ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    const clientIp = normalizeIp(Array.isArray(rawIp) ? rawIp[0] : rawIp);

    const iceServers = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];

    if (process.env.TURN_SERVER_URL) {
      iceServers.push({
        urls: process.env.TURN_SERVER_URL,
        username: process.env.TURN_USERNAME || undefined,
        credential: process.env.TURN_CREDENTIAL || undefined,
      });
    }

    res.json({
      clientIp,
      lanSubnet: getLanSubnetKey(clientIp),
      lanInterfaces: getServerLanAddresses(),
      iceServers,
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: rootDir,
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(rootDir, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FileDesk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FileDesk server:', err);
  process.exit(1);
});
