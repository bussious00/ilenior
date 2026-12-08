import 'dotenv/config';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';

const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: false });
}
import * as cheerio from 'cheerio';
import {
  addSymbols,
  bootstrapAdmin,
  deleteNote,
  deletePortfolioItem,
  deleteSymbol,
  getAuthStatus,
  getFullBackup,
  getNotes,
  getStorefrontData,
  getSymbols,
  revokeToken,
  updateStorefrontConfig,
  uploadPortfolioImage,
  upsertNote,
  upsertPortfolioItem,
  verifyAdminStep1,
  verifyAdminStep2Pin,
  verifyToken,
} from './store.ts';
import {
  exploreConcept,
  normalizeAiError,
  paraphraseWording,
  translateWording,
} from './ai.ts';
import type { PortfolioItem, RichNote, StorefrontConfig, SymbolEntry } from '../src/types/store.ts';

interface AuthedRequest extends Request {
  adminEmail?: string;
  bearerToken?: string;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token, 'admin');
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  req.adminEmail = payload.email;
  req.bearerToken = token;
  next();
}

export function resolveOrigin(req: Request, defaultPort = 3000): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl.startsWith('http') && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/$/, '');
  }
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string'
      ? forwardedProto.split(',')[0].trim()
      : req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${defaultPort}`;
  return `${proto}://${host}`;
}

export function injectAbsoluteOgUrls(html: string, origin: string): string {
  const cleanOrigin = origin.replace(/\/$/, '');
  const ogImage = `${cleanOrigin}/og-preview.png`;
  return html
    .replace(
      /(<meta\s+property="og:image"\s+content=")[^"]*(")/s,
      `$1${ogImage}$2`
    )
    .replace(
      /(<meta\s+property="og:image:secure_url"\s+content=")[^"]*(")/s,
      `$1${ogImage}$2`
    )
    .replace(
      /(<meta\s+property="og:url"\s+content=")[^"]*(")/s,
      `$1${cleanOrigin}/$2`
    )
    .replace(
      /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/s,
      `$1${ogImage}$2`
    );
}

function parseSymbolsFromLines(lines: string[], defaultCategory = 'Imported Symbols'): SymbolEntry[] {
  const now = new Date().toISOString();
  const entries: SymbolEntry[] = [];
  let currentCategory = defaultCategory;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '');
    if (line.length === 0 || /^[ \t]+$/.test(line)) continue;

    const asciiTrimmed = line.replace(/^[ \t]+|[ \t]+$/g, '');

    if (/^[a-zA-Z0-9\s&/-]{2,40}:?$/.test(asciiTrimmed) && !/[^\w\s&/:-]/.test(asciiTrimmed)) {
      currentCategory = asciiTrimmed.replace(/:$/, '').trim();
      continue;
    }

    if (asciiTrimmed.includes(' ') && asciiTrimmed.length > 28 && !/[a-zA-Z]{4,}/.test(asciiTrimmed)) {
      const parts = asciiTrimmed.split(/[ \t]+/).filter(Boolean);
      for (const part of parts) {
        if (part.length <= 32) {
          entries.push({
            id: `sym-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            category: currentCategory,
            label: `${currentCategory} glyph`,
            symbol: part,
            createdAt: now,
          });
        }
      }
    } else {
      entries.push({
        id: `sym-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        category: currentCategory,
        label: asciiTrimmed.slice(0, 28) || 'Unicode spacer',
        symbol: line,
        createdAt: now,
      });
    }
  }

  return entries.slice(0, 200);
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/storefront', async (_req, res) => {
    try {
      const data = await getStorefrontData();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to load storefront.' });
    }
  });

  app.get('/api/auth/status', async (req, res) => {
    try {
      const status = await getAuthStatus();
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const authenticated = Boolean(token && verifyToken(token, 'admin'));
      res.json({ ...status, authenticated });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/auth/bootstrap', async (req, res) => {
    try {
      const { email, password, pin } = req.body as {
        email?: string;
        password?: string;
        pin?: string;
      };
      await bootstrapAdmin(String(email ?? ''), String(password ?? ''), String(pin ?? ''));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Bootstrap failed.' });
    }
  });

  app.post('/api/auth/login-step1', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const preAuthToken = await verifyAdminStep1(email, password);
      res.json({ preAuthToken });
    } catch (err) {
      res.status(401).json({ error: (err as Error).message || 'Invalid credentials.' });
    }
  });

  app.post('/api/auth/verify-pin', async (req, res) => {
    try {
      const { preAuthToken, pin } = req.body as { preAuthToken?: string; pin?: string };
      if (!preAuthToken || !pin) {
        res.status(400).json({ error: 'Verification token and 6-digit PIN are required.' });
        return;
      }
      const sessionToken = await verifyAdminStep2Pin(preAuthToken, pin);
      res.json({ sessionToken });
    } catch (err) {
      res.status(401).json({ error: (err as Error).message || 'PIN verification failed.' });
    }
  });

  app.post('/api/auth/logout', requireAdmin, (req: AuthedRequest, res) => {
    if (req.bearerToken) {
      revokeToken(req.bearerToken);
    }
    res.json({ ok: true });
  });

  app.put('/api/admin/storefront', requireAdmin, async (req, res) => {
    try {
      const config = req.body as StorefrontConfig;
      if (!config || !Array.isArray(config.pricelist)) {
        res.status(400).json({ error: 'Invalid storefront payload.' });
        return;
      }
      const saved = await updateStorefrontConfig(config);
      res.json({ config: saved });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to update storefront.' });
    }
  });

  app.post('/api/admin/portfolio', requireAdmin, async (req, res) => {
    try {
      const item = req.body as PortfolioItem;
      if (!item?.title?.trim()) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      const created = await upsertPortfolioItem({
        ...item,
        title: item.title.trim(),
        excerpt: typeof item.excerpt === 'string' ? item.excerpt : '',
        fullText: typeof item.fullText === 'string' ? item.fullText : '',
        id: item.id || `port-${Date.now()}`,
        createdAt: item.createdAt || new Date().toISOString(),
      });
      res.json({ item: created });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to save portfolio item.' });
    }
  });

  app.put('/api/admin/portfolio/:id', requireAdmin, async (req, res) => {
    try {
      const item = req.body as PortfolioItem;
      if (!item?.title?.trim()) {
        res.status(400).json({ error: 'Title is required.' });
        return;
      }
      const updated = await upsertPortfolioItem({
        ...item,
        title: item.title.trim(),
        excerpt: typeof item.excerpt === 'string' ? item.excerpt : '',
        fullText: typeof item.fullText === 'string' ? item.fullText : '',
        id: req.params.id,
      });
      res.json({ item: updated });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to update portfolio item.' });
    }
  });

  app.delete('/api/admin/portfolio/:id', requireAdmin, async (req, res) => {
    try {
      await deletePortfolioItem(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Failed to delete portfolio item.' });
    }
  });

  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    try {
      const { dataUrl, mimeType, fileName } = req.body as {
        dataUrl?: string;
        mimeType?: string;
        fileName?: string;
      };
      if (!dataUrl || !mimeType) {
        res.status(400).json({ error: 'Image data and MIME type are required.' });
        return;
      }
      const imageUrl = await uploadPortfolioImage(dataUrl, mimeType, fileName || 'portfolio-art');
      res.json({ imageUrl });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message || 'Image upload failed.' });
    }
  });

  app.get('/api/admin/notes', requireAdmin, async (_req, res) => {
    try {
      const notes = await getNotes();
      res.json({ notes });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/notes', requireAdmin, async (req, res) => {
    try {
      const note = req.body as RichNote;
      const saved = await upsertNote({
        id: note.id || `note-${Date.now()}`,
        title: note.title || 'Untitled Note',
        contentHtml: note.contentHtml || '',
        updatedAt: new Date().toISOString(),
      });
      res.json({ note: saved });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/admin/notes/:id', requireAdmin, async (req, res) => {
    try {
      const note = req.body as RichNote;
      const saved = await upsertNote({
        ...note,
        id: req.params.id,
      });
      res.json({ note: saved });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/admin/notes/:id', requireAdmin, async (req, res) => {
    try {
      await deleteNote(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/symbols', requireAdmin, async (_req, res) => {
    try {
      const symbols = await getSymbols();
      res.json({ symbols });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/symbols/bulk', requireAdmin, async (req, res) => {
    try {
      const { rawText, category } = req.body as { rawText?: string; category?: string };
      if (!rawText || rawText.replace(/\r?\n/g, '').length === 0 || /^[ \t\r\n]+$/.test(rawText)) {
        res.status(400).json({ error: 'Paste at least one symbol or code line.' });
        return;
      }
      const lines = rawText.split(/\r?\n/);
      const entries = parseSymbolsFromLines(lines, category || 'Custom Symbols');
      const symbols = await addSymbols(entries);
      res.json({ symbols, addedCount: entries.length });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/admin/symbols/import-url', requireAdmin, async (req, res) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url) {
        res.status(400).json({ error: 'URL is required.' });
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(url.trim());
      } catch {
        res.status(400).json({ error: 'Invalid URL format.' });
        return;
      }

      if (parsed.protocol !== 'https:' || parsed.hostname !== 'telegra.ph') {
        res.status(400).json({
          error: 'Only https://telegra.ph/* URLs are permitted for direct import.',
        });
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: { 'User-Agent': 'ilenior-studio-importer/1.0' },
      });
      clearTimeout(timeout);

      if (!response.ok) {
        res.status(502).json({
          error: `Remote page returned status ${response.status}. You can copy and use Bulk Paste directly.`,
        });
        return;
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      const extractedLines: string[] = [];
      $('article p, article pre, article code, article li, article h3, article h4').each(
        (_idx, el) => {
          const text = $(el).text();
          if (text) {
            for (const subline of text.split(/\r?\n/)) {
              if (subline.trim()) extractedLines.push(subline.trim());
            }
          }
        }
      );

      const entries = parseSymbolsFromLines(extractedLines, 'Telegra.ph Archive');
      if (entries.length === 0) {
        res.status(422).json({
          error: 'No symbol lines could be extracted from that page. Try Bulk Paste instead.',
        });
        return;
      }

      const symbols = await addSymbols(entries);
      res.json({ symbols, addedCount: entries.length });
    } catch (err) {
      res.status(502).json({
        error: `Import could not complete (${(err as Error).message}). Please use Bulk Paste directly.`,
      });
    }
  });

  app.delete('/api/admin/symbols/:id', requireAdmin, async (req, res) => {
    try {
      await deleteSymbol(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/backup', requireAdmin, async (req, res) => {
    try {
      const backup = await getFullBackup();
      const format = String(req.query.format || 'json').toLowerCase();
      if (format === 'csv') {
        const escapeCsv = (val: string = '') => `"${String(val).replace(/"/g, '""')}"`;
        const rows = [
          ['Type', 'ID', 'Title/Label', 'Category', 'Status', 'Content'],
          ...backup.portfolio.map((p) => [
            'portfolio',
            p.id,
            p.title,
            p.category,
            p.status || 'Showcase',
            p.fullText,
          ]),
          ...backup.notes.map((n) => ['note', n.id, n.title, 'Rich Note', 'Active', n.contentHtml]),
          ...backup.symbols.map((s) => ['symbol', s.id, s.label, s.category, 'Active', s.symbol]),
        ];
        const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="ilenior-backup.csv"');
        res.send(csv);
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="ilenior-backup.json"');
      res.send(JSON.stringify(backup, null, 2));
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/supabase-schema', requireAdmin, (_req, res) => {
    const schemaPath = path.resolve(process.cwd(), 'supabase', 'schema.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'Schema file not found.' });
      return;
    }
    res.json({ sql: fs.readFileSync(schemaPath, 'utf8') });
  });

  app.post('/api/ai/translate', requireAdmin, async (req, res) => {
    try {
      const { text, sourceLang, targetLang, register } = req.body as {
        text?: string;
        sourceLang?: string;
        targetLang?: string;
        register?: string;
      };
      if (!text?.trim() || !targetLang) {
        res.status(400).json({ error: 'Teks sumber dan bahasa tujuan wajib diisi.' });
        return;
      }
      const result = await translateWording({
        text,
        sourceLang: sourceLang || 'Auto-detect',
        targetLang,
        register: register || 'Literary & faithful',
      });
      res.json(result);
    } catch (err) {
      const safeErr = normalizeAiError(err);
      res.status(safeErr.statusCode).json({ error: safeErr.message });
    }
  });

  app.post('/api/ai/paraphrase', requireAdmin, async (req, res) => {
    try {
      const { text, mode, pov, writingStyle, language } = req.body as {
        text?: string;
        mode?: string;
        pov?: string;
        writingStyle?: string;
        language?: string;
      };
      if (!text?.trim()) {
        res.status(400).json({ error: 'Teks yang ingin diparafrase wajib diisi.' });
        return;
      }
      const result = await paraphraseWording({
        text,
        mode: mode || 'Standard',
        pov: pov || 'Keep original POV',
        writingStyle: writingStyle || 'Preserve natural',
        language: language || 'Same as source',
      });
      res.json(result);
    } catch (err) {
      const safeErr = normalizeAiError(err);
      res.status(safeErr.statusCode).json({ error: safeErr.message });
    }
  });

  app.post('/api/ai/explore', requireAdmin, async (req, res) => {
    try {
      const { themeInput, accountType, language } = req.body as {
        themeInput?: string;
        accountType?: string;
        language?: string;
      };
      if (!themeInput?.trim()) {
        res.status(400).json({ error: 'Tema atau kata kunci konsep wajib diisi.' });
        return;
      }
      const result = await exploreConcept({
        themeInput,
        accountType: accountType || 'Editorial / RP / Brand',
        language: language || 'English & Indonesian',
      });
      res.json(result);
    } catch (err) {
      const safeErr = normalizeAiError(err);
      res.status(safeErr.statusCode).json({ error: safeErr.message });
    }
  });

  return app;
}
