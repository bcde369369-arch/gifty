/**
 * Cloudflare Pages Functions 공용 OAuth 세션 유틸 (HMAC-SHA256 서명 쿠키)
 * - 외부 라이브러리 없이 Web Crypto API만 사용
 */

export interface AuthSessionUser {
  uid: string;
  provider: 'kakao' | 'google';
  name: string;
  email?: string;
  avatar?: string;
  exp: number; // epoch ms
}

export interface AuthEnv {
  KAKAO_CLIENT_ID?: string;
  KAKAO_CLIENT_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  AUTH_SESSION_SECRET?: string;
}

const SESSION_COOKIE_NAME = 'gifty_session';
const STATE_COOKIE_NAME = 'gifty_oauth_state';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30일

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSecret(env: AuthEnv): string {
  return (
    env.AUTH_SESSION_SECRET ||
    env.GOOGLE_CLIENT_SECRET ||
    env.KAKAO_CLIENT_SECRET ||
    env.KAKAO_CLIENT_ID ||
    'gifty-default-session-secret-change-in-cf-env'
  );
}

async function signHmac(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

export async function createSessionToken(
  user: Omit<AuthSessionUser, 'exp'>,
  env: AuthEnv
): Promise<string> {
  const payload: AuthSessionUser = {
    ...user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await signHmac(encoded, getSecret(env));
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(
  token: string,
  env: AuthEnv
): Promise<AuthSessionUser | null> {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = await signHmac(encoded, getSecret(env));
    if (sig !== expected) return null;
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as AuthSessionUser;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      map[k] = decodeURIComponent(v);
    }
  });
  return map;
}

export async function getSessionFromRequest(
  request: Request,
  env: AuthEnv
): Promise<AuthSessionUser | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token, env);
}

export function buildSessionCookie(token: string, requestUrl: string): string {
  const isHttps = requestUrl.startsWith('https://');
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps ? '; Secure' : ''}`;
}

export function buildClearSessionCookie(requestUrl: string): string {
  const isHttps = requestUrl.startsWith('https://');
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`;
}

export function generateOAuthState(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export function buildStateCookie(state: string, returnTo: string, requestUrl: string): string {
  const isHttps = requestUrl.startsWith('https://');
  const safeReturn = returnTo.startsWith('/') ? returnTo : '/experience-diary';
  const val = `${state}|${safeReturn}`;
  return `${STATE_COOKIE_NAME}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${isHttps ? '; Secure' : ''}`;
}

export function readAndVerifyState(
  request: Request,
  returnedState: string | null
): { ok: boolean; returnTo: string } {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const raw = cookies[STATE_COOKIE_NAME];
  if (!raw || !returnedState) return { ok: false, returnTo: '/experience-diary' };
  const [savedState, returnTo] = raw.split('|');
  const safeReturn = returnTo && returnTo.startsWith('/') ? returnTo : '/experience-diary';
  return { ok: savedState === returnedState, returnTo: safeReturn };
}

export function buildClearStateCookie(requestUrl: string): string {
  const isHttps = requestUrl.startsWith('https://');
  return `${STATE_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`;
}
