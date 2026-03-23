import http from 'node:http';
import { HEALTH_PORT } from './config.js';
import { CONTRACT_DEFS } from './backfill.js';
import { getLastProcessedBlock } from './supabase.js';

let server: http.Server | null = null;
let startedAt: string = '';

export function startHealthServer(): void {
  startedAt = new Date().toISOString();

  server = http.createServer(async (_req, res) => {
    try {
      const entries = await Promise.all(
        CONTRACT_DEFS.map(async (def) => {
          const block = await getLastProcessedBlock(def.name);
          return [def.name, block.toString()] as const;
        }),
      );
      const contracts = Object.fromEntries(entries);

      const body = JSON.stringify(
        {
          status: 'ok',
          startedAt,
          uptime: process.uptime(),
          contracts,
        },
        null,
        2,
      );

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(body);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'error',
          message: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[health] Port ${HEALTH_PORT} in use, skipping health server`);
      server = null;
    } else {
      throw err;
    }
  });

  server.listen(HEALTH_PORT, () => {
    console.log(`[health] HTTP health check on port ${HEALTH_PORT}`);
  });
}

export function stopHealthServer(): void {
  if (server) {
    server.close();
    server = null;
    console.log('[health] Server stopped');
  }
}
