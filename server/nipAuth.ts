import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import {
  DISHUB_BANTEN_EMPLOYEES,
  isFullOfficialIdLength,
  normalizeOfficialIdDigits,
  normalizePersonNameBase,
  normalizePersonNameFull,
} from '../src/lib/employeeDirectory.ts';
import type {
  NipAccountProfile,
  NipAccountStatus,
  NipDirectorySuggestion,
  NipDirectorySyncEntry,
  NipMatchResult,
} from '../src/types/nipAuth.ts';

interface StoredNipAccount {
  id: string;
  nip: string;
  displayName: string;
  jabatan?: string;
  pangkat?: string;
  unit?: string;
  kesatuan: string;
  employmentType: 'dishub_banten' | 'eksternal';
  externalInstitution?: string;
  phone?: string;
  email?: string;
  photoDataUrl?: string;
  dutyCategory: string;
  secondaryDutyCategory?: string;
  assignedPoskoIds?: string[];
  assignedPoskoNames?: string[];
  assignedShift?: string;
  role: 'petugas' | 'komandan';
  status: NipAccountStatus;
  autoVerified?: boolean;
  rejectionReason?: string;
  matchedFromDirectory: boolean;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  approvedByEmail?: string;
  rejectedAt?: string;
  rejectedByEmail?: string;
}

interface MergedDirectoryEntry {
  name: string;
  nip: string;
  jabatan?: string;
  pangkat?: string;
  unit?: string;
  kesatuan: string;
  agency: string;
  employmentType: 'dishub_banten' | 'eksternal';
  externalInstitution?: string;
  phone?: string;
  email?: string;
  photoDataUrl?: string;
  dutyCategory?: string;
  secondaryDutyCategory?: string;
  assignedPoskoIds?: string[];
  assignedPoskoNames?: string[];
  assignedShift?: string;
}

interface TokenPayload {
  sub: string;
  nip: string;
  jti: string;
  iat: number;
  exp: number;
}

interface FirebaseConfigLite {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

interface VerifiedAdminCaller {
  uid: string;
  email: string;
  isRootAdmin: boolean;
}

const BOOTSTRAPPED_ADMIN_EMAIL = 'kadwirabuana@gmail.com';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

const SESSION_SECRET =
  (process.env.NIP_SESSION_SECRET || process.env.SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

const ADMIN_ROLE_CATEGORIES = new Set(['Admin Posko', 'Koordinator Admin']);

// Revoked token IDs and per-account minimum valid issued-at timestamp (for instant reject/logout revocation).
const revokedTokenIds = new Map<string, number>();
const accountMinValidIat = new Map<string, number>();

// Lightweight sliding-window rate limiter buckets.
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateLimitBuckets.size > 5000) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (now >= v.resetAt) rateLimitBuckets.delete(k);
    }
  }
  const existing = rateLimitBuckets.get(bucketKey);
  if (!existing || now >= existing.resetAt) {
    rateLimitBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(ip).slice(0, 64);
}

function sanitizeShortText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeOptionalPhoto(value: unknown): string | undefined {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length > 200000) return undefined;
  if (raw.startsWith('data:image/') || raw.startsWith('https://')) {
    return raw;
  }
  return undefined;
}

function sanitizeAutoAssignedDutyCategory(value: unknown): string {
  const cleaned = sanitizeShortText(value, 60);
  if (!cleaned || cleaned === 'Menunggu Penetapan' || ADMIN_ROLE_CATEGORIES.has(cleaned)) {
    return 'Petugas Gatur Lalin';
  }
  return cleaned;
}

function sanitizeOptionalSecondaryDutyCategory(
  value: unknown,
  primary: string
): string | undefined {
  const cleaned = sanitizeShortText(value, 60);
  if (
    !cleaned ||
    cleaned === 'Menunggu Penetapan' ||
    cleaned === primary ||
    ADMIN_ROLE_CATEGORIES.has(cleaned)
  ) {
    return undefined;
  }
  return cleaned;
}

function sanitizeStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const cleaned = sanitizeShortText(item, maxLen);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizePoskoIdArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const cleaned = String(item ?? '').trim().slice(0, 80);
    if (!cleaned || !/^[A-Za-z0-9_-]+$/.test(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= 20) break;
  }
  return out;
}

function stringArraysEqual(a?: string[], b?: string[]): boolean {
  const left = a || [];
  const right = b || [];
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadFirebaseConfig(rootDir: string): FirebaseConfigLite | null {
  try {
    const configPath = path.join(rootDir, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<FirebaseConfigLite>;
    if (!parsed.projectId || !parsed.apiKey || !parsed.firestoreDatabaseId) return null;
    return {
      projectId: String(parsed.projectId),
      apiKey: String(parsed.apiKey),
      firestoreDatabaseId: String(parsed.firestoreDatabaseId),
    };
  } catch {
    return null;
  }
}

function scryptHash(password: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, saltHex, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey.toString('hex'));
    });
  });
}

async function hashPassword(password: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await scryptHash(password, salt);
  return { salt, hash };
}

async function verifyPassword(password: string, salt: string, expectedHex: string): Promise<boolean> {
  try {
    const derivedHex = await scryptHash(password, salt);
    const derivedBuf = Buffer.from(derivedHex, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function signSessionToken(account: StoredNipAccount): { token: string; expiresAt: string } {
  const now = Date.now();
  const exp = now + SESSION_TTL_MS;
  const payload: TokenPayload = {
    sub: account.id,
    nip: account.nip,
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

function verifySessionToken(token: string): TokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, sig] = parts;
    if (!encodedPayload || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encodedPayload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!payload?.sub || !payload?.jti || typeof payload.exp !== 'number') return null;
    const now = Date.now();
    if (now >= payload.exp) return null;
    if (revokedTokenIds.has(payload.jti)) return null;
    const minValid = accountMinValidIat.get(payload.sub);
    if (minValid && payload.iat < minValid) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token || null;
}

function cleanupRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokenIds.entries()) {
    if (now >= exp) revokedTokenIds.delete(jti);
  }
}

function toPublicProfile(account: StoredNipAccount): NipAccountProfile {
  return {
    id: account.id,
    nip: account.nip,
    displayName: account.displayName,
    jabatan: account.jabatan,
    pangkat: account.pangkat,
    unit: account.unit,
    kesatuan: account.kesatuan,
    employmentType: account.employmentType,
    externalInstitution: account.externalInstitution,
    phone: account.phone,
    email: account.email,
    photoDataUrl: account.photoDataUrl,
    dutyCategory: account.dutyCategory,
    secondaryDutyCategory: account.secondaryDutyCategory,
    assignedPoskoIds: account.assignedPoskoIds,
    assignedPoskoNames: account.assignedPoskoNames,
    assignedShift: account.assignedShift,
    role: account.role,
    status: account.status,
    autoVerified: account.autoVerified,
    rejectionReason: account.rejectionReason,
    matchedFromDirectory: account.matchedFromDirectory,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    approvedAt: account.approvedAt,
    approvedByEmail: account.approvedByEmail,
    rejectedAt: account.rejectedAt,
    rejectedByEmail: account.rejectedByEmail,
  };
}

function parseFirestoreStringField(field: unknown): string {
  if (!field || typeof field !== 'object') return '';
  const val = (field as { stringValue?: unknown }).stringValue;
  return typeof val === 'string' ? val.trim() : '';
}

async function verifyAdminFirebaseCaller(
  req: Request,
  firebaseConfig: FirebaseConfigLite | null
): Promise<{ ok: true; caller: VerifiedAdminCaller } | { ok: false; status: number; error: string }> {
  if (!firebaseConfig) {
    return {
      ok: false,
      status: 503,
      error: 'Konfigurasi Firebase server tidak tersedia.',
    };
  }
  const idToken = extractBearerToken(req);
  if (!idToken) {
    return {
      ok: false,
      status: 401,
      error: 'Autentikasi Admin diperlukan.',
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Token sesi Admin tidak valid atau telah berakhir.',
      };
    }
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = lookupJson.users?.[0];
    const uid = String(fbUser?.localId || '').trim();
    const email = String(fbUser?.email || '').trim().toLowerCase();
    const emailVerified = Boolean(fbUser?.emailVerified);
    if (!uid || !email || !emailVerified) {
      return {
        ok: false,
        status: 403,
        error: 'Akun Google harus terverifikasi untuk mengakses verifikasi petugas.',
      };
    }

    if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      return {
        ok: true,
        caller: { uid, email, isRootAdmin: true },
      };
    }

    const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
    const headers = { Authorization: `Bearer ${idToken}` };

    const adminMarkerRes = await fetch(`${baseDocUrl}/admins/${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers,
    });
    if (adminMarkerRes.ok) {
      return {
        ok: true,
        caller: { uid, email, isRootAdmin: false },
      };
    }

    const userDocRes = await fetch(`${baseDocUrl}/users/${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers,
    });
    if (userDocRes.ok) {
      const userJson = (await userDocRes.json()) as {
        fields?: Record<string, unknown>;
      };
      const fields = userJson.fields || {};
      const role = parseFirestoreStringField(fields.role);
      const dutyCategory = parseFirestoreStringField(fields.dutyCategory);
      const secondaryDutyCategory = parseFirestoreStringField(fields.secondaryDutyCategory);
      if (
        role === 'komandan' ||
        ADMIN_ROLE_CATEGORIES.has(dutyCategory) ||
        ADMIN_ROLE_CATEGORIES.has(secondaryDutyCategory)
      ) {
        return {
          ok: true,
          caller: { uid, email, isRootAdmin: false },
        };
      }
    }

    return {
      ok: false,
      status: 403,
      error: 'Akses ditolak. Hanya Admin Utama atau Admin Posko yang dapat mengelola verifikasi akun NIP.',
    };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Gagal memverifikasi otorisasi Admin ke layanan autentikasi.',
    };
  }
}

export function registerNipAuthRoutes(app: Express, rootDir: string): void {
  const dataDir = path.join(rootDir, 'data');
  const accountsFile = path.join(dataDir, 'nip-accounts.json');
  const directoryCacheFile = path.join(dataDir, 'nip-directory-cache.json');
  const firebaseConfig = loadFirebaseConfig(rootDir);

  let accounts: StoredNipAccount[] = readJsonFile<StoredNipAccount[]>(accountsFile, []);
  let syncedDirectory: NipDirectorySyncEntry[] = readJsonFile<NipDirectorySyncEntry[]>(
    directoryCacheFile,
    []
  );

  function saveAccounts(): void {
    atomicWriteJson(accountsFile, accounts);
  }

  function saveSyncedDirectory(): void {
    atomicWriteJson(directoryCacheFile, syncedDirectory);
  }

  function buildMergedDirectory(): MergedDirectoryEntry[] {
    const byNip = new Map<string, MergedDirectoryEntry>();
    const byBaseName = new Map<string, MergedDirectoryEntry>();
    const allEntries: MergedDirectoryEntry[] = [];

    const addOrMerge = (entry: MergedDirectoryEntry, preferIncoming: boolean): void => {
      const cleanName = entry.name.trim();
      if (cleanName.length < 2) return;
      const normNip = normalizeOfficialIdDigits(entry.nip);
      const baseName = normalizePersonNameBase(cleanName);
      const existing =
        (isFullOfficialIdLength(normNip) ? byNip.get(normNip) : undefined) ||
        byBaseName.get(baseName);

      if (existing) {
        if (preferIncoming || !existing.nip) {
          if (normNip) existing.nip = normNip;
        }
        if (preferIncoming || !existing.name) {
          existing.name = cleanName;
        }
        existing.jabatan = (preferIncoming ? entry.jabatan : undefined) || existing.jabatan || entry.jabatan;
        existing.pangkat = (preferIncoming ? entry.pangkat : undefined) || existing.pangkat || entry.pangkat;
        existing.unit = (preferIncoming ? entry.unit : undefined) || existing.unit || entry.unit;
        existing.kesatuan = (preferIncoming && entry.kesatuan ? entry.kesatuan : '') || existing.kesatuan || entry.kesatuan;
        existing.agency = (preferIncoming && entry.agency ? entry.agency : '') || existing.agency || entry.agency;
        if (preferIncoming && entry.employmentType) {
          existing.employmentType = entry.employmentType;
        }
        existing.externalInstitution =
          (preferIncoming ? entry.externalInstitution : undefined) ||
          existing.externalInstitution ||
          entry.externalInstitution;
        existing.phone = (preferIncoming ? entry.phone : undefined) || existing.phone || entry.phone;
        existing.email = (preferIncoming ? entry.email : undefined) || existing.email || entry.email;
        existing.photoDataUrl =
          (preferIncoming ? entry.photoDataUrl : undefined) ||
          existing.photoDataUrl ||
          entry.photoDataUrl;
        existing.dutyCategory =
          (preferIncoming ? entry.dutyCategory : undefined) ||
          existing.dutyCategory ||
          entry.dutyCategory;
        existing.secondaryDutyCategory =
          (preferIncoming ? entry.secondaryDutyCategory : undefined) ||
          existing.secondaryDutyCategory ||
          entry.secondaryDutyCategory;
        if (preferIncoming && entry.assignedPoskoIds && entry.assignedPoskoIds.length > 0) {
          existing.assignedPoskoIds = entry.assignedPoskoIds;
        } else if (!existing.assignedPoskoIds?.length && entry.assignedPoskoIds?.length) {
          existing.assignedPoskoIds = entry.assignedPoskoIds;
        }
        if (preferIncoming && entry.assignedPoskoNames && entry.assignedPoskoNames.length > 0) {
          existing.assignedPoskoNames = entry.assignedPoskoNames;
        } else if (!existing.assignedPoskoNames?.length && entry.assignedPoskoNames?.length) {
          existing.assignedPoskoNames = entry.assignedPoskoNames;
        }
        existing.assignedShift =
          (preferIncoming ? entry.assignedShift : undefined) ||
          existing.assignedShift ||
          entry.assignedShift;
        if (isFullOfficialIdLength(existing.nip)) {
          byNip.set(existing.nip, existing);
        }
        byBaseName.set(normalizePersonNameBase(existing.name), existing);
        return;
      }

      const normalized: MergedDirectoryEntry = {
        ...entry,
        name: cleanName,
        nip: normNip,
      };
      allEntries.push(normalized);
      if (isFullOfficialIdLength(normNip)) {
        byNip.set(normNip, normalized);
      }
      if (baseName.length >= 2) {
        byBaseName.set(baseName, normalized);
      }
    };

    for (const emp of DISHUB_BANTEN_EMPLOYEES) {
      addOrMerge(
        {
          name: emp.name,
          nip: emp.nip,
          jabatan: emp.jabatan,
          pangkat: emp.rankOrGroup,
          unit: emp.unit,
          kesatuan: 'Dishub Banten',
          agency: emp.agency || 'Dinas Perhubungan Provinsi Banten',
          employmentType: 'dishub_banten',
        },
        false
      );
    }

    for (const item of syncedDirectory) {
      addOrMerge(
        {
          name: item.name,
          nip: item.nip,
          jabatan: item.jabatan,
          pangkat: item.pangkat,
          unit: item.unit,
          kesatuan: item.kesatuan || 'Dishub Banten',
          agency: item.agency || item.externalInstitution || 'Dinas Perhubungan Provinsi Banten',
          employmentType: item.employmentType === 'eksternal' ? 'eksternal' : 'dishub_banten',
          externalInstitution: item.externalInstitution,
          phone: item.phone,
          email: item.email,
          photoDataUrl: item.photoDataUrl,
          dutyCategory: item.dutyCategory,
          secondaryDutyCategory: item.secondaryDutyCategory,
          assignedPoskoIds: item.assignedPoskoIds,
          assignedPoskoNames: item.assignedPoskoNames,
          assignedShift: item.assignedShift,
        },
        true
      );
    }

    return allEntries;
  }

  function evaluateNameAndNipMatch(
    rawName: string,
    rawNip: string
  ): { ok: true; entry: MergedDirectoryEntry } | { ok: false; result: NipMatchResult } {
    const cleanName = sanitizeShortText(rawName, 120);
    const normNip = normalizeOfficialIdDigits(rawNip);
    const normNameFull = normalizePersonNameFull(cleanName);
    const normNameBase = normalizePersonNameBase(cleanName);

    if (normNameBase.length < 2) {
      return {
        ok: false,
        result: {
          matched: false,
          reason: 'incomplete_name',
          error: 'Silakan ketik atau pilih nama lengkap Anda dari saran direktori.',
        },
      };
    }

    if (!isFullOfficialIdLength(normNip)) {
      return {
        ok: false,
        result: {
          matched: false,
          reason: 'incomplete_nip',
          error: `NIP / NI PPPK harus lengkap 18 digit (saat ini ${normNip.length} digit).`,
        },
      };
    }

    const merged = buildMergedDirectory();
    const nipMatches = merged.filter(
      (entry) => isFullOfficialIdLength(entry.nip) && entry.nip === normNip
    );

    if (nipMatches.length === 0) {
      const nameOnlyMatch = merged.find((entry) => {
        const eb = normalizePersonNameBase(entry.name);
        return eb === normNameBase || normalizePersonNameFull(entry.name) === normNameFull;
      });
      if (nameOnlyMatch && !isFullOfficialIdLength(nameOnlyMatch.nip)) {
        return {
          ok: false,
          result: {
            matched: false,
            reason: 'no_nip_in_directory',
            error:
              'Nama ditemukan di direktori, tetapi NIP 18 digit belum tercatat. Hubungi Admin Posko untuk melengkapi data kepegawaian Anda.',
          },
        };
      }
      return {
        ok: false,
        result: {
          matched: false,
          reason: 'nip_not_found',
          error: 'NIP tidak ditemukan dalam direktori petugas Dishub Banten.',
        },
      };
    }

    const exactMatch = nipMatches.find((entry) => {
      const ef = normalizePersonNameFull(entry.name);
      const eb = normalizePersonNameBase(entry.name);
      return ef === normNameFull || eb === normNameBase;
    });

    if (!exactMatch) {
      return {
        ok: false,
        result: {
          matched: false,
          reason: 'name_mismatch',
          error:
            'NIP tidak cocok dengan nama yang dipilih. Pastikan Nama dan NIP sesuai dengan data kepegawaian Anda.',
        },
      };
    }

    return { ok: true, entry: exactMatch };
  }

  // 1. Public autocomplete suggestion list (returns NO full NIP, phone, email, or photo!)
  app.get('/api/auth/nip/directory', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`dir:${ip}`, 120, 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak permintaan pencarian. Coba beberapa saat lagi.' });
      return;
    }

    const q = sanitizeShortText(req.query.q, 80).toLowerCase();
    const limitRaw = Number(req.query.limit);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 20) : 12;

    if (q.length < 2) {
      res.json({ suggestions: [] as NipDirectorySuggestion[] });
      return;
    }

    const merged = buildMergedDirectory();
    const qBase = normalizePersonNameBase(q);
    const startsWith: NipDirectorySuggestion[] = [];
    const contains: NipDirectorySuggestion[] = [];

    for (const entry of merged) {
      const nameLower = entry.name.toLowerCase();
      const baseLower = normalizePersonNameBase(entry.name);
      const jabatanLower = (entry.jabatan || '').toLowerCase();
      const unitLower = (entry.unit || '').toLowerCase();

      const suggestion: NipDirectorySuggestion = {
        name: entry.name,
        jabatan: entry.jabatan,
        unit: entry.unit,
        agency: entry.agency,
        hasNip: isFullOfficialIdLength(entry.nip),
      };

      if (nameLower.startsWith(q) || (qBase && baseLower.startsWith(qBase))) {
        startsWith.push(suggestion);
      } else if (
        nameLower.includes(q) ||
        (qBase && baseLower.includes(qBase)) ||
        jabatanLower.includes(q) ||
        unitLower.includes(q)
      ) {
        contains.push(suggestion);
      }
      if (startsWith.length >= limit && contains.length >= limit) break;
    }

    res.json({ suggestions: [...startsWith, ...contains].slice(0, limit) });
  });

  // 2. Check exact Name + NIP match without exposing non-matching employee names
  app.post('/api/auth/nip/check-match', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`match:${ip}`, 40, 60 * 1000)) {
      res.status(429).json({
        matched: false,
        error: 'Terlalu banyak percobaan pengecekan NIP. Coba beberapa saat lagi.',
      } satisfies NipMatchResult);
      return;
    }

    const body = (req.body || {}) as { name?: unknown; nip?: unknown };
    const outcome = evaluateNameAndNipMatch(String(body.name || ''), String(body.nip || ''));
    if (!outcome.ok) {
      res.json(outcome.result);
      return;
    }

    res.json({
      matched: true,
      profile: {
        displayName: outcome.entry.name,
        jabatan: outcome.entry.jabatan,
        pangkat: outcome.entry.pangkat,
        unit: outcome.entry.unit,
        agency: outcome.entry.agency,
        employmentType: outcome.entry.employmentType,
      },
    } satisfies NipMatchResult);
  });

  // 3. Register new officer account with NIP + Name (verified vs directory) + hashed Password
  app.post('/api/auth/nip/register', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`reg:${ip}`, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Terlalu banyak percobaan pendaftaran. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const body = (req.body || {}) as {
      name?: unknown;
      nip?: unknown;
      password?: unknown;
      confirmPassword?: unknown;
    };
    const rawName = sanitizeShortText(body.name, 120);
    const rawNip = sanitizeShortText(body.nip, 40);
    const password = typeof body.password === 'string' ? body.password : '';
    const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`,
      });
      return;
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: `Password maksimal ${MAX_PASSWORD_LENGTH} karakter.`,
      });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'Konfirmasi password tidak sama dengan password yang dibuat.',
      });
      return;
    }

    const matchOutcome = evaluateNameAndNipMatch(rawName, rawNip);
    if (!matchOutcome.ok) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: matchOutcome.result.error || 'NIP atau nama tidak cocok dengan direktori pegawai.',
      });
      return;
    }

    const matched = matchOutcome.entry;
    const normNip = matched.nip;

    const existing = accounts.find((acc) => acc.nip === normNip);
    if (existing) {
      if (existing.status === 'pending') {
        res.status(409).json({
          code: 'ACCOUNT_PENDING',
          status: 'pending',
          error:
            'NIP ini sudah terdaftar dan masih menunggu verifikasi Admin Posko. Anda tidak perlu mendaftar ulang.',
        });
        return;
      }
      if (existing.status === 'approved') {
        res.status(409).json({
          code: 'VALIDATION_ERROR',
          error: 'NIP ini sudah terdaftar dan aktif. Silakan masuk menggunakan NIP dan password Anda.',
        });
        return;
      }
      // Rejected account may re-register with updated password and re-enter pending queue
      const { salt, hash } = await hashPassword(password);
      const nowIso = new Date().toISOString();
      existing.displayName = matched.name;
      existing.jabatan = matched.jabatan;
      existing.pangkat = matched.pangkat || matched.jabatan;
      existing.unit = matched.unit;
      existing.kesatuan = matched.kesatuan || 'Dishub Banten';
      existing.employmentType = matched.employmentType;
      existing.externalInstitution = matched.externalInstitution;
      existing.phone = matched.phone;
      existing.email = matched.email;
      existing.photoDataUrl = matched.photoDataUrl;
      existing.passwordSalt = salt;
      existing.passwordHash = hash;
      existing.status = 'pending';
      existing.rejectionReason = undefined;
      existing.rejectedAt = undefined;
      existing.rejectedByEmail = undefined;
      existing.updatedAt = nowIso;
      saveAccounts();

      res.status(201).json({
        account: toPublicProfile(existing),
        message:
          'Pendaftaran ulang berhasil. Akun Anda kembali berstatus Menunggu Verifikasi Admin Posko.',
      });
      return;
    }

    const { salt, hash } = await hashPassword(password);
    const nowIso = new Date().toISOString();
    const resolvedDutyCategory = sanitizeAutoAssignedDutyCategory(matched.dutyCategory);
    const resolvedSecondaryDutyCategory = sanitizeOptionalSecondaryDutyCategory(
      matched.secondaryDutyCategory,
      resolvedDutyCategory
    );
    const resolvedPoskoIds = sanitizePoskoIdArray(matched.assignedPoskoIds);
    const resolvedPoskoNames = sanitizeStringArray(matched.assignedPoskoNames, 20, 120);
    const resolvedShift = sanitizeShortText(matched.assignedShift, 60) || undefined;

    const newAccount: StoredNipAccount = {
      id: `nip_${crypto.randomBytes(8).toString('hex')}`,
      nip: normNip,
      displayName: matched.name,
      jabatan: matched.jabatan,
      pangkat: matched.pangkat || matched.jabatan || '',
      unit: matched.unit,
      kesatuan: matched.kesatuan || 'Dishub Banten',
      employmentType: matched.employmentType,
      externalInstitution: matched.externalInstitution,
      phone: matched.phone,
      email: matched.email,
      photoDataUrl: matched.photoDataUrl,
      dutyCategory: resolvedDutyCategory,
      secondaryDutyCategory: resolvedSecondaryDutyCategory,
      assignedPoskoIds: resolvedPoskoIds.length > 0 ? resolvedPoskoIds : undefined,
      assignedPoskoNames: resolvedPoskoNames.length > 0 ? resolvedPoskoNames : undefined,
      assignedShift: resolvedShift,
      role: 'petugas',
      status: 'approved',
      autoVerified: true,
      matchedFromDirectory: true,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: nowIso,
      updatedAt: nowIso,
      approvedAt: nowIso,
      approvedByEmail: 'Sistem (Kecocokan NIP)',
    };

    accounts.unshift(newAccount);
    saveAccounts();

    const { token, expiresAt } = signSessionToken(newAccount);
    const poskoLabel =
      resolvedPoskoNames.length > 0
        ? ` di ${resolvedPoskoNames.join(', ')}`
        : '';
    const roleLabel = resolvedSecondaryDutyCategory
      ? `${resolvedDutyCategory} & ${resolvedSecondaryDutyCategory}`
      : resolvedDutyCategory;

    res.status(201).json({
      token,
      expiresAt,
      account: toPublicProfile(newAccount),
      message: `NIP cocok! Akun langsung terverifikasi otomatis dengan peran ${roleLabel}${poskoLabel}.`,
    });
  });

  // 4. Login with NIP + Password (blocks pending & rejected accounts with clear status)
  app.post('/api/auth/nip/login', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const body = (req.body || {}) as { nip?: unknown; password?: unknown };
    const normNip = normalizeOfficialIdDigits(String(body.nip || ''));
    const password = typeof body.password === 'string' ? body.password : '';

    if (!checkRateLimit(`login:${ip}:${normNip || 'none'}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        error: 'Terlalu banyak percobaan login. Silakan tunggu 15 menit lalu coba lagi.',
      });
      return;
    }

    if (!normNip || !password) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        error: 'Masukkan NIP dan password Anda.',
      });
      return;
    }

    const account = accounts.find((acc) => acc.nip === normNip);
    if (!account) {
      res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        error: 'NIP atau password tidak sesuai. Pastikan Anda sudah mendaftar terlebih dahulu.',
      });
      return;
    }

    const passwordOk = await verifyPassword(password, account.passwordSalt, account.passwordHash);
    if (!passwordOk) {
      res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        error: 'NIP atau password tidak sesuai.',
      });
      return;
    }

    if (account.status === 'pending') {
      res.status(403).json({
        code: 'ACCOUNT_PENDING',
        status: 'pending',
        displayName: account.displayName,
        nip: account.nip,
        error:
          'Akun Anda masih berstatus Menunggu Verifikasi Admin Posko. Anda belum dapat masuk ke fitur utama sebelum disetujui.',
      });
      return;
    }

    if (account.status === 'rejected') {
      const reasonSuffix = account.rejectionReason
        ? ` Alasan: ${account.rejectionReason}`
        : '';
      res.status(403).json({
        code: 'ACCOUNT_REJECTED',
        status: 'rejected',
        displayName: account.displayName,
        nip: account.nip,
        rejectionReason: account.rejectionReason,
        error: `Pendaftaran akun Anda ditolak oleh Admin Posko.${reasonSuffix}`,
      });
      return;
    }

    // Re-enrich profile fields dynamically from synced directory without losing account state
    const mergedMatch = buildMergedDirectory().find((d) => d.nip === account.nip);
    if (mergedMatch) {
      let dirty = false;
      if (!account.photoDataUrl && mergedMatch.photoDataUrl) {
        account.photoDataUrl = mergedMatch.photoDataUrl;
        dirty = true;
      }
      if (!account.phone && mergedMatch.phone) {
        account.phone = mergedMatch.phone;
        dirty = true;
      }
      if (!account.email && mergedMatch.email) {
        account.email = mergedMatch.email;
        dirty = true;
      }
      if (!account.jabatan && mergedMatch.jabatan) {
        account.jabatan = mergedMatch.jabatan;
        dirty = true;
      }
      if (!account.pangkat && mergedMatch.pangkat) {
        account.pangkat = mergedMatch.pangkat;
        dirty = true;
      }
      if (!account.unit && mergedMatch.unit) {
        account.unit = mergedMatch.unit;
        dirty = true;
      }
      if (mergedMatch.kesatuan && account.kesatuan === 'Dishub Banten' && mergedMatch.kesatuan !== 'Dishub Banten') {
        account.kesatuan = mergedMatch.kesatuan;
        dirty = true;
      }
      if (mergedMatch.dutyCategory && !ADMIN_ROLE_CATEGORIES.has(account.dutyCategory)) {
        const nextDuty = sanitizeAutoAssignedDutyCategory(mergedMatch.dutyCategory);
        if (account.dutyCategory !== nextDuty) {
          account.dutyCategory = nextDuty;
          dirty = true;
        }
      }
      if (!ADMIN_ROLE_CATEGORIES.has(account.dutyCategory)) {
        const nextSecondary = sanitizeOptionalSecondaryDutyCategory(
          mergedMatch.secondaryDutyCategory,
          account.dutyCategory
        );
        if (account.secondaryDutyCategory !== nextSecondary) {
          account.secondaryDutyCategory = nextSecondary;
          dirty = true;
        }
      }
      const nextPoskoIds = sanitizePoskoIdArray(mergedMatch.assignedPoskoIds);
      if (nextPoskoIds.length > 0 && !stringArraysEqual(account.assignedPoskoIds, nextPoskoIds)) {
        account.assignedPoskoIds = nextPoskoIds;
        dirty = true;
      }
      const nextPoskoNames = sanitizeStringArray(mergedMatch.assignedPoskoNames, 20, 120);
      if (nextPoskoNames.length > 0 && !stringArraysEqual(account.assignedPoskoNames, nextPoskoNames)) {
        account.assignedPoskoNames = nextPoskoNames;
        dirty = true;
      }
      const nextShift = sanitizeShortText(mergedMatch.assignedShift, 60) || undefined;
      if (nextShift && account.assignedShift !== nextShift) {
        account.assignedShift = nextShift;
        dirty = true;
      }
      if (!account.externalInstitution && mergedMatch.externalInstitution) {
        account.externalInstitution = mergedMatch.externalInstitution;
        dirty = true;
      }
      if (dirty) {
        account.updatedAt = new Date().toISOString();
        saveAccounts();
      }
    }

    const { token, expiresAt } = signSessionToken(account);
    res.json({
      token,
      expiresAt,
      account: toPublicProfile(account),
    });
  });

  // 5. Verify active NIP Bearer session
  app.get('/api/auth/nip/me', (req: Request, res: Response) => {
    cleanupRevokedTokens();
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Sesi tidak ditemukan.' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir.' });
      return;
    }
    const account = accounts.find((acc) => acc.id === payload.sub);
    if (!account) {
      res.status(401).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (account.status !== 'approved') {
      res.status(403).json({
        code: account.status === 'rejected' ? 'ACCOUNT_REJECTED' : 'ACCOUNT_PENDING',
        status: account.status,
        error:
          account.status === 'rejected'
            ? 'Akun Anda telah ditolak atau dinonaktifkan oleh Admin Posko.'
            : 'Akun Anda menunggu verifikasi Admin Posko.',
      });
      return;
    }
    res.json({ account: toPublicProfile(account) });
  });

  // 6. Logout NIP session (revokes token jti)
  app.post('/api/auth/nip/logout', (req: Request, res: Response) => {
    cleanupRevokedTokens();
    const token = extractBearerToken(req);
    if (token) {
      const payload = verifySessionToken(token);
      if (payload) {
        revokedTokenIds.set(payload.jti, payload.exp);
      }
    }
    res.json({ ok: true });
  });

  // 7. Admin: list all registered NIP accounts (pending first)
  app.get('/api/auth/nip/admin/accounts', async (req: Request, res: Response) => {
    const authResult = await verifyAdminFirebaseCaller(req, firebaseConfig);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }
    const rank: Record<NipAccountStatus, number> = {
      pending: 0,
      rejected: 1,
      approved: 2,
    };
    const sorted = [...accounts]
      .sort((a, b) => {
        const diff = rank[a.status] - rank[b.status];
        if (diff !== 0) return diff;
        return b.createdAt.localeCompare(a.createdAt);
      })
      .map(toPublicProfile);
    res.json({ accounts: sorted });
  });

  // 8. Admin: approve NIP account
  app.post('/api/auth/nip/admin/approve', async (req: Request, res: Response) => {
    const authResult = await verifyAdminFirebaseCaller(req, firebaseConfig);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }
    const id = sanitizeShortText((req.body as { id?: unknown } | undefined)?.id, 64);
    const account = accounts.find((acc) => acc.id === id);
    if (!account) {
      res.status(404).json({ error: 'Data pendaftar NIP tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString();
    account.status = 'approved';
    account.approvedAt = nowIso;
    account.approvedByEmail = authResult.caller.email;
    account.rejectionReason = undefined;
    account.rejectedAt = undefined;
    account.rejectedByEmail = undefined;
    account.updatedAt = nowIso;
    saveAccounts();

    res.json({ account: toPublicProfile(account) });
  });

  // 9. Admin: reject NIP account (and immediately revoke active sessions)
  app.post('/api/auth/nip/admin/reject', async (req: Request, res: Response) => {
    const authResult = await verifyAdminFirebaseCaller(req, firebaseConfig);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }
    const body = (req.body || {}) as { id?: unknown; reason?: unknown };
    const id = sanitizeShortText(body.id, 64);
    const reason = sanitizeShortText(body.reason, 240);
    const account = accounts.find((acc) => acc.id === id);
    if (!account) {
      res.status(404).json({ error: 'Data pendaftar NIP tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString();
    account.status = 'rejected';
    account.rejectedAt = nowIso;
    account.rejectedByEmail = authResult.caller.email;
    account.rejectionReason = reason || undefined;
    account.updatedAt = nowIso;
    accountMinValidIat.set(account.id, Date.now() + 1);
    saveAccounts();

    res.json({ account: toPublicProfile(account) });
  });

  // 9b. Admin: permanently delete NIP account (pending, approved, or rejected) and revoke sessions
  app.post('/api/auth/nip/admin/delete', async (req: Request, res: Response) => {
    const authResult = await verifyAdminFirebaseCaller(req, firebaseConfig);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }
    const id = sanitizeShortText((req.body as { id?: unknown } | undefined)?.id, 64);
    const idx = accounts.findIndex((acc) => acc.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Akun NIP tidak ditemukan.' });
      return;
    }

    const [removed] = accounts.splice(idx, 1);
    accountMinValidIat.set(removed.id, Date.now() + 1);
    saveAccounts();

    res.json({ ok: true, id: removed.id, displayName: removed.displayName, nip: removed.nip });
  });

  // 10. Admin: sync directory enrichment (jabatan, bidang, foto, phone, email, BKO)
  app.post('/api/auth/nip/admin/sync-directory', async (req: Request, res: Response) => {
    const authResult = await verifyAdminFirebaseCaller(req, firebaseConfig);
    if (!authResult.ok) {
      res.status(authResult.status).json({ error: authResult.error });
      return;
    }

    const body = (req.body || {}) as { entries?: unknown };
    if (!Array.isArray(body.entries)) {
      res.status(400).json({ error: 'Format data direktori tidak valid.' });
      return;
    }

    const sanitized: NipDirectorySyncEntry[] = [];
    for (const raw of body.entries.slice(0, 2000)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const name = sanitizeShortText(item.name, 120);
      if (name.length < 2) continue;
      sanitized.push({
        name,
        nip: normalizeOfficialIdDigits(String(item.nip || '')),
        jabatan: sanitizeShortText(item.jabatan, 120) || undefined,
        pangkat: sanitizeShortText(item.pangkat, 80) || undefined,
        unit: sanitizeShortText(item.unit, 120) || undefined,
        unitCode: sanitizeShortText(item.unitCode, 40) || undefined,
        agency: sanitizeShortText(item.agency, 120) || undefined,
        kesatuan: sanitizeShortText(item.kesatuan, 60) || undefined,
        employmentType: item.employmentType === 'eksternal' ? 'eksternal' : 'dishub_banten',
        externalInstitution: sanitizeShortText(item.externalInstitution, 120) || undefined,
        phone: sanitizeShortText(item.phone, 30) || undefined,
        email: sanitizeShortText(item.email, 160) || undefined,
        photoDataUrl: sanitizeOptionalPhoto(item.photoDataUrl),
        dutyCategory: item.dutyCategory
          ? sanitizeAutoAssignedDutyCategory(item.dutyCategory)
          : undefined,
        secondaryDutyCategory: sanitizeOptionalSecondaryDutyCategory(
          item.secondaryDutyCategory,
          item.dutyCategory ? sanitizeAutoAssignedDutyCategory(item.dutyCategory) : ''
        ),
        assignedPoskoIds: (() => {
          const ids = sanitizePoskoIdArray(item.assignedPoskoIds);
          return ids.length > 0 ? ids : undefined;
        })(),
        assignedPoskoNames: (() => {
          const names = sanitizeStringArray(item.assignedPoskoNames, 20, 120);
          return names.length > 0 ? names : undefined;
        })(),
        assignedShift: sanitizeShortText(item.assignedShift, 60) || undefined,
      });
    }

    syncedDirectory = sanitized;
    saveSyncedDirectory();

    res.json({ ok: true, count: syncedDirectory.length });
  });
}
