import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'hermes_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

interface GlobalAuthStore {
  __hermesSessionSecret?: string;
  __hermesClaimedPasswordHash?: string;
  __hermesEnvPasswordCache?: { raw: string; hash: string };
}

const g = globalThis as unknown as GlobalAuthStore;

function getSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (!g.__hermesSessionSecret) {
    g.__hermesSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return g.__hermesSessionSecret;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyScryptHash(password: string, stored: string): boolean {
  const normalized = stored.startsWith('scrypt:') ? stored.slice(7) : stored;
  const parts = normalized.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const expected = Buffer.from(hexDigest, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  const envHash = process.env.APP_PASSWORD_HASH?.trim();
  const envPass = process.env.APP_PASSWORD?.trim();
  if (envHash || envPass) return 'env';
  if (g.__hermesClaimedPasswordHash) return 'claimed';
  return 'unclaimed';
}

function getActivePasswordHash(): string | null {
  const envHash = process.env.APP_PASSWORD_HASH?.trim();
  if (envHash) return envHash;

  const envPass = process.env.APP_PASSWORD?.trim();
  if (envPass) {
    if (!g.__hermesEnvPasswordCache || g.__hermesEnvPasswordCache.raw !== envPass) {
      g.__hermesEnvPasswordCache = {
        raw: envPass,
        hash: hashPasswordScrypt(envPass),
      };
    }
    return g.__hermesEnvPasswordCache.hash;
  }

  return g.__hermesClaimedPasswordHash || null;
}

export function claimInitialPassword(password: string): { ok: boolean; error?: string } {
  if (getAuthMode() !== 'unclaimed') {
    return { ok: false, error: 'Password is already configured.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Use at least 6 characters.' };
  }
  g.__hermesClaimedPasswordHash = hashPasswordScrypt(password);
  return { ok: true };
}

export function verifyLoginPassword(password: string): boolean {
  const activeHash = getActivePasswordHash();
  if (!activeHash) return false;
  return verifyScryptHash(password, activeHash);
}

interface SessionPayload {
  v: 1;
  iat: number;
  exp: number;
  mode: 'env' | 'claimed';
}

export function signSessionToken(mode: 'env' | 'claimed'): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    v: 1,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    mode,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest();
    const actualSig = Buffer.from(sig, 'base64url');
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || payload.v !== 1 || typeof payload.exp !== 'number') return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;

    // Ensure session isn't stale after switching from claimed to env or before claiming
    const currentMode = getAuthMode();
    if (currentMode === 'unclaimed') return null;
    if (currentMode === 'env' && payload.mode === 'claimed') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function isRequestAuthenticated(req?: NextRequest): Promise<boolean> {
  if (req) {
    const token = req.cookies.get(COOKIE_NAME)?.value;
    return verifySessionToken(token) !== null;
  }
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return verifySessionToken(token) !== null;
}

export function verifySameOriginCsrf(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const customHeader = req.headers.get('x-requested-with');
  if (!origin) {
    // Allow non-browser or same-origin callers supplying custom X-Requested-With header
    return customHeader === 'HermesCompanion';
  }
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase();
    const hostHeader = req.headers.get('host')?.toLowerCase();
    const appUrlHost = process.env.APP_URL ? new URL(process.env.APP_URL).host.toLowerCase() : null;
    return (
      originHost === forwardedHost ||
      originHost === hostHeader ||
      (appUrlHost !== null && originHost === appUrlHost)
    );
  } catch {
    return false;
  }
}

function isHttpsRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto === 'https') return true;
  if (req.nextUrl.protocol === 'https:') return true;
  if (process.env.APP_URL?.startsWith('https://')) return true;
  return false;
}

export function attachSessionCookie(req: NextRequest, res: NextResponse, token: string): void {
  const https = isHttpsRequest(req);
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    ...(https ? { partitioned: true } : {}),
  });
}

export function clearSessionCookie(req: NextRequest, res: NextResponse): void {
  const https = isHttpsRequest(req);
  res.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
    secure: https,
    sameSite: https ? 'none' : 'lax',
    ...(https ? { partitioned: true } : {}),
  });
}
