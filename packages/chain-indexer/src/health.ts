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
      const contracts: Record<string, string> = {};
      for (const def of CONTRACT_DEFS) {
        const block = await getLastProcessedBlock(def.name);
        contracts[def.name] = block.toString();
      }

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
