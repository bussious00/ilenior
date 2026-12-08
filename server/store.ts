import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_NOTES,
  DEFAULT_PORTFOLIO,
  DEFAULT_STOREFRONT_CONFIG,
  DEFAULT_SYMBOLS,
  type PortfolioItem,
  type RichNote,
  type StorefrontConfig,
  type SymbolEntry,
} from '../src/types/store.ts';

interface AdminCredentialRecord {
  email: string;
  passwordHash: string;
  pinHash: string;
  updatedAt: string;
}

interface LocalStoreData {
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  notes: RichNote[];
  symbols: SymbolEntry[];
  adminCredential: AdminCredentialRecord | null;
}

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const SEED_DATA_FILE = path.resolve(process.cwd(), 'data', 'ilenior-store.json');
const DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'ilenior-data')
  : path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'ilenior-store.json');
const UPLOAD_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'ilenior-uploads')
  : path.resolve(process.cwd(), 'public', 'uploads');

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const stableMaterial = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.ADMIN_PASSWORD,
    process.env.ADMIN_PIN,
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join('|');
  if (stableMaterial) {
    return crypto.createHmac('sha256', 'ilenior-studio-session-v1').update(stableMaterial).digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();

const revokedTokens = new Set<string>();

function ensureDirs(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(value: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(value, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sanitizeNoteHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<(iframe|object|embed|form|input|button|meta|link)[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export interface TokenPayload {
  email: string;
  stage: 'preauth' | 'admin';
  exp: number;
  jti: string;
}

export function issueToken(email: string, stage: 'preauth' | 'admin', ttlMs: number): string {
  const payload: TokenPayload = {
    email,
    stage,
    exp: Date.now() + ttlMs,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string, expectedStage: 'preauth' | 'admin'): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    if (!constantTimeEquals(sig, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!decoded || decoded.stage !== expectedStage) return null;
    if (Date.now() > decoded.exp) return null;
    if (revokedTokens.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function revokeToken(token: string): void {
  const payload = verifyToken(token, 'admin');
  if (payload) {
    revokedTokens.add(payload.jti);
  }
}

function getSupabaseClients(): {
  service: SupabaseClient | null;
  anon: SupabaseClient | null;
} {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!url) return { service: null, anon: null };

  const service = serviceKey
    ? createClient(url, serviceKey, { auth: { persistSession: false } })
    : anonKey
      ? createClient(url, anonKey, { auth: { persistSession: false } })
      : null;

  const anon = anonKey
    ? createClient(url, anonKey, { auth: { persistSession: false } })
    : null;

  return { service, anon };
}

function readLocalStore(): LocalStoreData {
  const dirsReady = ensureDirs();
  const sourceFile = fs.existsSync(DATA_FILE)
    ? DATA_FILE
    : fs.existsSync(SEED_DATA_FILE)
      ? SEED_DATA_FILE
      : null;

  if (!sourceFile) {
    const initial: LocalStoreData = {
      config: DEFAULT_STOREFRONT_CONFIG,
      portfolio: DEFAULT_PORTFOLIO,
      notes: DEFAULT_NOTES,
      symbols: DEFAULT_SYMBOLS,
      adminCredential: null,
    };
    if (dirsReady) {
      try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
      } catch {
        // Ignore read-only filesystem in serverless environments
      }
    }
    return initial;
  }
  try {
    const raw = fs.readFileSync(sourceFile, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    const cfg = parsed.config ?? DEFAULT_STOREFRONT_CONFIG;
    if (cfg.contact?.operatingHours === '08.00 – 22.00 WIB daily') {
      cfg.contact.operatingHours = '08.00–21.00';
      cfg.termsId = DEFAULT_STOREFRONT_CONFIG.termsId;
      cfg.termsEn = DEFAULT_STOREFRONT_CONFIG.termsEn;
      cfg.faq = DEFAULT_STOREFRONT_CONFIG.faq;
    }
    return {
      config: cfg,
      portfolio: Array.isArray(parsed.portfolio) ? parsed.portfolio : DEFAULT_PORTFOLIO,
      notes: Array.isArray(parsed.notes) ? parsed.notes : DEFAULT_NOTES,
      symbols: Array.isArray(parsed.symbols) ? parsed.symbols : DEFAULT_SYMBOLS,
      adminCredential: parsed.adminCredential ?? null,
    };
  } catch {
    return {
      config: DEFAULT_STOREFRONT_CONFIG,
      portfolio: DEFAULT_PORTFOLIO,
      notes: DEFAULT_NOTES,
      symbols: DEFAULT_SYMBOLS,
      adminCredential: null,
    };
  }
}

function writeLocalStore(data: LocalStoreData): void {
  if (!ensureDirs()) return;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // Keep runtime graceful on read-only serverless environments
  }
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SUPABASE_ANON_KEY?.trim();
  return Boolean(url && key);
}

export async function getStorefrontData(): Promise<{
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  syncMode: 'supabase' | 'express-local';
  supabaseConfigured: boolean;
}> {
  const { service } = getSupabaseClients();
  const local = readLocalStore();

  if (service) {
    try {
      const [{ data: cfgRow, error: cfgErr }, { data: portRows, error: portErr }] =
        await Promise.all([
          service.from('storefront_config').select('data').eq('id', 'main').maybeSingle(),
          service.from('portfolio_items').select('*').order('created_at', { ascending: false }),
        ]);

      if (!cfgErr && !portErr) {
        let config = local.config;
        if (cfgRow?.data) {
          config = cfgRow.data as StorefrontConfig;
        } else {
          await service
            .from('storefront_config')
            .upsert({ id: 'main', data: local.config, updated_at: new Date().toISOString() });
        }

        let portfolio = local.portfolio;
        if (portRows && portRows.length > 0) {
          portfolio = portRows.map((row) => ({
            id: String(row.id),
            title: String(row.title),
            category: row.category as PortfolioItem['category'],
            excerpt: String(row.excerpt ?? ''),
            fullText: String(row.full_text ?? ''),
            imageUrl: String(row.image_url),
            status: row.status as PortfolioItem['status'],
            characterCount: Number(row.character_count ?? 0),
            createdAt: String(row.created_at),
          }));
        } else {
          await service.from('portfolio_items').upsert(
            local.portfolio.map((item) => ({
              id: item.id,
              title: item.title,
              category: item.category,
              excerpt: item.excerpt,
              full_text: item.fullText,
              image_url: item.imageUrl,
              status: item.status,
              character_count: item.characterCount,
              created_at: item.createdAt,
            }))
          );
        }

        return {
          config,
          portfolio,
          syncMode: 'supabase',
          supabaseConfigured: true,
        };
      }
    } catch {
      // Fall back gracefully to local Express store if tables are not yet provisioned
    }
  }

  return {
    config: local.config,
    portfolio: local.portfolio,
    syncMode: 'express-local',
    supabaseConfigured: isSupabaseConfigured(),
  };
}

export async function updateStorefrontConfig(nextConfig: StorefrontConfig): Promise<StorefrontConfig> {
  const stamped: StorefrontConfig = {
    ...nextConfig,
    updatedAt: new Date().toISOString(),
  };
  const local = readLocalStore();
  local.config = stamped;
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service
        .from('storefront_config')
        .upsert({ id: 'main', data: stamped, updated_at: stamped.updatedAt });
    } catch {
      // Keep local persistence active
    }
  }
  return stamped;
}

export async function upsertPortfolioItem(item: PortfolioItem): Promise<PortfolioItem> {
  const safeFullText = String(item.fullText ?? '');
  const safeExcerpt = String(item.excerpt ?? '');
  const normalized: PortfolioItem = {
    ...item,
    excerpt: safeExcerpt,
    fullText: safeFullText,
    status: item.status || 'Showcase',
    characterCount: safeFullText.length,
    createdAt: item.createdAt || new Date().toISOString(),
  };
  const local = readLocalStore();
  const idx = local.portfolio.findIndex((p) => p.id === normalized.id);
  if (idx >= 0) {
    local.portfolio[idx] = normalized;
  } else {
    local.portfolio.unshift(normalized);
  }
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('portfolio_items').upsert({
        id: normalized.id,
        title: normalized.title,
        category: normalized.category,
        excerpt: normalized.excerpt,
        full_text: normalized.fullText,
        image_url: normalized.imageUrl,
        status: normalized.status,
        character_count: normalized.characterCount,
        created_at: normalized.createdAt,
      });
    } catch {
      // Fallback already persisted
    }
  }
  return normalized;
}

export async function deletePortfolioItem(id: string): Promise<void> {
  const local = readLocalStore();
  local.portfolio = local.portfolio.filter((p) => p.id !== id);
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('portfolio_items').delete().eq('id', id);
    } catch {
      // Local delete persisted
    }
  }
}

export async function uploadPortfolioImage(
  base64Data: string,
  mimeType: string,
  originalName: string
): Promise<string> {
  const allowedMimes: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };
  const ext = allowedMimes[mimeType.toLowerCase()];
  if (!ext) {
    throw new Error('Only JPG, PNG, and WebP images are permitted.');
  }

  const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9+]+;base64,/, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error('Image exceeds the 5 MB size limit.');
  }

  const safeSlug =
    originalName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .slice(0, 24) || 'work';
  const fileName = `${safeSlug}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

  const { service } = getSupabaseClients();
  if (service) {
    try {
      const { error } = await service.storage
        .from('ilenior-portfolio')
        .upload(fileName, buffer, { contentType: mimeType, upsert: false });
      if (!error) {
        const { data } = service.storage.from('ilenior-portfolio').getPublicUrl(fileName);
        if (data?.publicUrl) return data.publicUrl;
      }
    } catch {
      // Fall back to local uploads directory
    }
  }

  if (IS_SERVERLESS) {
    return `data:${mimeType.toLowerCase()};base64,${cleanBase64}`;
  }

  ensureDirs();
  const targetPath = path.resolve(UPLOAD_DIR, fileName);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(targetPath, buffer);
  return `/uploads/${fileName}`;
}

export async function getNotes(): Promise<RichNote[]> {
  const local = readLocalStore();
  const { service } = getSupabaseClients();
  if (service) {
    try {
      const { data, error } = await service
        .from('admin_notes')
        .select('*')
        .order('updated_at', { ascending: false });
      if (!error && data) {
        if (data.length === 0 && local.notes.length > 0) {
          await service.from('admin_notes').upsert(
            local.notes.map((n) => ({
              id: n.id,
              title: n.title,
              content_html: n.contentHtml,
              updated_at: n.updatedAt,
            }))
          );
          return local.notes;
        }
        return data.map((row) => ({
          id: String(row.id),
          title: String(row.title),
          contentHtml: String(row.content_html),
          updatedAt: String(row.updated_at),
        }));
      }
    } catch {
      // Use local notes
    }
  }
  return local.notes;
}

export async function upsertNote(note: RichNote): Promise<RichNote> {
  const clean: RichNote = {
    id: note.id,
    title: note.title.trim() || 'Untitled Note',
    contentHtml: sanitizeNoteHtml(note.contentHtml),
    updatedAt: new Date().toISOString(),
  };
  const local = readLocalStore();
  const idx = local.notes.findIndex((n) => n.id === clean.id);
  if (idx >= 0) {
    local.notes[idx] = clean;
  } else {
    local.notes.unshift(clean);
  }
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('admin_notes').upsert({
        id: clean.id,
        title: clean.title,
        content_html: clean.contentHtml,
        updated_at: clean.updatedAt,
      });
    } catch {
      // Local saved
    }
  }
  return clean;
}

export async function deleteNote(id: string): Promise<void> {
  const local = readLocalStore();
  local.notes = local.notes.filter((n) => n.id !== id);
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('admin_notes').delete().eq('id', id);
    } catch {
      // Local deleted
    }
  }
}

export async function getSymbols(): Promise<SymbolEntry[]> {
  const local = readLocalStore();
  const { service } = getSupabaseClients();
  if (service) {
    try {
      const { data, error } = await service
        .from('symbol_entries')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        if (data.length === 0 && local.symbols.length > 0) {
          await service.from('symbol_entries').upsert(
            local.symbols.map((s) => ({
              id: s.id,
              category: s.category,
              label: s.label,
              symbol: s.symbol,
              created_at: s.createdAt,
            }))
          );
          return local.symbols;
        }
        return data.map((row) => ({
          id: String(row.id),
          category: String(row.category),
          label: String(row.label),
          symbol: String(row.symbol),
          createdAt: String(row.created_at),
        }));
      }
    } catch {
      // Local fallback
    }
  }
  return local.symbols;
}

export async function addSymbols(entries: SymbolEntry[]): Promise<SymbolEntry[]> {
  const local = readLocalStore();
  const existingSet = new Set(local.symbols.map((s) => s.symbol));
  const fresh = entries.filter(
    (e) => e.symbol.length > 0 && !/^[ \t\r\n]+$/.test(e.symbol) && !existingSet.has(e.symbol)
  );
  local.symbols = [...fresh, ...local.symbols];
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service && fresh.length > 0) {
    try {
      await service.from('symbol_entries').upsert(
        fresh.map((s) => ({
          id: s.id,
          category: s.category,
          label: s.label,
          symbol: s.symbol,
          created_at: s.createdAt,
        }))
      );
    } catch {
      // Local saved
    }
  }
  return local.symbols;
}

export async function deleteSymbol(id: string): Promise<void> {
  const local = readLocalStore();
  local.symbols = local.symbols.filter((s) => s.id !== id);
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('symbol_entries').delete().eq('id', id);
    } catch {
      // Local deleted
    }
  }
}

export async function getAuthStatus(): Promise<{
  needsBootstrap: boolean;
  envConfigured: boolean;
  supabaseAuthEnabled: boolean;
}> {
  const envEmail = process.env.ADMIN_EMAIL?.trim();
  const envPass = process.env.ADMIN_PASSWORD?.trim();
  const envPin = process.env.ADMIN_PIN?.trim();
  const envConfigured = Boolean(envEmail && envPass && envPin);

  const local = readLocalStore();
  let dbHasSecurity = false;
  const { service } = getSupabaseClients();
  if (service) {
    try {
      const { data } = await service
        .from('admin_security')
        .select('id')
        .eq('id', 'primary')
        .maybeSingle();
      if (data) dbHasSecurity = true;
    } catch {
      // Ignore if table not created yet
    }
  }

  const hasClaimed = Boolean(local.adminCredential) || dbHasSecurity;
  return {
    needsBootstrap: !envConfigured && !hasClaimed,
    envConfigured,
    supabaseAuthEnabled: isSupabaseConfigured(),
  };
}

export async function bootstrapAdmin(email: string, password: string, pin: string): Promise<void> {
  const status = await getAuthStatus();
  if (!status.needsBootstrap) {
    throw new Error('Admin credentials have already been initialized.');
  }
  if (!email.includes('@') || password.length < 6) {
    throw new Error('Provide a valid email and a password of at least 6 characters.');
  }
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('PIN must be exactly 6 digits.');
  }

  const credential: AdminCredentialRecord = {
    email: email.trim().toLowerCase(),
    passwordHash: hashSecret(password),
    pinHash: hashSecret(pin),
    updatedAt: new Date().toISOString(),
  };
  const local = readLocalStore();
  local.adminCredential = credential;
  writeLocalStore(local);

  const { service } = getSupabaseClients();
  if (service) {
    try {
      await service.from('admin_security').upsert({
        id: 'primary',
        admin_email: credential.email,
        pin_hash: credential.pinHash,
        updated_at: credential.updatedAt,
      });
    } catch {
      // Local store holds claim securely
    }
  }
}

export async function verifyAdminStep1(email: string, password: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD?.trim();

  if (envEmail && envPass) {
    if (!constantTimeEquals(normalizedEmail, envEmail) || !constantTimeEquals(password, envPass)) {
      throw new Error('Invalid email or password.');
    }
    return issueToken(normalizedEmail, 'preauth', 5 * 60 * 1000);
  }

  const { anon } = getSupabaseClients();
  if (anon) {
    try {
      const { data, error } = await anon.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (!error && data.user) {
        return issueToken(normalizedEmail, 'preauth', 5 * 60 * 1000);
      }
    } catch {
      // Check local credential fallback below
    }
  }

  const local = readLocalStore();
  if (
    local.adminCredential &&
    constantTimeEquals(normalizedEmail, local.adminCredential.email) &&
    verifySecret(password, local.adminCredential.passwordHash)
  ) {
    return issueToken(normalizedEmail, 'preauth', 5 * 60 * 1000);
  }

  throw new Error('Invalid email or password.');
}

export async function verifyAdminStep2Pin(preAuthToken: string, pin: string): Promise<string> {
  const preAuth = verifyToken(preAuthToken, 'preauth');
  if (!preAuth) {
    throw new Error('Session expired. Please sign in with email and password again.');
  }
  if (!/^\d{6}$/.test(pin)) {
    throw new Error('Enter a valid 6-digit PIN.');
  }

  const envPin = process.env.ADMIN_PIN?.trim();
  if (envPin) {
    if (!constantTimeEquals(pin, envPin)) {
      throw new Error('Incorrect 6-digit PIN.');
    }
    return issueToken(preAuth.email, 'admin', 24 * 60 * 60 * 1000);
  }

  const { service } = getSupabaseClients();
  if (service) {
    try {
      const { data } = await service
        .from('admin_security')
        .select('pin_hash')
        .eq('id', 'primary')
        .maybeSingle();
      if (data?.pin_hash && verifySecret(pin, String(data.pin_hash))) {
        return issueToken(preAuth.email, 'admin', 24 * 60 * 60 * 1000);
      }
    } catch {
      // Fallback to local
    }
  }

  const local = readLocalStore();
  if (local.adminCredential && verifySecret(pin, local.adminCredential.pinHash)) {
    return issueToken(preAuth.email, 'admin', 24 * 60 * 60 * 1000);
  }

  throw new Error('Incorrect 6-digit PIN.');
}

export async function getFullBackup(): Promise<{
  exportedAt: string;
  syncMode: 'supabase' | 'express-local';
  config: StorefrontConfig;
  portfolio: PortfolioItem[];
  notes: RichNote[];
  symbols: SymbolEntry[];
}> {
  const [storefront, notes, symbols] = await Promise.all([
    getStorefrontData(),
    getNotes(),
    getSymbols(),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    syncMode: storefront.syncMode,
    config: storefront.config,
    portfolio: storefront.portfolio,
    notes,
    symbols,
  };
}
