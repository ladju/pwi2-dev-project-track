import type { Plugin, ViteDevServer, PreviewServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { initializeDatabaseIfMissing } from './seedDb';

export interface FactoryDbPayload {
  version: number;
  lastModified: number;
  lastUpdatedBy?: string;
  projects?: unknown[];
  handoffLogs?: unknown[];
  processPICs?: unknown[];
  overtimeSchedules?: unknown[];
  customImages?: Record<string, string>;
}

const DB_DIR = path.resolve(process.cwd(), 'local_data');
const DB_FILE = path.join(DB_DIR, 'factory-erp-db.json');
const DB_TMP = path.join(DB_DIR, 'factory-erp-db.json.tmp');

function ensureDbDirectory(): void {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
}

function readDb(): FactoryDbPayload | null {
  ensureDbDirectory();
  if (!fs.existsSync(DB_FILE)) {
    initializeDatabaseIfMissing();
  }
  if (!fs.existsSync(DB_FILE)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as FactoryDbPayload;
  } catch (err) {
    console.error('[LAN Sync] Failed to parse factory DB file:', err);
    return null;
  }
}

function writeDb(data: FactoryDbPayload): boolean {
  ensureDbDirectory();
  try {
    fs.writeFileSync(DB_TMP, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(DB_TMP, DB_FILE);
    return true;
  } catch (err) {
    console.error('[LAN Sync] Failed to atomically write factory DB file:', err);
    return false;
  }
}

export function factoryLanSyncPlugin(): Plugin {
  const handleSyncRequest = (req: any, res: any, next: () => void) => {
    const url = req.url || '';

    // Version check endpoint: /api/erp-sync/version
    if (url.startsWith('/api/erp-sync/version')) {
      const db = readDb();
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-cache, no-store');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end(
        JSON.stringify({
          exists: !!db,
          version: db?.version || 0,
          lastModified: db?.lastModified || 0,
          lastUpdatedBy: db?.lastUpdatedBy || 'system',
        })
      );
      return;
    }

    // Main sync endpoint: /api/erp-sync
    if (url.startsWith('/api/erp-sync')) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-Modified-Since');

      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        const db = readDb();
        if (!db) {
          res.setHeader('Content-Type', 'application/json');
          res.statusCode = 404;
          res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ exists: false, message: 'Database not initialized yet' }));
          return;
        }

        const ifModifiedSince = req.headers['if-modified-since'];
        if (ifModifiedSince && Number(ifModifiedSince) >= db.lastModified) {
          res.statusCode = 304;
          res.end();
          return;
        }

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-cache, no-store');
        res.setHeader('Last-Modified', String(db.lastModified));
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        res.end(JSON.stringify(db));
        return;
      }

      if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString();
        });

        req.on('end', () => {
          try {
            const parsed = JSON.parse(body);
            const currentDb = readDb();
            const newVersion = (currentDb?.version || 0) + 1;
            const now = Date.now();

            const payload: FactoryDbPayload = {
              version: newVersion,
              lastModified: now,
              lastUpdatedBy: parsed.updatedBy || 'client',
              projects: parsed.projects !== undefined ? parsed.projects : currentDb?.projects,
              handoffLogs: parsed.handoffLogs !== undefined ? parsed.handoffLogs : currentDb?.handoffLogs,
              processPICs: parsed.processPICs !== undefined ? parsed.processPICs : currentDb?.processPICs,
              overtimeSchedules: parsed.overtimeSchedules !== undefined ? parsed.overtimeSchedules : currentDb?.overtimeSchedules,
              customImages: parsed.customImages !== undefined ? parsed.customImages : currentDb?.customImages,
            };

            const success = writeDb(payload);
            if (success) {
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  success: true,
                  version: payload.version,
                  lastModified: payload.lastModified,
                })
              );
            } else {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, message: 'Disk write error' }));
            }
          } catch (err: any) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, message: 'Invalid JSON', error: err.message }));
          }
        });
        return;
      }
    }

    next();
  };

  return {
    name: 'factory-lan-sync',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(handleSyncRequest);
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use(handleSyncRequest);
    },
  };
}
