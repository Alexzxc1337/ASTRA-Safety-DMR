import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const JSON_RECORDS_FILE = path.join(process.cwd(), 'astra_records.json');
const LEGACY_MIRROR_FILE = path.join(process.cwd(), 'mysql_cpanel_store.json');

interface PersistedJsonStore {
  pinCode: string;
  lastSyncedAt: string | null;
  pinApproved: boolean;
  payload: Record<string, unknown> | null;
}

function readJsonStore(): PersistedJsonStore {
  try {
    if (fs.existsSync(JSON_RECORDS_FILE)) {
      const raw = fs.readFileSync(JSON_RECORDS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
    if (fs.existsSync(LEGACY_MIRROR_FILE)) {
      const raw = fs.readFileSync(LEGACY_MIRROR_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {
    // Fallback below
  }
  return {
    pinCode: process.env.SYNC_APPROVAL_PIN || '133702',
    lastSyncedAt: null,
    pinApproved: false,
    payload: null,
  };
}

function writeJsonStore(store: PersistedJsonStore): void {
  try {
    fs.writeFileSync(JSON_RECORDS_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Ignore write error in read-only environments
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Check JSON store status
  app.get(['/api/records/status', '/api/mysql/status'], (_req, res) => {
    const store = readJsonStore();
    res.json({
      connected: true,
      mode: 'json_file_store',
      hostLabel: 'astra_records.json',
      lastSyncedAt: store.lastSyncedAt,
      pinApproved: store.pinApproved,
    });
  });

  // Get stored records from astra_records.json
  app.get(['/api/records', '/api/mysql/state'], (_req, res) => {
    const store = readJsonStore();
    res.json({
      lastSyncedAt: store.lastSyncedAt,
      pinApproved: store.pinApproved,
      payload: store.payload,
    });
  });

  // Save/update records anytime into astra_records.json (when unlocked or approved via 6-digit PIN)
  app.post(['/api/records/save', '/api/mysql/sync'], (req, res) => {
    const { pin, targetPin, payload } = req.body || {};
    const store = readJsonStore();
    const storedPin =
      store.pinCode && store.pinCode !== '123456' ? store.pinCode : '133702';
    const activePin =
      typeof targetPin === 'string' && /^\d{6}$/.test(targetPin) && targetPin !== '123456'
        ? targetPin
        : storedPin;

    // If a PIN was explicitly provided, validate it
    if (pin !== undefined && (typeof pin !== 'string' || !/^\d{6}$/.test(pin) || pin !== activePin)) {
      res.status(401).json({
        ok: false,
        error: 'Invalid 6-digit approval PIN.',
      });
      return;
    }

    const nowFormatted = new Date().toLocaleTimeString('en-US', {
      timeZone: 'Asia/Manila',
      hour: '2-digit',
      minute: '2-digit',
    });

    const updatedStore: PersistedJsonStore = {
      pinCode: activePin,
      lastSyncedAt: nowFormatted,
      pinApproved: true,
      payload: payload || store.payload,
    };
    writeJsonStore(updatedStore);

    res.json({
      ok: true,
      file: 'astra_records.json',
      lastSyncedAt: nowFormatted,
      pinApproved: true,
    });
  });

  // Bind port 3000 immediately so dev server readiness probes succeed right away
  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ASTRA Safety & DOLE JSON Server running on http://localhost:${PORT}`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
        watch: null,
      },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return httpServer;
}

startServer();


