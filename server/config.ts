import type { HelmetOptions } from 'helmet';

export interface CookieOptionsShape {
  httpOnly: boolean;
  sameSite: 'none' | 'lax' | 'strict';
  secure: boolean;
  path: string;
  maxAge?: number;
  domain?: string;
}

const DEV_FALLBACK_SESSION_SECRET = 'amir-mobile-dev-session-secret-not-for-prod-0000';

export const RATE_LIMIT_RULES = {
  STRICT_WINDOW_MS: 15 * 60 * 1000,
  STRICT_MAX: 10,
  MODERATE_WINDOW_MS: 15 * 60 * 1000,
  MODERATE_MAX: 15,
} as const;

export function getHelmetOptions(enableStrictFrameguard: boolean): HelmetOptions {
  return {
    contentSecurityPolicy: enableStrictFrameguard
      ? {
          directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            scriptSrc: ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
            imgSrc: [
              "'self'",
              'data:',
              'blob:',
              'https:',
              'https://dkstatics-public.digikala.com',
              'https://www.google-analytics.com',
            ],
            connectSrc: [
              "'self'",
              'https://api.codenameamir.ir',
              'https://*.supabase.co',
              'https://www.google-analytics.com',
              'https://*.google-analytics.com',
              'https://analytics.google.com',
              'https://www.googletagmanager.com',
            ],
            upgradeInsecureRequests: [],
          },
        }
      : false,
    strictTransportSecurity: enableStrictFrameguard
      ? {
          maxAge: 31_536_000,
          includeSubDomains: true,
        }
      : false,
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: enableStrictFrameguard ? { action: 'deny' } : false,
  };
}

function normalizeDigitsForPolicy(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}

export function isValidPasswordPolicy(password: string): boolean {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return false;
  }
  const normalizedDigits = normalizeDigitsForPolicy(password);
  const hasLetter = /[a-zA-Z\u0600-\u06FF]/.test(normalizedDigits);
  const hasNumber = /\d/.test(normalizedDigits);
  return hasLetter && hasNumber;
}

const ALLOWED_RASTER_DATA_PREFIXES = [
  { prefix: 'data:image/jpeg;base64,', mime: 'jpeg' },
  { prefix: 'data:image/png;base64,', mime: 'png' },
  { prefix: 'data:image/webp;base64,', mime: 'webp' },
] as const;

export const MAX_AVATAR_BINARY_BYTES = 350 * 1024;
export const MAX_MEDIA_BINARY_BYTES = 900 * 1024;

function matchesRasterMagicBytes(
  bytes: Buffer,
  mime: 'jpeg' | 'png' | 'webp'
): boolean {
  if (mime === 'jpeg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mime === 'webp') {
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function validateRasterImageDataUri(
  raw: unknown,
  maxBinaryBytes = MAX_AVATAR_BINARY_BYTES
): { ok: true; value: string } | { ok: false; error: string } {
  const value = String(raw ?? '').trim();
  const lower = value.toLowerCase();
  const matched = ALLOWED_RASTER_DATA_PREFIXES.find((entry) => lower.startsWith(entry.prefix));
  if (!matched) {
    return {
      ok: false,
      error: 'فرمت تصویر مجاز نیست. تنها فرمت‌های JPEG، PNG و WebP پشتیبانی می‌شوند.',
    };
  }

  const maxBase64Chars = Math.ceil((maxBinaryBytes * 4) / 3) + 64;
  if (value.length > maxBase64Chars) {
    return {
      ok: false,
      error: 'حجم تصویر بسیار زیاد است. لطفاً تصویر کوچک‌تری انتخاب کنید.',
    };
  }

  const base64Body = value.slice(matched.prefix.length).replace(/\s+/g, '');
  if (!base64Body || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Body) || base64Body.length % 4 !== 0) {
    return {
      ok: false,
      error: 'محتوای تصویر معتبر نیست.',
    };
  }

  const decoded = Buffer.from(base64Body, 'base64');
  if (decoded.length === 0 || decoded.length > maxBinaryBytes) {
    return {
      ok: false,
      error: 'حجم واقعی فایل تصویر از سقف مجاز بیشتر است.',
    };
  }

  if (!matchesRasterMagicBytes(decoded, matched.mime)) {
    return {
      ok: false,
      error: 'امضای باینری فایل تصویر با فرمت اعلام‌شده مطابقت ندارد و رد شد.',
    };
  }

  const headSnippet = decoded.subarray(0, 256).toString('utf8').toLowerCase();
  if (/<svg|<script|<html|<!doctype/i.test(headSnippet)) {
    return {
      ok: false,
      error: 'محتوای غیرمجاز در فایل تصویر شناسایی شد.',
    };
  }

  return { ok: true, value: `${matched.prefix}${base64Body}` };
}

export function validateAvatarUrlServer(
  raw: unknown
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  const value = String(raw ?? '').trim();
  if (!value) {
    return { ok: true, value: undefined };
  }

  const lower = value.toLowerCase();
  if (lower.startsWith('data:')) {
    return validateRasterImageDataUri(value, MAX_AVATAR_BINARY_BYTES);
  }

  if (value.length <= 1024 && !lower.startsWith('javascript:') && !lower.startsWith('vbscript:')) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { ok: true, value };
      }
    } catch {
      // Invalid URL syntax
    }
  }

  return { ok: false, error: 'فرمت تصویر پروفایل معتبر نیست.' };
}

export function validateSafeMediaUrlServer(
  raw: unknown,
  opts: { allowDataUri?: boolean; allowAssetToken?: boolean; maxBinaryBytes?: number } = {}
): { ok: true; value: string } | { ok: false; error: string } {
  const value = String(raw ?? '').trim();
  if (!value) return { ok: true, value: '' };

  const lower = value.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('//')
  ) {
    return { ok: false, error: 'نشانی تصویر یا لینک مجاز نیست.' };
  }

  if (lower.startsWith('data:')) {
    if (!opts.allowDataUri) {
      return { ok: false, error: 'استفاده از داده درون‌خطی برای این فیلد مجاز نیست.' };
    }
    return validateRasterImageDataUri(value, opts.maxBinaryBytes ?? MAX_MEDIA_BINARY_BYTES);
  }

  if (opts.allowAssetToken && /^asset:[a-z0-9_-]{2,64}$/i.test(value)) {
    return { ok: true, value };
  }

  if (value.startsWith('/') && !value.startsWith('//') && value.length <= 1024) {
    return { ok: true, value };
  }

  if (value.length <= 1500) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { ok: true, value };
      }
    } catch {
      // Invalid URL
    }
  }

  return { ok: false, error: 'نشانی تصویر یا پیوند معتبر نیست.' };
}

export function parseCorsOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter((item) => Boolean(item) && item !== '*');
}

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[],
  isProd: boolean,
  selfOrigin?: string
): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  if (selfOrigin && normalized === selfOrigin.trim().replace(/\/+$/, '')) {
    return true;
  }
  if (allowedOrigins.length > 0) {
    return allowedOrigins.includes(normalized);
  }
  if (isProd) {
    return false;
  }
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized);
}

export function resolveSessionSecret(env: NodeJS.ProcessEnv = process.env): string {
  const isProd = env.NODE_ENV === 'production';
  const raw = (env.AUTH_SESSION_SECRET || '').trim();

  if (isProd) {
    if (raw.length < 32) {
      throw new Error(
        'FATAL: AUTH_SESSION_SECRET must be set to a strong secret (at least 32 characters) in production.'
      );
    }
    return raw;
  }

  return raw.length >= 16 ? raw : DEV_FALLBACK_SESSION_SECRET;
}

export function resolveSupabaseAdminConfig(env: NodeJS.ProcessEnv = process.env): {
  url: string | null;
  serviceRoleKey: string | null;
  configured: boolean;
} {
  const isProd = env.NODE_ENV === 'production';
  const isRender = env.RENDER === 'true';
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim() || null;
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim() || null;
  const configured = Boolean(url && serviceRoleKey);

  if ((isProd || isRender) && !configured) {
    throw new Error(
      'FATAL: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production for persistent auth & OTP storage.'
    );
  }

  if (env.NODE_ENV !== 'test' && Boolean(url) !== Boolean(serviceRoleKey)) {
    throw new Error(
      'FATAL: Partial Supabase configuration detected. Both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set together.'
    );
  }

  return { url, serviceRoleKey, configured };
}

export function resolveCorsConfig(env: NodeJS.ProcessEnv = process.env): {
  allowedOrigins: string[];
  configured: boolean;
} {
  const isProd = env.NODE_ENV === 'production';
  const allowedOrigins = parseCorsOrigins(env.CORS_ORIGIN);

  if (isProd && allowedOrigins.length === 0) {
    throw new Error(
      'FATAL: CORS_ORIGIN must be configured in production (e.g. https://amir-mobile-store.codenameamir.ir).'
    );
  }

  return {
    allowedOrigins,
    configured: allowedOrigins.length > 0,
  };
}

export function getSessionCookieOptions(params: {
  isProd: boolean;
  isHttpsRequest: boolean;
  maxAgeMs?: number;
  cookieDomain?: string;
}): CookieOptionsShape {
  const hasSharedParentDomain = Boolean(params.cookieDomain && params.cookieDomain.trim());
  const useHttpsCookie =
    (params.isProd || params.isHttpsRequest) && process.env.ALLOW_INSECURE_COOKIE !== 'true';

  const base: CookieOptionsShape = {
    httpOnly: true,
    sameSite: hasSharedParentDomain ? 'lax' : useHttpsCookie ? 'none' : 'lax',
    secure: useHttpsCookie,
    path: '/',
  };

  if (typeof params.maxAgeMs === 'number') {
    base.maxAge = params.maxAgeMs;
  }
  if (hasSharedParentDomain && params.cookieDomain) {
    base.domain = params.cookieDomain.trim();
  }

  return base;
}
