import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { createClient } from '@supabase/supabase-js';
import { createAdminRouter } from './server/adminRoutes.ts';
import {
  AuthService,
  createDefaultAuthStorage,
  hashPassword,
  StockMovementError,
  StoreOperationError,
  toPublicUser,
  verifyPassword,
  type AuthStorageAdapter,
  type OtpPurpose,
  type StoredAddress,
  type StoredCartItemRecord,
  type StoredOrderItem,
  type StoredOrderRecord,
  type StoredUserRecord,
} from './server/authStore.ts';
import {
  getHelmetOptions,
  getSessionCookieOptions,
  isOriginAllowed,
  isValidPasswordPolicy,
  RATE_LIMIT_RULES,
  resolveCorsConfig,
  resolveSessionSecret,
  resolveSupabaseAdminConfig,
  validateAvatarUrlServer,
} from './server/config.ts';
import {
  buildOrderReceiptEmailContent,
  buildOtpEmailContent,
  buildSecurityAlertEmailContent,
  buildWelcomeEmailContent,
} from './server/emailTemplates.ts';
import { createNotificationDispatcher } from './server/notificationService.ts';
import { getResendProviderStatus, sendEmailWithResend } from './server/resendService.ts';
import {
  buildCatalogFacetsServer,
  buildUsernameCandidateListServer,
  calculateOrderTotalsServer,
  CATEGORY_ITEMS,
  DEFAULT_DEV_ATTRIBUTES,
  DEFAULT_DEV_BRANDS,
  deriveProductAttributeValues,
  evaluateCouponServer,
  filterAndSortProducts,
  maskEmailServer,
  normalizePhone,
  normalizeRole,
  normalizeUsernameServer,
  stripPrivateVariantFields,
  syncUpdatedDigikalaFiveProducts,
  toPublicStoreSettingsServer,
  toSummaryOrderDTO,
  validateUsernameServer,
  type ProductQueryParams,
  type ProductVariantDTO,
  type ShippingCarrierDTO,
} from './server/storeData.ts';
import {
  CART_SESSION_COOKIE_NAME,
  CartReservationStore,
  signCartSessionId,
  verifyCartSessionCookie,
} from './server/cartReservations.ts';

import {
  createAdminPhaseRouter,
  apiNotFoundJsonHandler,
} from './server/express-admin-phase-routes.ts';
import {
  consumeGoogleOAuthState,
  createGoogleOAuthState,
  exchangeGoogleCodeForUser,
  getGoogleOAuthAppUrl,
  getGoogleOAuthCredentials,
  getGoogleOAuthRedirectUri,
  GOOGLE_AUTHORIZE_URL,
  GOOGLE_OAUTH_STATE_COOKIE_NAME,
  renderGoogleOAuthCallbackHtml,
} from './server/googleOAuth.ts';
import {
  buildServerRouteSeoMeta,
  injectSeoMetaIntoHtml,
  parseSeoRouteFromPath,
} from './server/seoHtml.ts';

const SESSION_COOKIE_NAME = 'amir_session';
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(ch)))
    .replace(/[٠-٩]/g, (ch) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(ch)));
}

function normalizeEmail(raw: unknown): string {
  return toEnglishDigits(String(raw ?? '')).trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return Boolean(email && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email));
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUserRecord;
  authSessionId?: string;
}

export interface CreateServerAppOptions {
  env?: NodeJS.ProcessEnv;
  storage?: AuthStorageAdapter;
  disableVite?: boolean;
  sendEmail?: typeof sendEmailWithResend;
  onOtpIssued?: (info: { email: string; purpose: OtpPurpose; code: string }) => void;
  googleOAuthExchange?: typeof exchangeGoogleCodeForUser;
}

export async function createServerApp(options: CreateServerAppOptions = {}) {
  const env = options.env || process.env;
  const isProd = env.NODE_ENV === 'production';
  const isAiStudioRuntime = Boolean(env.APPLET_ID) && !env.RENDER && !options.env;
  const isAiStudioPreview =
    isAiStudioRuntime &&
    isProd &&
    !(env.AUTH_SESSION_SECRET && env.CORS_ORIGIN && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
  const configEnv: NodeJS.ProcessEnv = isAiStudioPreview
    ? { ...env, NODE_ENV: 'development' }
    : env;

  const sessionSecret = resolveSessionSecret(configEnv);
  const corsCfg = resolveCorsConfig(configEnv);
  const storage = options.storage || createDefaultAuthStorage(configEnv);
  const authService = new AuthService(storage, sessionSecret);
  const cartReservations = new CartReservationStore();
  const dispatchEmail = options.sendEmail || sendEmailWithResend;

  // In standalone dev-memory mode (not automated unit tests passing options.storage),
  // ensure an admin account exists when no Supabase backend is configured.
  if (!options.storage && storage.mode === 'dev-memory' && env.NODE_ENV !== 'test') {
    const devAdminEmail = normalizeEmail(env.DEV_ADMIN_EMAIL || 'admin@amirmobile.ir');
    const devAdminPassword = String(env.DEV_ADMIN_PASSWORD || 'AmirAdmin123');
    const existingAdmin = await storage.findUserByEmail(devAdminEmail);
    if (!existingAdmin) {
      await storage.createUser({
        email: devAdminEmail,
        username: 'amiradmin',
        fullName: 'مدیر فروشگاه امیر',
        phone: '09120000001',
        passwordHash: hashPassword(devAdminPassword),
        role: 'admin',
      });
    } else if (!existingAdmin.username) {
      await storage.updateUser(existingAdmin.id, (prev) => ({
        ...prev,
        username: 'amiradmin',
      }));
    }
  }

  // Idempotently replace the 5 legacy test-era products in live Supabase with
  // authentic Digikala data/images while preserving any subsequent admin edits.
  if (!options.storage && storage.mode === 'supabase' && env.NODE_ENV !== 'test') {
    await syncUpdatedDigikalaFiveProducts(storage).catch((err) => {
      console.error(
        'Non-fatal Digikala 5-product sync skipped:',
        err instanceof Error ? err.message : err
      );
    });
  }

  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet(getHelmetOptions(isProd && !isAiStudioPreview)));

  const enforceHttpsInProd = isProd && !isAiStudioPreview && env.ALLOW_INSECURE_HTTP !== 'true';
  if (enforceHttpsInProd) {
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/api/health') {
        next();
        return;
      }
      const forwardedProtoHeader = req.headers['x-forwarded-proto'];
      const hasForwardedProto =
        typeof forwardedProtoHeader === 'string' && forwardedProtoHeader.trim().length > 0;
      const rawHostHeader = String(req.headers.host || '').trim().toLowerCase();
      const hostWithoutPort = rawHostHeader.startsWith('[')
        ? rawHostHeader.replace(/^\[([^\]]+)\].*$/, '$1')
        : rawHostHeader.split(':')[0];
      const isLoopbackHost =
        hostWithoutPort === 'localhost' ||
        hostWithoutPort === '127.0.0.1' ||
        hostWithoutPort === '::1';

      if (isHttpsRequest(req) || (isLoopbackHost && !hasForwardedProto)) {
        next();
        return;
      }

      const isApi = req.path === '/api' || req.path.startsWith('/api/');
      if (isApi) {
        res.status(403).json({
          error: 'ارتباط ناامن مجاز نیست. لطفاً از پروتکل امن HTTPS استفاده کنید.',
        });
        return;
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        const redirectHost =
          (typeof req.headers['x-forwarded-host'] === 'string' &&
            req.headers['x-forwarded-host'].split(',')[0].trim()) ||
          req.get('host');
        if (redirectHost && /^[a-z0-9.-]+(:\d+)?$/i.test(redirectHost)) {
          res.redirect(301, `https://${redirectHost}${req.originalUrl}`);
          return;
        }
      }

      res.status(403).json({ error: 'استفاده از پروتکل امن HTTPS الزامی است.' });
    });
  }

  app.use(compression());
  app.use(express.json({ limit: '2mb' }));

  const rateLimitMessage = {
    error: 'تعداد درخواست‌های شما از حد مجاز فراتر رفته است. لطفاً دقایقی دیگر مجدداً تلاش کنید.',
  };

  const createStrictRateLimiter = () =>
    rateLimit({
      windowMs: RATE_LIMIT_RULES.STRICT_WINDOW_MS,
      limit: RATE_LIMIT_RULES.STRICT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: rateLimitMessage,
    });

  const createModerateRateLimiter = () =>
    rateLimit({
      windowMs: RATE_LIMIT_RULES.MODERATE_WINDOW_MS,
      limit: RATE_LIMIT_RULES.MODERATE_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: rateLimitMessage,
    });

  const apiBaselineLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.originalUrl === '/api/health',
    message: rateLimitMessage,
  });

  const loginPasswordLimiter = createStrictRateLimiter();
  const accountSensitiveWriteLimiter = createStrictRateLimiter();
  const orderVerifyLimiter = createStrictRateLimiter();
  const otpLimiter = createModerateRateLimiter();
  const newsletterLimiter = createModerateRateLimiter();
  const orderCreateLimiter = createModerateRateLimiter();
  const reviewCreateLimiter = createModerateRateLimiter();
  const supportTicketLimiter = createModerateRateLimiter();
  const moderateWriteLimiter = createModerateRateLimiter();
  const notifier = createNotificationDispatcher({
    storage,
    sendEmail: dispatchEmail,
    siteUrl: env.APP_URL || corsCfg.allowedOrigins[0] || 'https://codenameamir.ir',
  });

  async function triggerBackInStockAlerts(info: {
    productId: string;
    variantId?: string | null;
    stockCount: number;
  }): Promise<void> {
    await notifier.notifyBackInStock(info);
  }

  // Strict CORS middleware for /api/* routes (never block same-origin Vite/static ES module & CSS assets behind reverse proxies)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const rawHost = req.get('host');
    const forwardedHostHeader = req.get('x-forwarded-host');
    const forwardedHost = forwardedHostHeader
      ? forwardedHostHeader.split(',')[0].trim()
      : undefined;
    const effectiveHost = forwardedHost || rawHost;
    const proto = isHttpsRequest(req) ? 'https' : req.protocol || 'http';
    const selfOrigin = effectiveHost ? `${proto}://${effectiveHost}` : undefined;

    let originHost = '';
    if (origin) {
      try {
        originHost = new URL(origin).host.toLowerCase();
      } catch {
        originHost = '';
      }
    }

    let appUrlHost = '';
    if (env.APP_URL) {
      try {
        appUrlHost = new URL(env.APP_URL).host.toLowerCase();
      } catch {
        appUrlHost = '';
      }
    }

    const isSameHostOrigin = Boolean(
      originHost &&
        ((rawHost && originHost === rawHost.toLowerCase()) ||
          (forwardedHost && originHost === forwardedHost.toLowerCase()) ||
          (appUrlHost && originHost === appUrlHost))
    );

    const isAiStudioProxyOrigin = Boolean(
      isAiStudioRuntime &&
        originHost &&
        (/\.run\.app$/i.test(originHost.split(':')[0]) ||
          /(^|\.)aistudio\.google\.com$/i.test(originHost.split(':')[0]) ||
          /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(originHost))
    );

    const isApiRoute = req.path === '/api' || req.path.startsWith('/api/');

    if (origin) {
      const allowed =
        isSameHostOrigin ||
        isAiStudioProxyOrigin ||
        isOriginAllowed(origin, corsCfg.allowedOrigins, isProd && !isAiStudioPreview, selfOrigin);

      if (isApiRoute && !allowed) {
        res.status(403).json({ error: 'Origin not allowed by CORS' });
        return;
      }

      if (allowed || !isApiRoute) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Order-Tracking-Token, X-Requested-With, Idempotency-Key'
        );
        res.setHeader('Access-Control-Max-Age', '86400');
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    // CSRF defense-in-depth for cookie-authenticated state-changing requests
    if (isApiRoute && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
      const cookies = parseCookies(req.headers.cookie);
      const hasSessionCookie = Boolean(cookies[SESSION_COOKIE_NAME]);
      if (!origin) {
        const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer : '';
        const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
        if (hasSessionCookie && secFetchSite === 'cross-site') {
          res.status(403).json({ error: 'درخواست بین‌دامنه‌ای (Cross-Site) مسدود شد.' });
          return;
        }
        if (refererHeader) {
          let refererOrigin = '';
          try {
            refererOrigin = new URL(refererHeader).origin;
          } catch {
            refererOrigin = '';
          }
          const refererHost = refererOrigin ? new URL(refererOrigin).host.toLowerCase() : '';
          const refererAllowed = Boolean(
            refererOrigin &&
              (((rawHost && refererHost === rawHost.toLowerCase()) ||
                (forwardedHost && refererHost === forwardedHost.toLowerCase()) ||
                (appUrlHost && refererHost === appUrlHost)) ||
                (isAiStudioRuntime &&
                  (/\.run\.app$/i.test(refererHost.split(':')[0]) ||
                    /(^|\.)aistudio\.google\.com$/i.test(refererHost.split(':')[0]) ||
                    /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(refererHost))) ||
                isOriginAllowed(refererOrigin, corsCfg.allowedOrigins, isProd && !isAiStudioPreview, selfOrigin))
          );
          if (!refererAllowed) {
            res.status(403).json({ error: 'Referer not allowed by CSRF protection' });
            return;
          }
        } else if (
          hasSessionCookie &&
          isProd &&
          !isAiStudioPreview &&
          !req.is('application/json') &&
          String(req.headers['x-requested-with'] || '').toLowerCase() !== 'xmlhttprequest'
        ) {
          res.status(403).json({ error: 'Missing Origin or custom header for authenticated write request' });
          return;
        }
      }
    }

    next();
  });

  app.use('/api', apiBaselineLimiter);

  const setSessionCookie = (req: Request, res: Response, token: string) => {
    res.cookie(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions({
        isProd,
        isHttpsRequest: isHttpsRequest(req),
        maxAgeMs: SESSION_MAX_AGE_MS,
        cookieDomain: isAiStudioRuntime ? undefined : env.COOKIE_DOMAIN,
      })
    );
  };

  const clearSessionCookie = (req: Request, res: Response) => {
    const opts = getSessionCookieOptions({
      isProd,
      isHttpsRequest: isHttpsRequest(req),
      cookieDomain: isAiStudioRuntime ? undefined : env.COOKIE_DOMAIN,
    });
    res.clearCookie(SESSION_COOKIE_NAME, opts);
  };

  const getAuthFromRequest = async (
    req: Request
  ): Promise<{ user: StoredUserRecord; sessionId: string; issuedAt: number; expiresAt: number } | null> => {
    const cookies = parseCookies(req.headers.cookie);
    return authService.verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  };

  const resolveCartHolder = async (
    req: Request,
    res?: Response,
    issueGuestCookie = false
  ): Promise<{
    holderKey: string | null;
    userId: string | null;
    guestHolderKey: string | null;
  }> => {
    const auth = await getAuthFromRequest(req);
    const cookies = parseCookies(req.headers.cookie);
    const guestSid = verifyCartSessionCookie(cookies[CART_SESSION_COOKIE_NAME], sessionSecret);
    const guestHolderKey = guestSid ? `guest:${guestSid}` : null;

    if (auth) {
      return {
        holderKey: `user:${auth.user.id}`,
        userId: auth.user.id,
        guestHolderKey,
      };
    }

    if (guestHolderKey) {
      return {
        holderKey: guestHolderKey,
        userId: null,
        guestHolderKey: null,
      };
    }

    if (issueGuestCookie && res) {
      const newSid = crypto.randomUUID();
      const signed = signCartSessionId(newSid, sessionSecret);
      res.cookie(
        CART_SESSION_COOKIE_NAME,
        signed,
        getSessionCookieOptions({
          isProd,
          isHttpsRequest: isHttpsRequest(req),
          maxAgeMs: SESSION_MAX_AGE_MS,
          cookieDomain: isAiStudioRuntime ? undefined : env.COOKIE_DOMAIN,
        })
      );
      return {
        holderKey: `guest:${newSid}`,
        userId: null,
        guestHolderKey: null,
      };
    }

    return { holderKey: null, userId: null, guestHolderKey: null };
  };

  const requireAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const auth = await getAuthFromRequest(req);
      if (!auth) {
        res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
        return;
      }
      req.authUser = auth.user;
      req.authSessionId = auth.sessionId;
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
      return;
    }
    if (normalizeRole(req.authUser.role) !== 'admin') {
      res.status(403).json({ error: 'شما مجوز دسترسی به پنل مدیریت را ندارید.' });
      return;
    }
    next();
  };

  const issueOrderTrackingToken = (orderCode: string): string => {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const sig = crypto
      .createHmac('sha256', sessionSecret)
      .update(`order-track:${normalized}`)
      .digest('hex');
    return sig;
  };

  const verifyOrderTrackingToken = (orderCode: string, candidate: unknown): boolean => {
    if (typeof candidate !== 'string' || !candidate.trim()) return false;
    const expected = issueOrderTrackingToken(orderCode);
    const a = Buffer.from(candidate.trim(), 'hex');
    const b = Buffer.from(expected, 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  };

  const consumedPaymentNonces = new Set<string>();
  const recordConsumedPaymentNonce = (nonce: string) => {
    if (consumedPaymentNonces.size >= 10000) {
      const oldest = consumedPaymentNonces.values().next().value;
      if (oldest) consumedPaymentNonces.delete(oldest);
    }
    consumedPaymentNonces.add(nonce);
  };

  const issueOrderPaymentToken = (orderCode: string, totalAmount: number): string => {
    const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
    const nonce = crypto.randomUUID();
    const exp = Date.now() + 30 * 60 * 1000;
    const payloadObj = { orderCode: normalized, amount: totalAmount, nonce, exp };
    const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', sessionSecret)
      .update(`order-pay:${encoded}`)
      .digest('hex');
    return `${encoded}.${sig}`;
  };

  const verifyOrderPaymentToken = (
    orderCode: string,
    expectedAmount: number,
    candidate: unknown
  ): { valid: true; nonce: string } | { valid: false; reason: 'invalid' | 'expired' | 'amount_mismatch' | 'replayed' } => {
    if (typeof candidate !== 'string' || !candidate.trim()) {
      return { valid: false, reason: 'invalid' };
    }
    const parts = candidate.trim().split('.');
    if (parts.length !== 2) return { valid: false, reason: 'invalid' };
    const [encoded, sig] = parts;
    if (!encoded || !sig) return { valid: false, reason: 'invalid' };
    const expectedSig = crypto
      .createHmac('sha256', sessionSecret)
      .update(`order-pay:${encoded}`)
      .digest('hex');
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    if (a.length !== b.length || a.length === 0 || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, reason: 'invalid' };
    }
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
        orderCode?: string;
        amount?: number;
        nonce?: string;
        exp?: number;
      };
      const normalized = orderCode.trim().toUpperCase().replace(/^#/, '');
      if (
        parsed.orderCode !== normalized ||
        typeof parsed.amount !== 'number' ||
        !parsed.nonce ||
        typeof parsed.exp !== 'number'
      ) {
        return { valid: false, reason: 'invalid' };
      }
      if (Date.now() > parsed.exp) {
        return { valid: false, reason: 'expired' };
      }
      if (parsed.amount !== expectedAmount) {
        return { valid: false, reason: 'amount_mismatch' };
      }
      if (consumedPaymentNonces.has(parsed.nonce)) {
        return { valid: false, reason: 'replayed' };
      }
      return { valid: true, nonce: parsed.nonce };
    } catch {
      return { valid: false, reason: 'invalid' };
    }
  };

  app.get('/api/health', async (_req, res) => {
    const storageHealth = await authService.checkHealth().catch((err) => ({
      ok: false,
      mode: authService.storageMode,
      detail: err instanceof Error ? err.message : 'Storage health check failed',
    }));

    const hideHealthDetails = isProd && !isAiStudioPreview;
    const resendStatus = getResendProviderStatus();
    const statusCode = storageHealth.ok ? 200 : 503;
    res.status(statusCode).json({
      ok: storageHealth.ok,
      service: 'amir-mobile-api',
      environment: isProd ? 'production' : 'development',
      storage: hideHealthDetails
        ? { ok: storageHealth.ok, mode: storageHealth.mode }
        : storageHealth,
      corsConfigured: corsCfg.configured,
      resend: hideHealthDetails
        ? { resendConfigured: resendStatus.resendConfigured }
        : resendStatus,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/auth/status', async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      let sessionExpiresAt = auth?.expiresAt;
      if (auth && Date.now() - auth.issuedAt > 12 * 60 * 60 * 1000) {
        const rotated = await authService.rotateSessionToken(auth.user.id, auth.sessionId);
        if (rotated) {
          setSessionCookie(req, res, rotated.token);
          sessionExpiresAt = rotated.expiresAt;
        }
      }
      res.json({
        ...getResendProviderStatus(),
        googleAuthConfigured: getGoogleOAuthCredentials(configEnv).configured,
        storageMode: authService.storageMode,
        authenticated: Boolean(auth),
        user: auth ? toPublicUser(auth.user) : null,
        ...(sessionExpiresAt ? { sessionExpiresAt } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      if (!auth) {
        res.json({ authenticated: false, user: null });
        return;
      }
      let sessionExpiresAt = auth.expiresAt;
      if (Date.now() - auth.issuedAt > 12 * 60 * 60 * 1000) {
        const rotated = await authService.rotateSessionToken(auth.user.id, auth.sessionId);
        if (rotated) {
          setSessionCookie(req, res, rotated.token);
          sessionExpiresAt = rotated.expiresAt;
        }
      }
      res.json({
        authenticated: true,
        user: toPublicUser(auth.user),
        sessionExpiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/refresh', moderateWriteLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      if (!auth) {
        clearSessionCookie(req, res);
        res.status(401).json({
          authenticated: false,
          error: 'نشست کاربری معتبر نیست یا منقضی شده است.',
        });
        return;
      }
      const rotated = await authService.rotateSessionToken(auth.user.id, auth.sessionId);
      if (!rotated) {
        clearSessionCookie(req, res);
        res.status(401).json({
          authenticated: false,
          error: 'امکان تمدید نشست کاربری وجود ندارد.',
        });
        return;
      }
      setSessionCookie(req, res, rotated.token);
      res.json({
        authenticated: true,
        user: toPublicUser(auth.user),
        expiresAt: rotated.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  const buildAvailableUsernameSuggestions = async (
    seed: string,
    excludeUserId?: string
  ): Promise<string[]> => {
    const candidates = buildUsernameCandidateListServer(seed);
    const availableList: string[] = [];
    for (const candidate of candidates) {
      const existing = await authService.findUserByUsername(candidate);
      if (!existing || (excludeUserId && existing.id === excludeUserId)) {
        availableList.push(candidate);
      }
      if (availableList.length >= 4) break;
    }
    return availableList;
  };

  const resolveUserByEmailOrUsername = async (
    rawIdentifier: unknown
  ): Promise<{ user: StoredUserRecord | null; byUsername: boolean; normalized: string }> => {
    const text = String(rawIdentifier ?? '').trim();
    if (!text) {
      return { user: null, byUsername: false, normalized: '' };
    }
    const emailCandidate = normalizeEmail(text);
    if (text.includes('@') && !text.startsWith('@') && isValidEmail(emailCandidate)) {
      const user = await authService.findUserByEmail(emailCandidate);
      return { user, byUsername: false, normalized: emailCandidate };
    }
    const uname = normalizeUsernameServer(text);
    const validation = validateUsernameServer(uname);
    if (!validation.valid) {
      return { user: null, byUsername: true, normalized: uname };
    }
    const user = await authService.findUserByUsername(validation.normalized);
    return { user, byUsername: true, normalized: validation.normalized };
  };

  app.get('/api/auth/username-available', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const rawUsername = String(req.query.username ?? '');
      const seedHint = String(req.query.seed ?? rawUsername);
      const auth = await getAuthFromRequest(req);
      const check = validateUsernameServer(rawUsername);

      if (!check.valid) {
        const suggestions = await buildAvailableUsernameSuggestions(seedHint || 'amir_user', auth?.user.id);
        res.json({
          valid: false,
          available: false,
          normalized: check.normalized,
          error: check.error,
          suggestions,
        });
        return;
      }

      const existing = await authService.findUserByUsername(check.normalized);
      const isCurrent = Boolean(auth && existing && existing.id === auth.user.id);
      const available = !existing || isCurrent;
      const suggestions = available
        ? []
        : await buildAvailableUsernameSuggestions(check.normalized, auth?.user.id);

      res.json({
        valid: true,
        available,
        isCurrent,
        normalized: check.normalized,
        ...(available
          ? {}
          : {
              error: 'این نام کاربری قبلاً انتخاب شده است.',
              suggestions,
            }),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/users/:username', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const check = validateUsernameServer(req.params.username);
      if (!check.valid) {
        res.status(400).json({ error: check.error || 'فرمت نام کاربری معتبر نیست.' });
        return;
      }
      const user = await authService.findUserByUsername(check.normalized);
      if (!user || !user.username) {
        res.status(404).json({ error: 'کاربری با این نام کاربری یافت نشد.' });
        return;
      }
      res.json({
        profile: {
          username: user.username,
          fullName: user.fullName,
          avatarUrl: user.avatarUrl,
          role: user.role,
          memberSince: user.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  const issueAndSendOtpChallenge = async (params: {
    email: string;
    purpose: OtpPurpose;
    recipientName?: string;
    pendingUserId?: string;
    pendingSignup?: {
      fullName: string;
      username?: string;
      phone: string;
      passwordHash?: string;
    };
  }): Promise<
    | {
        ok: true;
        provider: 'resend' | 'sandbox-preview';
        emailId?: string;
        previewCode?: string;
        cooldownSeconds: number;
        warning?: string;
      }
    | { ok: false; statusCode: number; error: string; retryAfterSeconds?: number }
  > => {
    const challengeResult = await authService.createOtpChallenge({
      email: params.email,
      purpose: params.purpose,
      pendingUserId: params.pendingUserId,
      pendingSignup: params.pendingSignup,
    });

    if (!challengeResult.ok) {
      return {
        ok: false,
        statusCode: 429,
        error:
          challengeResult.reason === 'hourly_limit'
            ? `سقف ارسال ساعتی کد تایید برای این نشانی تکمیل شده است. لطفاً ${Math.max(1, Math.ceil(challengeResult.retryAfterSeconds / 60))} دقیقه دیگر تلاش کنید.`
            : `لطفاً ${challengeResult.retryAfterSeconds} ثانیه دیگر برای ارسال مجدد کد صبر کنید.`,
        retryAfterSeconds: challengeResult.retryAfterSeconds,
      };
    }

    options.onOtpIssued?.({
      email: params.email,
      purpose: params.purpose,
      code: challengeResult.code,
    });

    const emailContent = buildOtpEmailContent({
      code: challengeResult.code,
      purpose: params.purpose,
      recipientName: params.recipientName,
    });

    const delivery = await dispatchEmail({
      to: params.email,
      subject: emailContent.subject,
      html: emailContent.html,
      idempotencyKey: `otp-${params.purpose}-${challengeResult.challengeId}`,
      tags: [{ name: 'category', value: `auth_${params.purpose.replace('-', '_')}` }],
    });

    if (delivery.sent) {
      return {
        ok: true,
        provider: 'resend',
        emailId: delivery.emailId,
        cooldownSeconds: challengeResult.cooldownSeconds,
      };
    }

    if (delivery.provider === 'sandbox-preview' && !isProd) {
      return {
        ok: true,
        provider: 'sandbox-preview',
        previewCode: challengeResult.code,
        cooldownSeconds: challengeResult.cooldownSeconds,
        warning:
          'کد تایید به‌صورت موقت برای تست در همین صفحه نمایش داده می‌شود.',
      };
    }

    await authService.clearOtpChallenge(params.email, params.purpose);
    const hideEmailErr = isProd && !isAiStudioPreview;
    return {
      ok: false,
      statusCode: delivery.statusCode && delivery.statusCode >= 400 ? delivery.statusCode : 502,
      error:
        delivery.provider === 'sandbox-preview'
          ? 'سرویس ارسال ایمیل در سرور پیکربندی نشده است.'
          : hideEmailErr
          ? 'ارسال ایمیل تایید در حال حاضر با خطا مواجه شد. لطفاً دقایقی دیگر تلاش کنید.'
          : `خطا در ارسال ایمیل از طریق Resend: ${delivery.errorMessage || 'خطای نامشخص'}`,
    };
  };

  app.post('/api/auth/send-otp', otpLimiter, async (req, res, next) => {
    try {
      const rawIdentifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();
      const purpose = String(req.body?.purpose || '') as OtpPurpose;

      if (!['signup', 'login', 'reset-password', 'change-email'].includes(purpose)) {
        res.status(400).json({ error: 'نوع درخواست کد تایید معتبر نیست.' });
        return;
      }

      let email = normalizeEmail(req.body?.email ?? rawIdentifier);
      let lookupByUsername = false;
      let recipientName: string | undefined;
      let pendingUserId: string | undefined;
      let pendingSignup:
        | { fullName: string; username?: string; phone: string; passwordHash?: string }
        | undefined;

      if (purpose === 'signup') {
        if (!isValidEmail(email)) {
          res.status(400).json({ error: 'آدرس ایمیل واردشده معتبر نیست.' });
          return;
        }
        const existing = await authService.findUserByEmail(email);
        if (existing) {
          res.status(409).json({
            error: 'حساب کاربری با این ایمیل قبلاً ثبت شده است. لطفاً از بخش ورود اقدام کنید.',
          });
          return;
        }
        const fullName = String(req.body?.fullName || '').trim();
        const phone = toEnglishDigits(String(req.body?.phone || ''))
          .replace(/[\s-]/g, '')
          .trim();
        const password = String(req.body?.password || '');
        const rawUsername = req.body?.username !== undefined ? String(req.body.username).trim() : '';

        let validUsername: string | undefined;
        if (rawUsername) {
          const check = validateUsernameServer(rawUsername);
          if (!check.valid) {
            res.status(400).json({ error: check.error || 'نام کاربری معتبر نیست.' });
            return;
          }
          const usernameTaken = await authService.findUserByUsername(check.normalized);
          if (usernameTaken) {
            const suggestions = await buildAvailableUsernameSuggestions(check.normalized);
            res.status(409).json({
              error: 'این نام کاربری قبلاً انتخاب شده است.',
              suggestions,
            });
            return;
          }
          validUsername = check.normalized;
        }

        if (fullName.length < 3) {
          res.status(400).json({ error: 'نام و نام خانوادگی باید حداقل ۳ حرف باشد.' });
          return;
        }
        if (phone && !/^09\d{9}$/.test(phone)) {
          res.status(400).json({ error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.' });
          return;
        }
        if (!isValidPasswordPolicy(password)) {
          res.status(400).json({ error: 'رمز عبور باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.' });
          return;
        }

        recipientName = fullName;
        pendingSignup = {
          fullName,
          ...(validUsername ? { username: validUsername } : {}),
          phone,
          passwordHash: hashPassword(password),
        };
      } else if (purpose === 'reset-password') {
        const resolved = await resolveUserByEmailOrUsername(rawIdentifier);
        if (!resolved.normalized) {
          res.status(400).json({ error: 'لطفاً ایمیل یا نام کاربری معتبر وارد کنید.' });
          return;
        }
        if (!resolved.byUsername && !isValidEmail(resolved.normalized)) {
          res.status(400).json({ error: 'آدرس ایمیل واردشده معتبر نیست.' });
          return;
        }
        if (!resolved.user) {
          res.status(404).json({
            error: resolved.byUsername
              ? 'حساب کاربری با این نام کاربری یافت نشد.'
              : 'حساب کاربری با این ایمیل یافت نشد.',
          });
          return;
        }
        if (resolved.user.isBlocked || resolved.user.isActive === false) {
          res.status(403).json({
            error: 'حساب کاربری شما موقتاً مسدود یا غیرفعال شده است.',
          });
          return;
        }
        email = resolved.user.email;
        lookupByUsername = resolved.byUsername;
        recipientName = resolved.user.fullName;
        pendingUserId = resolved.user.id;
      } else if (purpose === 'change-email') {
        if (!isValidEmail(email)) {
          res.status(400).json({ error: 'آدرس ایمیل واردشده معتبر نیست.' });
          return;
        }
        const auth = await getAuthFromRequest(req);
        if (!auth) {
          res.status(401).json({ error: 'برای تغییر ایمیل ابتدا باید وارد حساب کاربری شوید.' });
          return;
        }
        if (auth.user.email === email) {
          res.status(400).json({ error: 'ایمیل جدید با ایمیل فعلی حساب شما یکسان است.' });
          return;
        }
        const conflict = await authService.findUserByEmail(email);
        if (conflict) {
          res.status(409).json({ error: 'این ایمیل قبلاً برای حساب دیگری ثبت شده است.' });
          return;
        }
        recipientName = auth.user.fullName;
        pendingUserId = auth.user.id;
      } else if (purpose === 'login') {
        const resolved = await resolveUserByEmailOrUsername(rawIdentifier);
        if (!resolved.normalized) {
          res.status(400).json({ error: 'لطفاً ایمیل یا نام کاربری معتبر وارد کنید.' });
          return;
        }
        if (!resolved.byUsername && !isValidEmail(resolved.normalized)) {
          res.status(400).json({ error: 'آدرس ایمیل یا نام کاربری واردشده معتبر نیست.' });
          return;
        }
        if (!resolved.user) {
          res.status(404).json({
            error: resolved.byUsername
              ? 'حساب کاربری با این نام کاربری یافت نشد. لطفاً ایمیل خود را وارد کرده یا ثبت‌نام کنید.'
              : 'حساب کاربری با این ایمیل ثبت نشده است. لطفاً ابتدا از بخش «ثبت‌نام جدید» حساب کاربری خود را ایجاد کنید.',
          });
          return;
        }
        if (resolved.user.isBlocked || resolved.user.isActive === false) {
          res.status(403).json({
            error: 'حساب کاربری شما موقتاً مسدود یا غیرفعال شده است.',
          });
          return;
        }
        if (resolved.user.twoFactorEnabled) {
          res.status(403).json({
            error:
              'تایید دومرحله‌ای (2FA) برای این حساب فعال است. لطفاً از بخش «ورود با رمز عبور» وارد شوید.',
          });
          return;
        }
        email = resolved.user.email;
        lookupByUsername = resolved.byUsername;
        recipientName = resolved.user.fullName;
        pendingUserId = resolved.user.id;
      }

      const otpResult = await issueAndSendOtpChallenge({
        email,
        purpose,
        recipientName,
        pendingUserId,
        pendingSignup,
      });

      if (!otpResult.ok) {
        res.status(otpResult.statusCode).json({
          error: otpResult.error,
          ...(otpResult.retryAfterSeconds ? { retryAfterSeconds: otpResult.retryAfterSeconds } : {}),
        });
        return;
      }

      res.json({
        sent: true,
        provider: otpResult.provider,
        ...(lookupByUsername ? { maskedEmail: maskEmailServer(email) } : {}),
        ...(otpResult.emailId ? { emailId: otpResult.emailId } : {}),
        ...(otpResult.previewCode ? { previewCode: otpResult.previewCode } : {}),
        cooldownSeconds: otpResult.cooldownSeconds,
        ...(otpResult.warning ? { warning: otpResult.warning } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/verify-otp', otpLimiter, async (req, res, next) => {
    try {
      const rawIdentifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();
      const purpose = String(req.body?.purpose || '') as OtpPurpose;
      const code = toEnglishDigits(String(req.body?.code || ''))
        .replace(/[\s\-_]/g, '')
        .trim();

      if (!['signup', 'login', 'reset-password', 'change-email'].includes(purpose)) {
        res.status(400).json({ error: 'نوع درخواست کد تایید معتبر نیست.' });
        return;
      }

      let email = normalizeEmail(req.body?.email ?? rawIdentifier);
      if (purpose === 'login' || purpose === 'reset-password') {
        const resolved = await resolveUserByEmailOrUsername(rawIdentifier);
        if (resolved.user) {
          email = resolved.user.email;
        }
      }

      if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'ایمیل، نام کاربری یا کد تایید ۶ رقمی معتبر نیست.' });
        return;
      }

      const verification = await authService.verifyOtpChallenge(email, purpose, code);
      if (!verification.ok) {
        res.status(400).json({ error: verification.messageFa });
        return;
      }

      const { challenge } = verification;
      let user: StoredUserRecord | null = null;

      if (purpose === 'signup') {
        if (!challenge.pendingSignup) {
          res.status(400).json({ error: 'اطلاعات ثبت‌نام یافت نشد. لطفاً دوباره ثبت‌نام کنید.' });
          return;
        }
        const existing = await authService.findUserByEmail(email);
        if (existing) {
          res.status(409).json({ error: 'این ایمیل قبلاً ثبت شده است.' });
          return;
        }
        if (challenge.pendingSignup.username) {
          const usernameConflict = await authService.findUserByUsername(challenge.pendingSignup.username);
          if (usernameConflict) {
            const suggestions = await buildAvailableUsernameSuggestions(challenge.pendingSignup.username);
            res.status(409).json({
              error: 'نام کاربری انتخاب‌شده در این فاصله توسط کاربر دیگری ثبت شده است. لطفاً نام کاربری دیگری انتخاب کنید.',
              suggestions,
            });
            return;
          }
        }
        user = await authService.createUserAccount({
          email,
          username: challenge.pendingSignup.username,
          fullName: challenge.pendingSignup.fullName,
          phone: challenge.pendingSignup.phone,
          passwordHash: challenge.pendingSignup.passwordHash,
        });

        const welcome = buildWelcomeEmailContent({ fullName: user.fullName });
        void dispatchEmail({
          to: user.email,
          subject: welcome.subject,
          html: welcome.html,
          idempotencyKey: `welcome-${user.id}`,
          tags: [{ name: 'category', value: 'welcome' }],
        });
      } else if (purpose === 'login') {
        const existing = await authService.findUserByEmail(email);
        if (!existing) {
          res.status(404).json({
            error: 'حساب کاربری با این مشخصات یافت نشد. لطفاً ابتدا ثبت‌نام کنید.',
          });
          return;
        }
        if (existing.isBlocked || existing.isActive === false) {
          res.status(403).json({
            error: 'حساب کاربری شما موقتاً مسدود یا غیرفعال شده است.',
          });
          return;
        }
        if (existing.twoFactorEnabled) {
          res.status(403).json({
            error: 'تایید دومرحله‌ای (2FA) برای این حساب فعال است. لطفاً با رمز عبور وارد شوید.',
          });
          return;
        }
        user = await authService.updateUserRecord(existing.id, (prev) => ({
          ...prev,
          emailVerified: true,
        }));
      } else if (purpose === 'reset-password') {
        const newPassword = String(req.body?.newPassword || '');
        if (!isValidPasswordPolicy(newPassword)) {
          res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.' });
          return;
        }
        const existing = await authService.findUserByEmail(email);
        if (!existing) {
          res.status(404).json({ error: 'کاربر یافت نشد.' });
          return;
        }
        if (existing.isBlocked || existing.isActive === false) {
          res.status(403).json({
            error: 'حساب کاربری شما مسدود یا غیرفعال شده است.',
          });
          return;
        }
        user = await authService.updateUserRecord(existing.id, (prev) => ({
          ...prev,
          passwordHash: hashPassword(newPassword),
          emailVerified: true,
          activeSessionIds: [],
        }));
        if (user) {
          void storage
            .createAuditLog({
              adminUserId: user.id,
              adminEmail: user.email,
              action: 'security.password_reset',
              entityType: 'user',
              entityId: user.id,
              details: { method: 'otp' },
            })
            .catch(() => undefined);
          const alert = buildSecurityAlertEmailContent({
            fullName: user.fullName,
            actionLabel: 'بازیابی و تغییر رمز عبور',
          });
          void dispatchEmail({
            to: user.email,
            subject: alert.subject,
            html: alert.html,
            idempotencyKey: `reset-pw-${user.id}-${Date.now()}`,
            tags: [{ name: 'category', value: 'security_alert' }],
          });
        }
      } else if (purpose === 'change-email') {
        const auth = await getAuthFromRequest(req);
        if (!auth || auth.user.id !== challenge.pendingUserId) {
          res.status(401).json({ error: 'نشست کاربری نامعتبر است.' });
          return;
        }
        user = await authService.updateUserRecord(auth.user.id, (prev) => ({
          ...prev,
          email,
          emailVerified: true,
        }));
        if (user) {
          void storage
            .createAuditLog({
              adminUserId: user.id,
              adminEmail: user.email,
              action: 'security.email_changed',
              entityType: 'user',
              entityId: user.id,
              details: { newEmailMasked: maskEmailServer(email) },
            })
            .catch(() => undefined);
          const alert = buildSecurityAlertEmailContent({
            fullName: user.fullName,
            actionLabel: `تغییر ایمیل حساب به ${email}`,
          });
          void dispatchEmail({
            to: user.email,
            subject: alert.subject,
            html: alert.html,
            idempotencyKey: `change-email-${user.id}-${Date.now()}`,
            tags: [{ name: 'category', value: 'security_alert' }],
          });
        }
      }

      if (!user) {
        res.status(500).json({ error: 'خطا در به‌روزرسانی اطلاعات حساب کاربری.' });
        return;
      }

      const session = await authService.issueSessionToken(user.id);
      if (!session) {
        res.status(500).json({ error: 'خطا در ایجاد نشست کاربری.' });
        return;
      }

      if (normalizeRole(user.role) === 'admin') {
        void storage
          .createAuditLog({
            adminUserId: user.id,
            adminEmail: user.email,
            action: 'security.admin_login',
            entityType: 'user',
            entityId: user.id,
            details: { method: `otp:${purpose}` },
          })
          .catch(() => undefined);
      }

      setSessionCookie(req, res, session.token);
      const freshUser = (await authService.findUserByEmail(user.email)) || user;
      res.json({
        authenticated: true,
        user: toPublicUser(freshUser),
        sessionExpiresAt: session.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login-password', loginPasswordLimiter, async (req, res, next) => {
    try {
      const rawIdentifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();
      const password = String(req.body?.password || '');

      if (!rawIdentifier || !password) {
        res.status(400).json({ error: 'ایمیل (یا نام کاربری) و رمز عبور را به درستی وارد کنید.' });
        return;
      }

      const resolved = await resolveUserByEmailOrUsername(rawIdentifier);
      if (!resolved.byUsername && !isValidEmail(resolved.normalized)) {
        res.status(400).json({ error: 'ایمیل یا نام کاربری و رمز عبور را به درستی وارد کنید.' });
        return;
      }

      const lockKey = resolved.user?.id || resolved.normalized || rawIdentifier.toLowerCase();
      const lockStatus = authService.getLoginLockStatus(lockKey);
      if (lockStatus.locked) {
        res.status(429).json({
          error: `به‌دلیل تلاش‌های ناموفق مکرر، ورود به این حساب موقتاً قفل شده است. لطفاً ${Math.max(1, Math.ceil(lockStatus.retryAfterSeconds / 60))} دقیقه دیگر مجدداً تلاش کنید.`,
          retryAfterSeconds: lockStatus.retryAfterSeconds,
        });
        return;
      }

      const user = resolved.user;
      if (!user || !user.passwordHash) {
        authService.recordFailedPasswordLogin(lockKey);
        res.status(401).json({
          error:
            'ایمیل / نام کاربری یا رمز عبور اشتباه است. اگر با کد ایمیل ثبت‌نام کرده‌اید، از ورود با کد ایمیل استفاده کنید.',
        });
        return;
      }

      if (user.isBlocked || user.isActive === false) {
        res.status(403).json({
          error: 'حساب کاربری شما مسدود یا غیرفعال شده است. لطفاً با پشتیبانی تماس بگیرید.',
        });
        return;
      }

      if (!verifyPassword(password, user.passwordHash)) {
        const failState = authService.recordFailedPasswordLogin(lockKey);
        void storage
          .createAuditLog({
            adminUserId: user.id,
            adminEmail: user.email,
            action: failState.locked ? 'security.login_locked' : 'security.login_failed',
            entityType: 'user',
            entityId: user.id,
            details: { failures: failState.failures, ip: req.ip || '' },
          })
          .catch(() => undefined);
        if (failState.locked) {
          res.status(429).json({
            error: `تعداد تلاش‌های ناموفق به حد مجاز رسید و حساب به مدت ۱۵ دقیقه قفل شد.`,
            retryAfterSeconds: failState.retryAfterSeconds,
          });
          return;
        }
        res.status(401).json({ error: 'ایمیل / نام کاربری یا رمز عبور اشتباه است.' });
        return;
      }

      authService.clearFailedPasswordLogins(lockKey);

      if (user.twoFactorEnabled) {
        const otpResult = await issueAndSendOtpChallenge({
          email: user.email,
          purpose: 'login-2fa',
          recipientName: user.fullName,
          pendingUserId: user.id,
        });

        if (!otpResult.ok) {
          res.status(otpResult.statusCode).json({
            error: otpResult.error,
            ...(otpResult.retryAfterSeconds
              ? { retryAfterSeconds: otpResult.retryAfterSeconds }
              : {}),
          });
          return;
        }

        const twoFactorToken = authService.issueTwoFactorToken(user.id, user.email);
        res.json({
          authenticated: false,
          requires2FA: true,
          twoFactorToken,
          ...(resolved.byUsername ? {} : { email: user.email }),
          maskedEmail: maskEmailServer(user.email),
          provider: otpResult.provider,
          ...(otpResult.emailId ? { emailId: otpResult.emailId } : {}),
          ...(otpResult.previewCode ? { previewCode: otpResult.previewCode } : {}),
          cooldownSeconds: otpResult.cooldownSeconds,
          ...(otpResult.warning ? { warning: otpResult.warning } : {}),
          user: null,
        });
        return;
      }

      const session = await authService.issueSessionToken(user.id);
      if (!session) {
        res.status(500).json({ error: 'خطا در صدور نشست ورود.' });
        return;
      }

      if (normalizeRole(user.role) === 'admin') {
        void storage
          .createAuditLog({
            adminUserId: user.id,
            adminEmail: user.email,
            action: 'security.admin_login',
            entityType: 'user',
            entityId: user.id,
            details: { method: 'password', ip: req.ip || '' },
          })
          .catch(() => undefined);
      }

      setSessionCookie(req, res, session.token);
      const freshUser = (await authService.findUserByEmail(user.email)) || user;
      res.json({
        authenticated: true,
        requires2FA: false,
        user: toPublicUser(freshUser),
        sessionExpiresAt: session.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/verify-2fa', otpLimiter, async (req, res, next) => {
    try {
      const twoFactorToken = String(req.body?.twoFactorToken || '');
      const code = toEnglishDigits(String(req.body?.code || ''))
        .replace(/[\s\-_]/g, '')
        .trim();

      const pending2fa = authService.verifyTwoFactorToken(twoFactorToken);
      if (!pending2fa) {
        res.status(401).json({
          error: 'زمان تایید دومرحله‌ای به پایان رسیده است. لطفاً دوباره با رمز عبور وارد شوید.',
        });
        return;
      }

      if (!/^\d{6}$/.test(code)) {
        res.status(400).json({ error: 'کد تایید باید دقیقاً ۶ رقم باشد.' });
        return;
      }

      const verification = await authService.verifyOtpChallenge(pending2fa.email, 'login-2fa', code);
      if (!verification.ok) {
        res.status(400).json({ error: verification.messageFa });
        return;
      }

      const user = await authService.findUserById(pending2fa.userId);
      if (!user) {
        res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
        return;
      }
      if (user.isBlocked || user.isActive === false) {
        res.status(403).json({
          error: 'حساب کاربری شما مسدود یا غیرفعال شده است.',
        });
        return;
      }

      const session = await authService.issueSessionToken(user.id);
      if (!session) {
        res.status(500).json({ error: 'خطا در ایجاد نشست کاربری.' });
        return;
      }

      if (normalizeRole(user.role) === 'admin') {
        void storage
          .createAuditLog({
            adminUserId: user.id,
            adminEmail: user.email,
            action: 'security.admin_login',
            entityType: 'user',
            entityId: user.id,
            details: { method: '2fa', ip: req.ip || '' },
          })
          .catch(() => undefined);
      }

      setSessionCookie(req, res, session.token);
      const freshUser = (await authService.findUserById(user.id)) || user;
      res.json({
        authenticated: true,
        user: toPublicUser(freshUser),
        sessionExpiresAt: session.expiresAt,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/resend-2fa', otpLimiter, async (req, res, next) => {
    try {
      const twoFactorToken = String(req.body?.twoFactorToken || '');
      const pending2fa = authService.verifyTwoFactorToken(twoFactorToken);
      if (!pending2fa) {
        res.status(401).json({
          error: 'زمان تایید دومرحله‌ای به پایان رسیده است. لطفاً دوباره با رمز عبور وارد شوید.',
        });
        return;
      }

      const user = await authService.findUserById(pending2fa.userId);
      if (!user || !user.twoFactorEnabled) {
        res.status(400).json({ error: 'تایید دومرحله‌ای برای این حساب فعال نیست.' });
        return;
      }
      if (user.isBlocked || user.isActive === false) {
        res.status(403).json({ error: 'حساب کاربری شما مسدود یا غیرفعال شده است.' });
        return;
      }

      const otpResult = await issueAndSendOtpChallenge({
        email: user.email,
        purpose: 'login-2fa',
        recipientName: user.fullName,
        pendingUserId: user.id,
      });

      if (!otpResult.ok) {
        res.status(otpResult.statusCode).json({
          error: otpResult.error,
          ...(otpResult.retryAfterSeconds
            ? { retryAfterSeconds: otpResult.retryAfterSeconds }
            : {}),
        });
        return;
      }

      res.json({
        sent: true,
        provider: otpResult.provider,
        ...(otpResult.emailId ? { emailId: otpResult.emailId } : {}),
        ...(otpResult.previewCode ? { previewCode: otpResult.previewCode } : {}),
        cooldownSeconds: otpResult.cooldownSeconds,
        ...(otpResult.warning ? { warning: otpResult.warning } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const cookies = parseCookies(req.headers.cookie);
      const guestSid = verifyCartSessionCookie(cookies[CART_SESSION_COOKIE_NAME], sessionSecret);
      const allDevices = Boolean(req.body?.allDevices);
      if (auth) {
        cartReservations.releaseHolder(`user:${auth.user.id}`);
        await authService.revokeSession(auth.user.id, auth.sessionId, allDevices);
      }
      if (guestSid) {
        cartReservations.releaseHolder(`guest:${guestSid}`);
      }
      clearSessionCookie(req, res);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/google/url', moderateWriteLimiter, (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const creds = getGoogleOAuthCredentials(configEnv);
    if (!creds.configured) {
      res.status(503).json({
        error: 'ورود با حساب گوگل هنوز روی سرور پیکربندی نشده است.',
      });
      return;
    }

    const appOrigin = (() => {
      try {
        return new URL(getGoogleOAuthAppUrl(configEnv)).origin;
      } catch {
        return 'http://localhost:3000';
      }
    })();

    let openerOrigin = appOrigin;
    if (typeof req.headers.origin === 'string' && req.headers.origin.trim()) {
      try {
        openerOrigin = new URL(req.headers.origin.trim()).origin;
      } catch {
        openerOrigin = appOrigin;
      }
    } else if (typeof req.headers.referer === 'string' && req.headers.referer.trim()) {
      try {
        const refOrigin = new URL(req.headers.referer.trim()).origin;
        if (isOriginAllowed(refOrigin, corsCfg.allowedOrigins, isProd && !isAiStudioPreview, appOrigin)) {
          openerOrigin = refOrigin;
        }
      } catch {
        openerOrigin = appOrigin;
      }
    }

    const { state, nonce, codeChallenge } = createGoogleOAuthState(openerOrigin);
    const useSecureStateCookie =
      (isProd || isHttpsRequest(req)) && configEnv.ALLOW_INSECURE_COOKIE !== 'true';

    res.cookie(GOOGLE_OAUTH_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: useSecureStateCookie,
      sameSite: useSecureStateCookie ? 'none' : 'lax',
      path: '/auth/google/callback',
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: getGoogleOAuthRedirectUri(configEnv),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });

    res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(['/auth/google/callback', '/auth/google/callback/'], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const errorParam = typeof req.query.error === 'string' ? req.query.error : undefined;
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const cookies = parseCookies(req.headers.cookie);
    const stateNonce = cookies[GOOGLE_OAUTH_STATE_COOKIE_NAME];

    const useSecureStateCookie =
      (isProd || isHttpsRequest(req)) && configEnv.ALLOW_INSECURE_COOKIE !== 'true';
    res.clearCookie(GOOGLE_OAUTH_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: useSecureStateCookie,
      sameSite: useSecureStateCookie ? 'none' : 'lax',
      path: '/auth/google/callback',
    });

    const fallbackOrigin = (() => {
      try {
        return new URL(getGoogleOAuthAppUrl(configEnv)).origin;
      } catch {
        return 'http://localhost:3000';
      }
    })();

    const consumed = consumeGoogleOAuthState(state, stateNonce);
    const targetOrigin = consumed?.openerOrigin || fallbackOrigin;

    if (errorParam) {
      res.status(400).type('html').send(
        renderGoogleOAuthCallbackHtml({
          success: false,
          targetOrigin,
          errorMessage:
            errorParam === 'access_denied'
              ? 'ورود با حساب گوگل توسط شما لغو شد.'
              : 'احراز هویت با گوگل تکمیل نشد.',
        })
      );
      return;
    }

    if (!code || !consumed) {
      res.status(400).type('html').send(
        renderGoogleOAuthCallbackHtml({
          success: false,
          targetOrigin,
          errorMessage: 'نشست ورود گوگل منقضی یا نامعتبر است. لطفاً دوباره تلاش کنید.',
        })
      );
      return;
    }

    const creds = getGoogleOAuthCredentials(configEnv);
    if (!creds.configured) {
      res.status(500).type('html').send(
        renderGoogleOAuthCallbackHtml({
          success: false,
          targetOrigin,
          errorMessage: 'پیکربندی ورود با گوگل روی سرور کامل نیست.',
        })
      );
      return;
    }

    try {
      const exchangeFn = options.googleOAuthExchange || exchangeGoogleCodeForUser;
      const profile = await exchangeFn({
        code,
        codeVerifier: consumed.codeVerifier,
        redirectUri: getGoogleOAuthRedirectUri(configEnv),
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
      });

      const email = normalizeEmail(profile.email);
      if (!isValidEmail(email) || !profile.emailVerified) {
        res.status(400).type('html').send(
          renderGoogleOAuthCallbackHtml({
            success: false,
            targetOrigin,
            errorMessage: 'ایمیل حساب گوگل شما تایید نشده است و امکان ورود با آن وجود ندارد.',
          })
        );
        return;
      }

      const avatarCheck = validateAvatarUrlServer(profile.picture);
      const validAvatarUrl = avatarCheck.ok ? avatarCheck.value : undefined;

      let user = await authService.findUserByEmail(email);
      if (user) {
        if (user.isBlocked || user.isActive === false) {
          res.status(403).type('html').send(
            renderGoogleOAuthCallbackHtml({
              success: false,
              targetOrigin,
              errorMessage: 'حساب کاربری شما مسدود یا غیرفعال شده است.',
            })
          );
          return;
        }
        const updated = await authService.updateUserRecord(user.id, (prev) => ({
          ...prev,
          emailVerified: true,
          ...(prev.fullName.trim().length < 2 && profile.name
            ? { fullName: profile.name.slice(0, 80) }
            : {}),
          ...(!prev.avatarUrl && validAvatarUrl ? { avatarUrl: validAvatarUrl } : {}),
        }));
        if (updated) {
          user = updated;
        }
      } else {
        const displayName =
          profile.name && profile.name.trim().length >= 2
            ? profile.name.trim().slice(0, 80)
            : email.split('@')[0] || 'کاربر گوگل';

        user = await authService.createUserAccount({
          email,
          fullName: displayName,
          phone: '',
        });

        if (validAvatarUrl) {
          const withAvatar = await authService.updateUserRecord(user.id, (prev) => ({
            ...prev,
            avatarUrl: validAvatarUrl,
          }));
          if (withAvatar) {
            user = withAvatar;
          }
        }

        const welcome = buildWelcomeEmailContent({ fullName: user.fullName });
        void dispatchEmail({
          to: user.email,
          subject: welcome.subject,
          html: welcome.html,
          idempotencyKey: `welcome-${user.id}`,
          tags: [{ name: 'category', value: 'welcome' }],
        }).catch(() => undefined);
      }

      const session = await authService.issueSessionToken(user.id);
      if (!session) {
        res.status(500).type('html').send(
          renderGoogleOAuthCallbackHtml({
            success: false,
            targetOrigin,
            errorMessage: 'خطا در ایجاد نشست کاربری.',
          })
        );
        return;
      }

      if (normalizeRole(user.role) === 'admin') {
        void storage
          .createAuditLog({
            adminUserId: user.id,
            adminEmail: user.email,
            action: 'security.admin_login',
            entityType: 'user',
            entityId: user.id,
            details: { method: 'google_oauth', ip: req.ip || '' },
          })
          .catch(() => undefined);
      }

      setSessionCookie(req, res, session.token);
      res.status(200).type('html').send(
        renderGoogleOAuthCallbackHtml({
          success: true,
          targetOrigin,
        })
      );
    } catch (err) {
      console.error('Google OAuth callback error:', err);
      res.status(500).type('html').send(
        renderGoogleOAuthCallbackHtml({
          success: false,
          targetOrigin,
          errorMessage: 'خطا در برقراری ارتباط با سرویس احراز هویت گوگل.',
        })
      );
    }
  });

  app.patch('/api/auth/username', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const rawUsername = String(req.body?.username ?? '').trim();
      const check = validateUsernameServer(rawUsername);
      if (!check.valid) {
        res.status(400).json({ error: check.error || 'نام کاربری معتبر نیست.' });
        return;
      }

      if (currentUser.username === check.normalized) {
        res.json({ user: toPublicUser(currentUser) });
        return;
      }

      const conflict = await authService.findUserByUsername(check.normalized);
      if (conflict && conflict.id !== currentUser.id) {
        const suggestions = await buildAvailableUsernameSuggestions(check.normalized, currentUser.id);
        res.status(409).json({
          error: 'این نام کاربری قبلاً توسط کاربر دیگری انتخاب شده است.',
          suggestions,
        });
        return;
      }

      const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
        ...prev,
        username: check.normalized,
      }));

      if (!updated) {
        res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
        return;
      }

      const alert = buildSecurityAlertEmailContent({
        fullName: updated.fullName,
        actionLabel: `تغییر نام کاربری حساب به @${check.normalized}`,
      });
      void dispatchEmail({
        to: updated.email,
        subject: alert.subject,
        html: alert.html,
        idempotencyKey: `username-change-${updated.id}-${Date.now()}`,
        tags: [{ name: 'category', value: 'security_alert' }],
      });

      res.json({ user: toPublicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const fullName = String(req.body?.fullName ?? currentUser.fullName).trim();
      const phone = toEnglishDigits(String(req.body?.phone ?? currentUser.phone))
        .replace(/[\s-]/g, '')
        .trim();
      const nationalId = toEnglishDigits(
        String(req.body?.nationalId ?? currentUser.nationalId ?? '')
      )
        .replace(/[\s-]/g, '')
        .trim();
      const birthDate = String(req.body?.birthDate ?? currentUser.birthDate ?? '').trim();
      const newsletterOptIn =
        typeof req.body?.newsletterOptIn === 'boolean'
          ? req.body.newsletterOptIn
          : currentUser.newsletterOptIn;

      let nextUsername = currentUser.username;
      if (req.body?.username !== undefined) {
        const rawUsername = String(req.body.username ?? '').trim();
        if (!rawUsername) {
          nextUsername = undefined;
        } else {
          const check = validateUsernameServer(rawUsername);
          if (!check.valid) {
            res.status(400).json({ error: check.error || 'نام کاربری معتبر نیست.' });
            return;
          }
          if (check.normalized !== currentUser.username) {
            const conflict = await authService.findUserByUsername(check.normalized);
            if (conflict && conflict.id !== currentUser.id) {
              const suggestions = await buildAvailableUsernameSuggestions(check.normalized, currentUser.id);
              res.status(409).json({
                error: 'این نام کاربری قبلاً انتخاب شده است.',
                suggestions,
              });
              return;
            }
          }
          nextUsername = check.normalized;
        }
      }

      let nextAvatarUrl = currentUser.avatarUrl;
      if (req.body?.avatarUrl !== undefined) {
        const avatarCheck = validateAvatarUrlServer(req.body.avatarUrl);
        if (!avatarCheck.ok) {
          res.status(400).json({ error: avatarCheck.error });
          return;
        }
        nextAvatarUrl = avatarCheck.value;
      }

      if (fullName.length < 3) {
        res.status(400).json({ error: 'نام و نام خانوادگی باید حداقل ۳ حرف باشد.' });
        return;
      }
      if (phone && !/^09\d{9}$/.test(phone)) {
        res.status(400).json({ error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.' });
        return;
      }

      const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
        ...prev,
        username: nextUsername,
        fullName,
        phone,
        avatarUrl: nextAvatarUrl,
        nationalId: nationalId || undefined,
        birthDate: birthDate || undefined,
        newsletterOptIn,
      }));

      if (!updated) {
        res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
        return;
      }

      res.json({ user: toPublicUser(updated) });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/auth/account', accountSensitiveWriteLimiter, requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const currentPassword = String(req.body?.currentPassword || '');
      if (currentUser.passwordHash && !verifyPassword(currentPassword, currentUser.passwordHash)) {
        res.status(400).json({ error: 'برای حذف حساب کاربری، وارد کردن رمز عبور صحیح الزامی است.' });
        return;
      }
      void storage
        .createAuditLog({
          adminUserId: currentUser.id,
          adminEmail: currentUser.email,
          action: 'security.account_deleted',
          entityType: 'user',
          entityId: currentUser.id,
          details: {},
        })
        .catch(() => undefined);
      await authService.deleteUserAccount(currentUser.id);
      clearSessionCookie(req, res);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/auth/change-password',
    accountSensitiveWriteLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const currentUser = req.authUser!;
        const currentPassword = String(req.body?.currentPassword || '');
        const newPassword = String(req.body?.newPassword || '');

        if (currentUser.passwordHash && !verifyPassword(currentPassword, currentUser.passwordHash)) {
          res.status(400).json({ error: 'رمز عبور فعلی نادرست است.' });
          return;
        }
        if (!isValidPasswordPolicy(newPassword)) {
          res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۸ کاراکتر و شامل حرف و عدد باشد.' });
          return;
        }

        const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
          ...prev,
          passwordHash: hashPassword(newPassword),
        }));

        if (!updated) {
          res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
          return;
        }

        await authService.revokeOtherSessions(updated.id, req.authSessionId || '');
        void storage
          .createAuditLog({
            adminUserId: updated.id,
            adminEmail: updated.email,
            action: 'security.password_changed',
            entityType: 'user',
            entityId: updated.id,
            details: { revokedOtherSessions: true },
          })
          .catch(() => undefined);

        const alert = buildSecurityAlertEmailContent({
          fullName: updated.fullName,
          actionLabel: currentUser.passwordHash ? 'تغییر رمز عبور' : 'تنظیم رمز عبور حساب',
        });
        void dispatchEmail({
          to: updated.email,
          subject: alert.subject,
          html: alert.html,
          idempotencyKey: `pw-change-${updated.id}-${Date.now()}`,
          tags: [{ name: 'category', value: 'security_alert' }],
        });

        res.json({ user: toPublicUser(updated) });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/auth/two-factor',
    moderateWriteLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const currentUser = req.authUser!;
        const enabled = Boolean(req.body?.enabled);
        const currentPassword = String(req.body?.currentPassword || '');

        if (enabled && !currentUser.passwordHash) {
          res.status(400).json({
            error:
              'برای فعال‌سازی تایید دومرحله‌ای (2FA)، ابتدا باید از بخش بالا یک رمز عبور برای حساب خود تنظیم کنید.',
          });
          return;
        }

        if (currentUser.passwordHash && !verifyPassword(currentPassword, currentUser.passwordHash)) {
          res.status(400).json({ error: 'رمز عبور فعلی نادرست است.' });
          return;
        }

        const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
          ...prev,
          twoFactorEnabled: enabled,
        }));

        if (!updated) {
          res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
          return;
        }

        void storage
          .createAuditLog({
            adminUserId: updated.id,
            adminEmail: updated.email,
            action: 'security.2fa_toggled',
            entityType: 'user',
            entityId: updated.id,
            details: { enabled },
          })
          .catch(() => undefined);

        const alert = buildSecurityAlertEmailContent({
          fullName: updated.fullName,
          actionLabel: enabled
            ? 'فعال‌سازی تایید دومرحله‌ای (2FA)'
            : 'غیرفعال‌سازی تایید دومرحله‌ای (2FA)',
        });
        void dispatchEmail({
          to: updated.email,
          subject: alert.subject,
          html: alert.html,
          idempotencyKey: `2fa-toggle-${updated.id}-${Date.now()}`,
          tags: [{ name: 'category', value: 'security_alert' }],
        });

        res.json({ user: toPublicUser(updated) });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post('/api/auth/addresses', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const label = String(req.body?.label || '').trim();
      const receiverName = String(req.body?.receiverName || '').trim();
      const phone = toEnglishDigits(String(req.body?.phone || ''))
        .replace(/[\s-]/g, '')
        .trim();
      const city = String(req.body?.city || '').trim();
      const address = String(req.body?.address || '').trim();
      const postalCode = toEnglishDigits(String(req.body?.postalCode || ''))
        .replace(/[\s-]/g, '')
        .trim();
      const setAsDefault = Boolean(req.body?.isDefault);

      if (
        label.length < 2 ||
        receiverName.length < 3 ||
        !/^09\d{9}$/.test(phone) ||
        city.length < 2 ||
        address.length < 10 ||
        !/^\d{10}$/.test(postalCode)
      ) {
        res.status(400).json({ error: 'لطفاً تمام فیلدهای آدرس را به‌صورت صحیح تکمیل کنید.' });
        return;
      }

      const newAddr: StoredAddress = {
        id: crypto.randomUUID(),
        label,
        receiverName,
        phone,
        city,
        address,
        postalCode,
        isDefault: setAsDefault || currentUser.addresses.length === 0,
      };

      const updated = await authService.updateUserRecord(currentUser.id, (prev) => {
        const list = newAddr.isDefault
          ? prev.addresses.map((a) => ({ ...a, isDefault: false }))
          : prev.addresses;
        return {
          ...prev,
          addresses: [newAddr, ...list],
        };
      });

      res.json({ user: toPublicUser(updated!) });
    } catch (err) {
      next(err);
    }
  });

  app.put(
    '/api/auth/addresses/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const currentUser = req.authUser!;
        const addrId = String(req.params.id);
        const label = String(req.body?.label || '').trim();
        const receiverName = String(req.body?.receiverName || '').trim();
        const phone = toEnglishDigits(String(req.body?.phone || ''))
          .replace(/[\s-]/g, '')
          .trim();
        const city = String(req.body?.city || '').trim();
        const address = String(req.body?.address || '').trim();
        const postalCode = toEnglishDigits(String(req.body?.postalCode || ''))
          .replace(/[\s-]/g, '')
          .trim();
        const setAsDefault = Boolean(req.body?.isDefault);

        if (
          label.length < 2 ||
          receiverName.length < 3 ||
          !/^09\d{9}$/.test(phone) ||
          city.length < 2 ||
          address.length < 10 ||
          !/^\d{10}$/.test(postalCode)
        ) {
          res.status(400).json({ error: 'اطلاعات ویرایش آدرس معتبر نیست.' });
          return;
        }

        const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
          ...prev,
          addresses: prev.addresses.map((item) => {
            if (item.id === addrId) {
              return {
                ...item,
                label,
                receiverName,
                phone,
                city,
                address,
                postalCode,
                isDefault: setAsDefault ? true : item.isDefault,
              };
            }
            return setAsDefault ? { ...item, isDefault: false } : item;
          }),
        }));

        res.json({ user: toPublicUser(updated!) });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    '/api/auth/addresses/:id/default',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const currentUser = req.authUser!;
        const addrId = String(req.params.id);
        const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
          ...prev,
          addresses: prev.addresses.map((a) => ({ ...a, isDefault: a.id === addrId })),
        }));
        res.json({ user: toPublicUser(updated!) });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    '/api/auth/addresses/:id',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const currentUser = req.authUser!;
        const addrId = String(req.params.id);
        const updated = await authService.updateUserRecord(currentUser.id, (prev) => {
          const remaining = prev.addresses.filter((a) => a.id !== addrId);
          if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
            remaining[0] = { ...remaining[0], isDefault: true };
          }
          return {
            ...prev,
            addresses: remaining,
          };
        });
        res.json({ user: toPublicUser(updated!) });
      } catch (err) {
        next(err);
      }
    }
  );

  app.put('/api/auth/wishlist', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const rawList = Array.isArray(req.body?.wishlist) ? (req.body.wishlist as unknown[]) : null;
      if (!rawList) {
        res.status(400).json({ error: 'لیست علاقه‌مندی‌ها باید به‌صورت آرایه ارسال شود.' });
        return;
      }

      const cleaned: string[] = Array.from(
        new Set<string>(rawList.map((item) => String(item ?? '').trim()).filter(Boolean))
      ).slice(0, 100);

      const updated = await authService.updateUserRecord(currentUser.id, (prev) => ({
        ...prev,
        wishlist: cleaned,
      }));

      if (!updated) {
        res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
        return;
      }

      res.json({ user: toPublicUser(updated), wishlist: updated.wishlist });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/wishlist/toggle', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const productId = String(req.body?.productId || '').trim();
      if (!productId || productId.length > 120) {
        res.status(400).json({ error: 'شناسه محصول معتبر نیست.' });
        return;
      }

      let added = false;
      const updated = await authService.updateUserRecord(currentUser.id, (prev) => {
        const exists = prev.wishlist.includes(productId);
        added = !exists;
        const nextWishlist = exists
          ? prev.wishlist.filter((id) => id !== productId)
          : [...prev.wishlist, productId].slice(0, 100);
        return {
          ...prev,
          wishlist: nextWishlist,
        };
      });

      if (!updated) {
        res.status(404).json({ error: 'حساب کاربری یافت نشد.' });
        return;
      }

      res.json({
        user: toPublicUser(updated),
        wishlist: updated.wishlist,
        added,
      });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // Authenticated User Cart Persistence & Merge APIs
  // ============================================================================
  function sanitizeIncomingCartItems(rawList: unknown[]): StoredCartItemRecord[] {
    const out: StoredCartItemRecord[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const productId = String(item.productId || item.slug || '').trim();
      if (!productId || productId.length > 120) continue;
      const colorName = String(item.colorName || item.color || 'مشکی').trim() || 'مشکی';
      const colorHex = String(item.colorHex || '#1e293b').trim() || '#1e293b';
      const storageLabel = String(item.storageLabel || item.storage || '۲۵۶ گیگابایت').trim() || '۲۵۶ گیگابایت';
      const warranty = String(item.warranty || '۱۸ ماهه امیر سرویس').trim() || '۱۸ ماهه امیر سرویس';
      const variantId = item.variantId ? String(item.variantId).trim() : null;
      const sku = item.sku ? String(item.sku).trim() : null;
      const key =
        String(item.key || item.itemKey || '').trim() ||
        `${productId}__${variantId || colorName}__${storageLabel}__${warranty}`;
      const qty = Math.min(20, Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? 1) || 1)));
      out.push({
        key,
        productId,
        variantId,
        sku,
        colorName,
        colorHex,
        storageLabel,
        warranty,
        qty,
      });
    }
    return out.slice(0, 50);
  }

  async function hydrateStoredCartItems(
    records: StoredCartItemRecord[],
    holderKey?: string | null
  ): Promise<StoredOrderItem[]> {
    if (records.length === 0) return [];
    const catalogProducts = await storage.listProducts().catch(() => []);
    const byIdOrSlug = new Map<string, (typeof catalogProducts)[number]>();
    for (const p of catalogProducts) {
      byIdOrSlug.set(p.id, p);
      byIdOrSlug.set(p.slug, p);
    }

    const hydrated: StoredOrderItem[] = [];
    const variantsCache = new Map<string, Awaited<ReturnType<typeof storage.listProductVariants>>>();

    for (const rec of records) {
      const product = byIdOrSlug.get(rec.productId);
      if (!product) continue;

      let variants = variantsCache.get(product.id);
      if (!variants) {
        variants = await storage.listProductVariants(product.id, false).catch(() => []);
        variantsCache.set(product.id, variants);
      }

      const matchedVariant =
        (rec.variantId
          ? variants.find((v) => v.id === rec.variantId)
          : undefined) ||
        (rec.sku
          ? variants.find((v) => v.sku.toLowerCase() === rec.sku!.toLowerCase())
          : undefined);

      const storageMatch =
        product.storageOptions.find((s) => s.label === rec.storageLabel) ||
        product.storageOptions[0];
      const storageDelta = matchedVariant ? 0 : storageMatch?.priceDelta || 0;
      const baseUnitPrice = (matchedVariant ? matchedVariant.priceToman : product.price) + storageDelta;
      const baseOriginalPrice = matchedVariant
        ? matchedVariant.originalPriceToman || matchedVariant.priceToman
        : (product.originalPrice || product.price) + storageDelta;

      const unitPrice = baseUnitPrice;
      const originalUnitPrice = Math.max(unitPrice, baseOriginalPrice);
      const cleanWarranty =
        (rec.warranty || '')
          .replace(/\s*\+\s*بیمه حوادث و شکستگی Amir Care\+/g, '')
          .replace(/\s*\+\s*Amir Care\+/g, '')
          .trim() ||
        matchedVariant?.warrantyName ||
        product.warranty;

      const prodProj = cartReservations.getProductProjection(product, holderKey);
      let stockCount = prodProj.holderMaxStock;
      if (matchedVariant && typeof matchedVariant.availableStock === 'number') {
        const varReservedByOthers = cartReservations.getReservedQtyForVariant(
          matchedVariant.id,
          holderKey
        );
        const varMax = Math.max(0, matchedVariant.availableStock - varReservedByOthers);
        stockCount = Math.min(prodProj.holderMaxStock, varMax);
      }

      hydrated.push({
        key: rec.key,
        productId: product.id,
        ...(matchedVariant
          ? {
              variantId: matchedVariant.id,
              sku: matchedVariant.sku,
              partNumber: matchedVariant.partNumber || undefined,
              simType: matchedVariant.simType || undefined,
            }
          : rec.variantId || rec.sku
          ? {
              ...(rec.variantId ? { variantId: rec.variantId } : {}),
              ...(rec.sku ? { sku: rec.sku } : {}),
            }
          : {}),
        slug: product.slug,
        nameFa: product.nameFa,
        brand: product.brand,
        image: product.image,
        colorName: matchedVariant?.colorNameFa || rec.colorName || product.colorLabel,
        colorHex: matchedVariant?.colorHex || rec.colorHex || '#1e293b',
        storageLabel: matchedVariant?.storage || rec.storageLabel || product.storageOptions[0]?.label || '',
        warranty: cleanWarranty,
        unitPrice,
        originalUnitPrice,
        qty: rec.qty,
        stockCount,
      });
    }
    return hydrated;
  }

  async function loadProductsAndVariantsMap(productIds?: Set<string>) {
    const productsList = await storage.listProducts().catch(() => []);
    const variantsMap = new Map<string, ProductVariantDTO[]>();
    const targetProducts = productIds
      ? productsList.filter((p) => productIds.has(p.id) || productIds.has(p.slug))
      : productsList;
    await Promise.all(
      targetProducts.map(async (p) => {
        const vars = await storage.listProductVariants(p.id, false).catch(() => []);
        if (vars.length > 0) {
          variantsMap.set(p.id, vars);
        }
      })
    );
    return { productsList, variantsMap };
  }

  function applyAcceptedQuantities(
    sanitized: StoredCartItemRecord[],
    accepted: Array<{ key: string; qty: number }>
  ): StoredCartItemRecord[] {
    const qtyByKey = new Map(accepted.map((a) => [a.key, a.qty]));
    return sanitized
      .filter((item) => (qtyByKey.get(item.key) || 0) > 0)
      .map((item) => ({
        ...item,
        qty: qtyByKey.get(item.key)!,
      }));
  }

  app.post('/api/cart/sync', async (req, res, next) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : null;
      if (!rawItems) {
        res.status(400).json({ error: 'لیست اقلام سبد خرید باید به‌صورت آرایه ارسال شود.' });
        return;
      }
      const strict = req.body?.strict !== false;
      const sanitized = sanitizeIncomingCartItems(rawItems);
      const holder = await resolveCartHolder(req, res, true);
      const holderKey = holder.holderKey!;

      const result = await cartReservations.runExclusive(async () => {
        const refIds = new Set(sanitized.map((i) => i.productId));
        const { productsList, variantsMap } = await loadProductsAndVariantsMap(refIds);
        const syncRes = cartReservations.syncHolderReservations({
          holderKey,
          items: sanitized.map((i) => ({
            key: i.key,
            productId: i.productId,
            variantId: i.variantId,
            sku: i.sku,
            qty: i.qty,
          })),
          products: productsList,
          variantsByProduct: variantsMap,
          strict,
        });

        if (!syncRes.ok) {
          const existingStored = holder.userId
            ? await authService.getUserCart(holder.userId)
            : [];
          const currentMap = new Map(syncRes.currentItems.map((c) => [c.key, c]));
          const fallbackRecords: StoredCartItemRecord[] =
            existingStored.length > 0
              ? existingStored
              : syncRes.currentItems.map((c) => {
                  const fromReq = sanitized.find((s) => s.key === c.key);
                  return {
                    key: c.key,
                    productId: c.productId,
                    variantId: c.variantId,
                    sku: c.sku,
                    colorName: fromReq?.colorName || 'مشکی',
                    colorHex: fromReq?.colorHex || '#1e293b',
                    storageLabel: fromReq?.storageLabel || '۲۵۶ گیگابایت',
                    warranty: fromReq?.warranty || '۱۸ ماهه',
                    qty: currentMap.get(c.key)?.qty || c.qty,
                  };
                });
          const hydratedCurrent = await hydrateStoredCartItems(fallbackRecords, holderKey);
          return {
            ok: false as const,
            statusCode: syncRes.statusCode,
            error: syncRes.error,
            items: hydratedCurrent,
          };
        }

        const nextRecords = applyAcceptedQuantities(sanitized, syncRes.items);
        if (holder.userId) {
          await authService.replaceUserCart(holder.userId, nextRecords);
        }
        const hydrated = await hydrateStoredCartItems(nextRecords, holderKey);
        return {
          ok: true as const,
          items: hydrated,
          expiresAt: syncRes.expiresAt,
        };
      });

      if (!result.ok) {
        res.status(result.statusCode).json({ error: result.error, items: result.items });
        return;
      }
      res.json({ items: result.items, expiresAt: result.expiresAt });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/cart', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const holderKey = `user:${currentUser.id}`;
      const items = await cartReservations.runExclusive(async () => {
        const stored = await authService.getUserCart(currentUser.id);
        if (stored.length > 0) {
          const refIds = new Set(stored.map((i) => i.productId));
          const { productsList, variantsMap } = await loadProductsAndVariantsMap(refIds);
          const syncRes = cartReservations.syncHolderReservations({
            holderKey,
            items: stored.map((i) => ({
              key: i.key,
              productId: i.productId,
              variantId: i.variantId,
              sku: i.sku,
              qty: i.qty,
            })),
            products: productsList,
            variantsByProduct: variantsMap,
            strict: false,
          });
          if (syncRes.ok) {
            const adjusted = applyAcceptedQuantities(stored, syncRes.items);
            if (adjusted.length !== stored.length) {
              await authService.replaceUserCart(currentUser.id, adjusted);
            }
            return hydrateStoredCartItems(adjusted, holderKey);
          }
        }
        return hydrateStoredCartItems(stored, holderKey);
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/auth/cart', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const holderKey = `user:${currentUser.id}`;
      const rawItems = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : null;
      if (!rawItems) {
        res.status(400).json({ error: 'لیست اقلام سبد خرید باید به‌صورت آرایه ارسال شود.' });
        return;
      }
      const strict = Boolean(req.body?.strict);
      const sanitized = sanitizeIncomingCartItems(rawItems);
      const outcome = await cartReservations.runExclusive(async () => {
        const refIds = new Set(sanitized.map((i) => i.productId));
        const { productsList, variantsMap } = await loadProductsAndVariantsMap(refIds);
        const syncRes = cartReservations.syncHolderReservations({
          holderKey,
          items: sanitized.map((i) => ({
            key: i.key,
            productId: i.productId,
            variantId: i.variantId,
            sku: i.sku,
            qty: i.qty,
          })),
          products: productsList,
          variantsByProduct: variantsMap,
          strict,
        });
        if (!syncRes.ok) {
          const prevStored = await authService.getUserCart(currentUser.id);
          return {
            ok: false as const,
            statusCode: syncRes.statusCode,
            error: syncRes.error,
            items: await hydrateStoredCartItems(prevStored, holderKey),
          };
        }
        const adjusted = applyAcceptedQuantities(sanitized, syncRes.items);
        const saved = await authService.replaceUserCart(currentUser.id, adjusted);
        return {
          ok: true as const,
          items: await hydrateStoredCartItems(saved, holderKey),
        };
      });

      if (!outcome.ok) {
        res.status(outcome.statusCode).json({ error: outcome.error, items: outcome.items });
        return;
      }
      res.json({ items: outcome.items });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/cart/merge', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const holderKey = `user:${currentUser.id}`;
      const cookies = parseCookies(req.headers.cookie);
      const guestSid = verifyCartSessionCookie(cookies[CART_SESSION_COOKIE_NAME], sessionSecret);
      const guestHolderKey = guestSid ? `guest:${guestSid}` : null;

      const rawItems = Array.isArray(req.body?.items) ? (req.body.items as unknown[]) : null;
      if (!rawItems) {
        res.status(400).json({ error: 'لیست اقلام سبد خرید باید به‌صورت آرایه ارسال شود.' });
        return;
      }
      const sanitized = sanitizeIncomingCartItems(rawItems);
      const items = await cartReservations.runExclusive(async () => {
        if (guestHolderKey) {
          cartReservations.transferHolder(guestHolderKey, holderKey);
        }
        const merged = await authService.mergeUserCart(currentUser.id, sanitized);
        const refIds = new Set(merged.map((i) => i.productId));
        const { productsList, variantsMap } = await loadProductsAndVariantsMap(refIds);
        const syncRes = cartReservations.syncHolderReservations({
          holderKey,
          items: merged.map((i) => ({
            key: i.key,
            productId: i.productId,
            variantId: i.variantId,
            sku: i.sku,
            qty: i.qty,
          })),
          products: productsList,
          variantsByProduct: variantsMap,
          strict: false,
        });
        const adjusted = syncRes.ok ? applyAcceptedQuantities(merged, syncRes.items) : merged;
        if (adjusted.length !== merged.length || adjusted.some((a, i) => a.qty !== merged[i]?.qty)) {
          await authService.replaceUserCart(currentUser.id, adjusted);
        }
        return hydrateStoredCartItems(adjusted, holderKey);
      });
      res.json({ items });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // Storefront Public Catalog, Reviews, Coupons, Config, Support & Newsletter APIs
  // ============================================================================
  const enablePublicTtlCache = storage.mode === 'supabase' && env.NODE_ENV !== 'test';
  const publicCacheEntries = new Map<string, { value: unknown; expiresAt: number }>();
  const publicCacheInFlight = new Map<string, Promise<unknown>>();
  const publicMetaCacheHeader =
    env.NODE_ENV === 'test' ? 'no-cache' : 'public, max-age=30, stale-while-revalidate=60';

  function invalidatePublicReadCache(prefix?: string): void {
    if (!prefix) {
      publicCacheEntries.clear();
      return;
    }
    for (const key of publicCacheEntries.keys()) {
      if (key.startsWith(prefix)) {
        publicCacheEntries.delete(key);
      }
    }
  }

  async function readThroughPublicCache<T>(
    key: string,
    ttlMs: number,
    loader: () => Promise<T>
  ): Promise<T> {
    if (enablePublicTtlCache) {
      const cached = publicCacheEntries.get(key);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value as T;
      }
    }
    const existingFlight = publicCacheInFlight.get(key);
    if (existingFlight) {
      return (await existingFlight) as T;
    }
    const flight = loader()
      .then((value) => {
        if (enablePublicTtlCache) {
          publicCacheEntries.set(key, { value, expiresAt: Date.now() + ttlMs });
        }
        return value;
      })
      .finally(() => {
        publicCacheInFlight.delete(key);
      });
    publicCacheInFlight.set(key, flight);
    return (await flight) as T;
  }

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    if (
      method !== 'GET' &&
      method !== 'HEAD' &&
      method !== 'OPTIONS' &&
      (req.path.startsWith('/admin') ||
        req.path.startsWith('/orders') ||
        req.path.startsWith('/products') ||
        req.path.startsWith('/store'))
    ) {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          invalidatePublicReadCache();
        }
      });
    }
    next();
  });

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'نشانی تصویر نامعتبر است.' });
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'نشانی تصویر نامعتبر است.' });
      return;
    }
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.toLowerCase() !== 'dkstatics-public.digikala.com'
    ) {
      res.status(403).json({ error: 'دامنه تصویر مجاز نیست.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const upstream = await fetch(parsed.toString(), {
        signal: controller.signal,
        headers: {
          Accept: 'image/webp,image/avif,image/png,image/jpeg,image/*;q=0.8',
          'User-Agent': 'Mozilla/5.0 (compatible; AmirMobileStore/1.0)',
        },
      });
      const contentType = String(upstream.headers.get('content-type') || '').toLowerCase();
      if (!upstream.ok || !contentType.startsWith('image/')) {
        res.status(404).json({ error: 'تصویر از سرور مبدا در دسترس نیست.' });
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 5 * 1024 * 1024) {
        res.status(502).json({ error: 'اندازه تصویر خارج از محدوده مجاز است.' });
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(504).json({ error: 'خطا در دریافت تصویر از سرور مبدا.' });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/categories', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const categories = await readThroughPublicCache('categories:active', 30_000, () =>
        storage.listCategories(false).catch(() => [...CATEGORY_ITEMS])
      );
      res.json({ categories });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/brands', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const brands = await readThroughPublicCache('brands:public', 30_000, async () => {
        const [storedBrands, products] = await Promise.all([
          storage.listBrands().catch(() => [...DEFAULT_DEV_BRANDS]),
          storage.listProducts({}).catch(() => []),
        ]);
        const seen = new Map<string, (typeof DEFAULT_DEV_BRANDS)[number]>();
        for (const b of storedBrands) {
          if (b.isActive !== false) {
            seen.set(b.name.toLowerCase(), b);
          }
        }
        for (const p of products) {
          const name = String(p.brand || '').trim();
          if (name && !seen.has(name.toLowerCase())) {
            seen.set(name.toLowerCase(), {
              id: name.toLowerCase().replace(/\s+/g, '-'),
              name,
              isActive: true,
            });
          }
        }
        return [...seen.values()];
      });
      res.json({ brands });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/store/config', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const payload = await readThroughPublicCache('store:config', 30_000, async () => {
        const [coupons, settings] = await Promise.all([
          storage.listActiveCoupons(),
          storage.getStoreSettings(),
        ]);
        const publicCoupons = coupons.map(({ allowedUserIds: _omit, ...rest }) => rest);
        return { coupons: publicCoupons, settings: toPublicStoreSettingsServer(settings) };
      });
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/seo/vitals', async (req, res) => {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim().toUpperCase();
      if (!['LCP', 'INP', 'CLS', 'FCP', 'TTFB'].includes(name)) {
        res.status(400).json({ error: 'نام شاخص Core Web Vitals معتبر نیست.' });
        return;
      }
      const value = Number(body.value);
      if (!Number.isFinite(value) || value < 0 || value > 120_000) {
        res.status(400).json({ error: 'مقدار شاخص نامعتبر است.' });
        return;
      }
      const rawRating = String(body.rating || '').trim();
      const rating =
        rawRating === 'good' || rawRating === 'needs-improvement' || rawRating === 'poor'
          ? rawRating
          : 'good';
      const pathStr = String(body.path || '/').trim().slice(0, 200) || '/';
      const deviceType = body.deviceType === 'mobile' ? 'mobile' : 'desktop';

      const recorded = await storage.recordWebVital({
        name: name as 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB',
        value,
        rating,
        path: pathStr,
        deviceType,
      });
      res.status(202).json({ ok: true, id: recorded.id });
    } catch {
      res.status(202).json({ ok: false });
    }
  });

  app.get('/api/home-slides', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const slides = await readThroughPublicCache('home:slides', 30_000, async () => {
        const allSlides = await storage.listHomeSlides();
        return allSlides
          .filter((s) => s.isActive !== false)
          .sort((a, b) => a.sortOrder - b.sortOrder);
      });
      res.json({ slides });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/products', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-cache');
      const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined;
      const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined;
      const categoryParam = typeof req.query.category === 'string' ? req.query.category : undefined;
      const categories =
        categoryParam && categoryParam !== 'all' && categoryParam !== 'offers'
          ? await readThroughPublicCache('categories:all', 30_000, () =>
              storage.listCategories(true).catch(() => [...CATEGORY_ITEMS])
            )
          : undefined;

      const attributeFilters: Record<string, string> = {};
      for (const [k, v] of Object.entries(req.query)) {
        if (k.startsWith('attr_') && typeof v === 'string' && v.trim()) {
          attributeFilters[k.slice(5)] = v.trim();
        }
      }

      const { allAttributes, rawProducts } = await readThroughPublicCache(
        'products:catalog_base',
        15_000,
        async () => {
          const attrs = await storage
            .listAttributes()
            .catch(() => [...DEFAULT_DEV_ATTRIBUTES]);
          const prods = await storage.listProducts({
            includeAttributes: true,
            allAttributes: attrs,
          });
          return { allAttributes: attrs, rawProducts: prods };
        }
      );
      const holder = await resolveCartHolder(req);
      const allProducts = cartReservations.projectProductsForStorefront(
        rawProducts,
        holder.holderKey
      );

      const queryParams: ProductQueryParams = {
        category: categoryParam,
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        brand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
        inStock: req.query.inStock === 'true',
        discounted: req.query.discounted === 'true',
        express: req.query.express === 'true',
        minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
        maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
        storage: typeof req.query.storage === 'string' && req.query.storage.trim() ? req.query.storage.trim() : undefined,
        ram: typeof req.query.ram === 'string' && req.query.ram.trim() ? req.query.ram.trim() : undefined,
        colorId: typeof req.query.colorId === 'string' && req.query.colorId.trim() ? req.query.colorId.trim() : undefined,
        attributes: Object.keys(attributeFilters).length > 0 ? attributeFilters : undefined,
        sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
        categories,
      };

      const matchingProducts = filterAndSortProducts(allProducts, queryParams);

      const includeEditorial = req.query.includeEditorial === 'true';
      const includeAttributes = req.query.includeAttributes === 'true';
      const serializeProductForList = <T extends { editorialReview?: string; attributeValues?: unknown }>(item: T) => {
        const next: Record<string, unknown> = { ...item };
        if (!includeEditorial) {
          delete next.editorialReview;
        }
        if (!includeAttributes) {
          delete next.attributeValues;
        }
        return next;
      };

      const facets = buildCatalogFacetsServer(matchingProducts, {
        allProducts,
        query: queryParams,
        attributes: allAttributes,
      });
      const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
      if (!hasPagination) {
        res.json({
          products: matchingProducts.map(serializeProductForList),
          total: matchingProducts.length,
          facets,
        });
        return;
      }

      const limit = Math.min(60, Math.max(1, Math.floor(Number(req.query.limit || 12))));
      const total = matchingProducts.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const requestedPage = Math.max(1, Math.floor(Number(req.query.page || 1)));
      const page = Math.min(requestedPage, totalPages);
      const offset = (page - 1) * limit;
      const pagedProducts = matchingProducts.slice(offset, offset + limit).map(serializeProductForList);

      res.json({
        products: pagedProducts,
        total,
        page,
        limit,
        totalPages,
        facets,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/warranties', async (_req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const warranties = await readThroughPublicCache('warranties:active', 30_000, () =>
        storage.listWarranties(false)
      );
      res.json({ warranties });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/attributes', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', publicMetaCacheHeader);
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const cacheKey = `attributes:${category || 'all'}`;
      const attributes = await readThroughPublicCache(cacheKey, 30_000, () =>
        storage.listAttributes(category)
      );
      res.json({ attributes });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/products/:slug', async (req, res, next) => {
    try {
      res.setHeader('Cache-Control', 'no-cache');
      const slug = String(req.params.slug || '').trim();
      const product = await storage.findProductByIdOrSlug(slug);
      if (!product) {
        res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
        return;
      }
      const [reviews, rawVariants, rawAttributeValues, allAttributes, holder] = await Promise.all([
        storage.listProductReviews(product.id),
        storage.listProductVariants(product.id, false).catch(() => []),
        storage.listProductAttributes(product.id).catch(() => []),
        storage.listAttributes(product.category).catch(() => [...DEFAULT_DEV_ATTRIBUTES]),
        resolveCartHolder(req),
      ]);
      const attributeValues =
        rawAttributeValues.length > 0
          ? rawAttributeValues
          : deriveProductAttributeValues(product, allAttributes);
      const [projectedProduct] = cartReservations.projectProductsForStorefront(
        [
          {
            ...product,
            variants: rawVariants.map(stripPrivateVariantFields),
          },
        ],
        holder.holderKey
      );
      const enrichedProduct = {
        ...projectedProduct,
        attributeValues,
      };
      res.json({ product: enrichedProduct, reviews });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/coupons/validate', moderateWriteLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const code = String(req.body?.code || '').trim();
      const subtotal = Number(req.body?.subtotal || 0);
      const customerPhone = req.body?.phone ? normalizePhone(req.body.phone) : auth?.user.phone;
      const coupons = await storage.listActiveCoupons();
      const cleanUpper = code.toUpperCase();
      const matchedCoupon = cleanUpper
        ? coupons.find((c) => c.code.toUpperCase() === cleanUpper)
        : undefined;
      const [redemptions, hasPriorOrders] = await Promise.all([
        cleanUpper
          ? storage.getCouponRedemptionCount(cleanUpper, {
              userId: auth?.user.id ?? null,
              customerPhone,
            })
          : Promise.resolve(0),
        matchedCoupon?.firstPurchaseOnly
          ? storage.hasCustomerPriorOrder({
              userId: auth?.user.id ?? null,
              customerPhone,
            })
          : Promise.resolve(false),
      ]);
      const evaluation = evaluateCouponServer(code, subtotal, coupons, {
        now: new Date(),
        userId: auth?.user.id ?? null,
        hasPriorOrders,
        userRedemptionCountByCode: cleanUpper ? { [cleanUpper]: redemptions } : {},
      });
      res.json(evaluation);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/products/:id/reviews', async (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const product = await storage.findProductByIdOrSlug(id);
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const reviews = await storage.listProductReviews(product.id);
      res.json({ reviews });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/products/:id/reviews', reviewCreateLimiter, async (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const product = await storage.findProductByIdOrSlug(id);
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const author = String(req.body?.author || auth?.user.fullName || '').trim();
      const comment = String(req.body?.comment || '').trim();
      const rating = Math.round(Number(req.body?.rating ?? 5));
      const useUsername = req.body?.useUsername !== false;
      const authorUsername =
        auth?.user.username && useUsername ? auth.user.username : undefined;

      if (author.length < 2 || comment.length < 8) {
        res.status(400).json({ error: 'لطفاً نام و متن دیدگاه (حداقل ۸ کاراکتر) را وارد کنید.' });
        return;
      }
      if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
        res.status(400).json({ error: 'امتیاز باید بین ۱ تا ۵ باشد.' });
        return;
      }

      let hasDeliveredOrderForProduct = false;
      if (auth) {
        const userOrders = await authService.listUserOrders(auth.user.id);
        hasDeliveredOrderForProduct = userOrders.some(
          (o) =>
            o.status === 'delivered' &&
            o.items.some((item) => item.productId === product.id || item.slug === product.slug)
        );
      }

      const review = await storage.createProductReview({
        id: crypto.randomUUID(),
        productId: product.id,
        userId: auth?.user.id ?? null,
        author,
        ...(authorUsername ? { authorUsername } : {}),
        dateLabel: 'هم‌اکنون',
        rating,
        comment,
        verified: hasDeliveredOrderForProduct,
        isApproved: false,
        createdAt: new Date().toISOString(),
      });

      if (auth?.user) {
        void notifier
          .notifyReviewEvent({
            event: 'submitted',
            review,
            product,
            user: auth.user,
          })
          .catch(() => undefined);
      }

      res.status(201).json({ review, pendingApproval: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/products/:id/questions', async (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const product = await storage.findProductByIdOrSlug(id);
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const questions = await storage.listProductQuestions(product.id);
      res.json({ questions });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/products/:id/questions', moderateWriteLimiter, async (req, res, next) => {
    try {
      const id = String(req.params.id || '').trim();
      const product = await storage.findProductByIdOrSlug(id);
      if (!product) {
        res.status(404).json({ error: 'محصول یافت نشد.' });
        return;
      }
      const auth = await getAuthFromRequest(req);
      const authorName = String(req.body?.authorName || auth?.user.fullName || 'کاربر فروشگاه').trim();
      const question = String(req.body?.question || '').trim();
      if (authorName.length < 2 || question.length < 8) {
        res.status(400).json({ error: 'لطفاً نام و متن پرسش (حداقل ۸ کاراکتر) را وارد کنید.' });
        return;
      }
      const created = await storage.createProductQuestion({
        productId: product.id,
        userId: auth?.user.id ?? null,
        authorName,
        question,
        answer: null,
        answeredAt: null,
        isApproved: false,
      });
      res.status(201).json({ question: created, pendingApproval: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/blog', async (req, res, next) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const tag = typeof req.query.tag === 'string' ? req.query.tag.trim() : '';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 9));

      const result = await storage.listBlogPosts({
        category: category && category !== 'all' ? category : undefined,
        q: q || undefined,
        tag: tag || undefined,
        page,
        limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/blog/:slug', async (req, res, next) => {
    try {
      const slug = decodeURIComponent(String(req.params.slug || '').trim());
      if (!slug) {
        res.status(404).json({ error: 'مقاله مورد نظر یافت نشد.' });
        return;
      }
      const post = await storage.findBlogPostBySlug(slug);
      if (!post) {
        res.status(404).json({ error: 'مقاله مورد نظر یافت نشد.' });
        return;
      }

      const pool = await storage.listBlogPosts({ page: 1, limit: 20 });
      const tagSet = new Set(post.tags.map((t) => t.toLowerCase()));
      const relatedPosts = pool.posts
        .filter((item) => item.slug !== post.slug)
        .map((item) => {
          const sameCategory = item.category === post.category ? 2 : 0;
          const sharedTags = item.tags.filter((t) => tagSet.has(t.toLowerCase())).length;
          return { item, score: sameCategory + sharedTags };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((entry) => entry.item);

      res.json({ post, relatedPosts });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/stock-alerts', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const alerts = await storage.listUserStockAlerts(req.authUser!.id);
      res.json({
        alerts,
        productIds: Array.from(new Set(alerts.map((a) => a.productId))),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/stock-alerts', moderateWriteLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const productId = String(req.body?.productId || '').trim();
      const variantId = req.body?.variantId ? String(req.body.variantId).trim() : null;
      const rawEmail = auth?.user.email || req.body?.email;
      const email = normalizeEmail(rawEmail);

      if (!productId) {
        res.status(400).json({ error: 'شناسه محصول الزامی است.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'لطفاً یک نشانی ایمیل معتبر وارد کنید یا وارد حساب کاربری خود شوید.' });
        return;
      }
      const product = await storage.findProductByIdOrSlug(productId);
      if (!product) {
        res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
        return;
      }

      const result = await storage.subscribeStockAlert({
        userId: auth?.user.id ?? null,
        email,
        productId: product.id,
        variantId,
      });
      res.status(result.alreadySubscribed ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/stock-alerts/:productId', async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const rawProductId = String(req.params.productId || '').trim();
      const queryEmail = normalizeEmail(req.query.email);
      if (!auth && !isValidEmail(queryEmail)) {
        res.status(401).json({ error: 'برای لغو اطلاع‌رسانی وارد حساب خود شوید یا ایمیل ثبت‌شده را ارسال کنید.' });
        return;
      }
      const product = await storage.findProductByIdOrSlug(rawProductId).catch(() => null);
      const targetId = product?.id || rawProductId;
      const removed = await storage.removeStockAlertByProduct({
        userId: auth?.user.id ?? null,
        email: auth ? auth.user.email : queryEmail,
        productId: targetId,
      });
      res.json({ ok: true, removed });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/price-alerts', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const alerts = await storage.listUserPriceAlerts(req.authUser!.id);
      res.json({
        alerts,
        productIds: Array.from(new Set(alerts.map((a) => a.productId))),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/price-alerts', moderateWriteLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const productId = String(req.body?.productId || '').trim();
      const rawEmail = auth?.user.email || req.body?.email;
      const email = normalizeEmail(rawEmail);
      const rawPhone = auth?.user.phone || req.body?.phone;
      const phone = /^09\d{9}$/.test(normalizePhone(rawPhone)) ? normalizePhone(rawPhone) : null;
      const targetPriceRaw = req.body?.targetPriceToman;
      const targetPriceToman =
        targetPriceRaw !== undefined && targetPriceRaw !== null && Number(targetPriceRaw) > 0
          ? Math.round(Number(targetPriceRaw))
          : null;

      if (!productId) {
        res.status(400).json({ error: 'شناسه محصول الزامی است.' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'لطفاً یک نشانی ایمیل معتبر وارد کنید یا وارد حساب خود شوید.' });
        return;
      }
      const product = await storage.findProductByIdOrSlug(productId);
      if (!product) {
        res.status(404).json({ error: 'محصول مورد نظر یافت نشد.' });
        return;
      }

      const result = await storage.subscribePriceAlert({
        userId: auth?.user.id ?? null,
        email,
        phone,
        productId: product.id,
        targetPriceToman,
      });
      res.status(result.alreadySubscribed ? 200 : 201).json(result);
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/price-alerts/:productId', async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const rawProductId = String(req.params.productId || '').trim();
      const queryEmail = normalizeEmail(req.query.email);
      if (!auth && !isValidEmail(queryEmail)) {
        res.status(401).json({ error: 'برای لغو اطلاع‌رسانی کاهش قیمت وارد حساب شوید.' });
        return;
      }
      const product = await storage.findProductByIdOrSlug(rawProductId).catch(() => null);
      const targetId = product?.id || rawProductId;
      const removed = await storage.removePriceAlertByProduct({
        userId: auth?.user.id ?? null,
        email: auth ? auth.user.email : queryEmail,
        productId: targetId,
      });
      res.json({ ok: true, removed });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const allNotifications = await storage.listUserNotifications(req.authUser!.id);
      const unreadCount = allNotifications.filter((n) => !n.isRead).length;
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const unreadOnly = req.query.unreadOnly === 'true';
      let notifications = allNotifications;
      if (unreadOnly) notifications = notifications.filter((n) => !n.isRead);
      if (category && category !== 'all') {
        notifications = notifications.filter((n) => n.category === category);
      }
      res.json({ notifications, unreadCount });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/notifications/preferences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const preferences = await storage.getNotificationPreferences(req.authUser!.id);
      res.json({ preferences });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/notifications/preferences', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = req.body || {};
      const ch = body.channels || {};
      const cat = body.categories || {};
      const saved = await storage.saveNotificationPreferences(req.authUser!.id, {
        channels: {
          inSite: ch.inSite !== false,
          email: ch.email !== false,
          sms: ch.sms !== false,
          push: ch.push !== false,
        },
        categories: {
          ordersAndPayments: cat.ordersAndPayments !== false,
          priceAndStock: cat.priceAndStock !== false,
          specialDiscounts: cat.specialDiscounts !== false,
          reviewsAndQuestions: cat.reviewsAndQuestions !== false,
          broadcasts: cat.broadcasts !== false,
        },
      });
      res.json({ preferences: saved });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/notifications/push-subscription', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const body = req.body || {};
      const endpoint = String(body.endpoint || '').trim();
      if (!endpoint) {
        res.status(400).json({ error: 'شناسه اشتراک مرورگر (endpoint) الزامی است.' });
        return;
      }
      const subscription = await storage.saveUserPushSubscription(req.authUser!.id, {
        endpoint,
        p256dh: body.keys?.p256dh ? String(body.keys.p256dh) : null,
        auth: body.keys?.auth ? String(body.keys.auth) : null,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
      });
      res.status(201).json({ subscription });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/notifications/push-subscription', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const endpoint =
        typeof req.query.endpoint === 'string'
          ? req.query.endpoint.trim()
          : typeof req.body?.endpoint === 'string'
          ? req.body.endpoint.trim()
          : undefined;
      const removed = await storage.removeUserPushSubscription(req.authUser!.id, endpoint);
      res.json({ ok: true, removed });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const updatedCount = await storage.markAllNotificationsRead(req.authUser!.id);
      res.json({ ok: true, updatedCount });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/notifications', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const readOnly = req.query.readOnly === 'true';
      const deletedCount = readOnly
        ? await storage.deleteReadNotifications(req.authUser!.id)
        : await storage.deleteAllNotifications(req.authUser!.id);
      res.json({ ok: true, deletedCount });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const notificationId = String(req.params.id || '').trim();
      const notification = await storage.markNotificationRead(req.authUser!.id, notificationId);
      if (!notification) {
        res.status(404).json({ error: 'اعلان مورد نظر یافت نشد.' });
        return;
      }
      res.json({ notification });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/notifications/:id', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const notificationId = String(req.params.id || '').trim();
      const deleted = await storage.deleteUserNotification(req.authUser!.id, notificationId);
      if (!deleted) {
        res.status(404).json({ error: 'اعلان مورد نظر یافت نشد.' });
        return;
      }
      res.json({ ok: true, id: notificationId });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/support-tickets/mine', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const user = req.authUser!;
      const tickets = await storage.listUserSupportTickets(user.id, user.phone);
      res.json({ tickets });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/support-tickets', supportTicketLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const fullName = String(req.body?.fullName || auth?.user.fullName || '').trim();
      const phone = normalizePhone(req.body?.phone || auth?.user.phone);
      const rawEmail = String(req.body?.email || '').trim();
      const cleanEmail = rawEmail ? normalizeEmail(rawEmail) : '';
      const department = String(req.body?.department || 'فروش و مشاوره تخصصی').trim();
      const orderCode = String(req.body?.orderCode || '').trim().toUpperCase();
      const message = String(req.body?.message || '').trim();

      if (cleanEmail && !isValidEmail(cleanEmail)) {
        res.status(400).json({ error: 'فرمت ایمیل واردشده معتبر نیست.' });
        return;
      }

      if (fullName.length < 3 || !/^09\d{9}$/.test(phone) || message.length < 10) {
        res.status(400).json({ error: 'لطفاً نام، شماره موبایل معتبر و شرح پیام (حداقل ۱۰ کاراکتر) را وارد کنید.' });
        return;
      }

      const persistedEmail = cleanEmail || auth?.user.email || null;
      const ticket = await storage.createSupportTicket({
        userId: auth?.user.id ?? null,
        ticketCode: `TKT-${crypto.randomInt(1000, 99999)}`,
        fullName,
        phone,
        email: persistedEmail,
        department,
        orderCode,
        message,
        status: 'open',
        createdAt: new Date().toISOString(),
      });

      let notifyEmail: string | null = persistedEmail;
      if (!notifyEmail) {
        const matchedUser = await storage.findUserByPhone(phone).catch(() => null);
        if (matchedUser?.email) {
          notifyEmail = matchedUser.email;
        }
      }

      let emailDispatched = false;
      try {
        const notifyResult = await notifier.notifyTicketCreated(ticket, notifyEmail);
        emailDispatched = notifyResult.deliveredChannels.includes('email');
      } catch (err) {
        console.warn('[TicketCreatedNotification]', err instanceof Error ? err.message : err);
      }

      res.status(201).json({
        ticket,
        syncedToDatabase: true,
        notifications: { emailDispatched },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/newsletter', newsletterLimiter, async (req, res, next) => {
    try {
      const rawContact = toEnglishDigits(String(req.body?.contact || '')).trim();
      const emailCandidate = rawContact.toLowerCase();
      const phoneCandidate = normalizePhone(rawContact);
      const isEmail = isValidEmail(emailCandidate);
      const isPhone = /^09\d{9}$/.test(phoneCandidate);

      if (!isEmail && !isPhone) {
        res.status(400).json({ error: 'لطفاً یک ایمیل معتبر یا شماره موبایل ۱۱ رقمی با ۰۹ وارد کنید.' });
        return;
      }
      const normalizedContact = isEmail ? emailCandidate : phoneCandidate;
      const result = await storage.subscribeNewsletter(normalizedContact);
      res.status(201).json({
        ok: true,
        alreadySubscribed: result.alreadySubscribed,
        contactType: isEmail ? 'email' : 'phone',
        ...(result.unsubscribeToken ? { unsubscribeToken: result.unsubscribeToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/newsletter/unsubscribe', newsletterLimiter, async (req, res, next) => {
    try {
      const tokenOrContact = toEnglishDigits(
        String(req.body?.token ?? req.body?.contact ?? '')
      ).trim();
      if (!tokenOrContact) {
        res.status(400).json({ error: 'توکن لغو اشتراک یا ایمیل/موبایل الزامی است.' });
        return;
      }
      const unsubscribed = await storage.unsubscribeNewsletter(tokenOrContact);
      res.json({ ok: true, unsubscribed });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/newsletter/unsubscribe', async (req, res, next) => {
    try {
      const token = String(req.query.token || '').trim();
      if (!token) {
        res.status(400).json({ error: 'توکن لغو اشتراک معتبر نیست.' });
        return;
      }
      const unsubscribed = await storage.unsubscribeNewsletter(token);
      res.json({ ok: true, unsubscribed });
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // Orders (Server-Side Price/Stock Computation & Ownership/Verification Security)
  // ============================================================================
  app.get('/api/orders/mine', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const orders = await authService.listUserOrders(req.authUser!.id);
      res.json({ orders });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders', orderCreateLimiter, async (req, res, next) => {
    try {
      const auth = await getAuthFromRequest(req);
      const body = req.body || {};

      const customerName = String(body.customerName || '').trim();
      const customerPhone = normalizePhone(body.customerPhone);
      const rawEmail = String(body.customerEmail ?? body.email ?? '').trim();
      const guestEmail = rawEmail ? normalizeEmail(rawEmail) : '';
      const city = String(body.city || '').trim();
      const shippingAddress = String(body.shippingAddress || '').trim();
      const postalCode = toEnglishDigits(String(body.postalCode || '')).replace(/[\s-]/g, '').trim();
      const items = Array.isArray(body.items) ? body.items : [];

      if (guestEmail && !isValidEmail(guestEmail)) {
        res.status(400).json({ error: 'فرمت ایمیل وارد شده معتبر نیست.' });
        return;
      }

      if (
        customerName.length < 3 ||
        !/^09\d{9}$/.test(customerPhone) ||
        city.length < 2 ||
        shippingAddress.length < 10 ||
        !/^\d{10}$/.test(postalCode) ||
        items.length === 0
      ) {
        res.status(400).json({ error: 'اطلاعات سفارش ناقص یا نامعتبر است.' });
        return;
      }

      const rawCouponCode = body.couponCode ? String(body.couponCode).trim() : '';
      const headerIdemp =
        typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : '';
      const idempotencyKeyRaw = String(headerIdemp || body.idempotencyKey || '').trim();
      const idempotencyKey = idempotencyKeyRaw ? idempotencyKeyRaw.slice(0, 128) : undefined;

      const holder = await resolveCartHolder(req);
      const orderExecution = await cartReservations.runExclusive(async () => {
        const [catalogProducts, activeCoupons, storeSettings, couponRedemptions, hasPriorOrders] = await Promise.all([
          storage.listProducts(),
          storage.listActiveCoupons(),
          storage.getStoreSettings(),
          rawCouponCode
            ? storage.getCouponRedemptionCount(rawCouponCode.toUpperCase(), {
                userId: auth?.user.id ?? null,
                customerPhone,
              })
            : Promise.resolve(0),
          rawCouponCode
            ? storage.hasCustomerPriorOrder({
                userId: auth?.user.id ?? null,
                customerPhone,
              })
            : Promise.resolve(false),
        ]);

        if (
          storeSettings.maintenance?.enabled &&
          !(auth?.user.role === 'admin' && storeSettings.maintenance.allowAdminBypass !== false)
        ) {
          return {
            ok: false as const,
            statusCode: 503,
            error:
              storeSettings.maintenance.message ||
              'فروشگاه موقتاً در حال بروزرسانی و نگهداری است. لطفاً ساعاتی دیگر مراجعه فرمایید.',
          };
        }

        if (storeSettings.checkout?.allowGuestCheckout === false && !auth?.user) {
          return {
            ok: false as const,
            statusCode: 401,
            error: 'برای ثبت سفارش در حال حاضر باید وارد حساب کاربری خود شوید.',
          };
        }

        const rawPaymentMethod = String(
          body.paymentMethod ?? body.payment_method ?? ''
        ).trim();
        const configuredPaymentMethods = storeSettings.checkout?.paymentMethods;
        const explicitPaymentMethod =
          rawPaymentMethod === 'snappay_demo' ||
          rawPaymentMethod === 'cod_demo' ||
          rawPaymentMethod === 'online_demo'
            ? rawPaymentMethod
            : undefined;
        const defaultPaymentMethod =
          (Array.isArray(configuredPaymentMethods)
            ? configuredPaymentMethods.find((m) => m.isActive !== false)?.id
            : undefined) || 'online_demo';
        const paymentMethod = explicitPaymentMethod ?? defaultPaymentMethod;

        if (paymentMethod && Array.isArray(configuredPaymentMethods)) {
          const pmCfg = configuredPaymentMethods.find((m) => m.id === paymentMethod);
          if (pmCfg && pmCfg.isActive === false) {
            return {
              ok: false as const,
              statusCode: 400,
              error: `روش پرداخت «${pmCfg.label}» در حال حاضر غیرفعال است.`,
            };
          }
        }

        const rawCarrier = String(
          body.shippingCarrier ??
            body.shipping_carrier ??
            body.shippingMethod ??
            body.shipping_method ??
            ''
        ).trim();
        const rawDeliverySlot = String(body.deliverySlot ?? body.delivery_slot ?? '').trim();
        const deliverySlot =
          rawDeliverySlot === 'standard' ||
          rawCarrier === 'tipax' ||
          rawCarrier === 'pishtaz'
            ? 'standard'
            : 'express';
        const requestedCarrier: ShippingCarrierDTO | undefined =
          rawCarrier === 'tehran_courier' || rawCarrier === 'tipax' || rawCarrier === 'pishtaz'
            ? rawCarrier
            : undefined;

        const configuredShippings = storeSettings.checkout?.shippingMethods;
        if (requestedCarrier && Array.isArray(configuredShippings)) {
          const shCfg = configuredShippings.find(
            (s) => s.id === requestedCarrier || s.code === requestedCarrier
          );
          if (shCfg && shCfg.isActive === false) {
            return {
              ok: false as const,
              statusCode: 400,
              error: `روش ارسال «${shCfg.label}» در حال حاضر غیرفعال است.`,
            };
          }
        }

        // Enrich referenced products with live published variants when variantId/sku is supplied
        const referencedIds = new Set<string>(
          items
            .map((item: { productId?: unknown; slug?: unknown }) => [
              String(item?.productId || '').trim(),
              String(item?.slug || '').trim(),
            ])
            .flat()
            .filter(Boolean)
        );
        const productsWithVariants = await Promise.all(
          catalogProducts.map(async (prod) => {
            if (!referencedIds.has(prod.id) && !referencedIds.has(prod.slug)) {
              return prod;
            }
            const variants = await storage.listProductVariants(prod.id, false).catch(() => []);
            return variants.length > 0 ? { ...prod, variants } : prod;
          })
        );

        const effectiveProductsForBuyer = cartReservations.projectProductsForOrderValidation(
          productsWithVariants,
          holder.holderKey
        );

        const totals = calculateOrderTotalsServer({
          items,
          products: effectiveProductsForBuyer,
          couponCode: rawCouponCode || null,
          couponRules: activeCoupons,
          couponContext: rawCouponCode
            ? {
                now: new Date(),
                userId: auth?.user.id ?? null,
                hasPriorOrders,
                userRedemptionCountByCode: {
                  [rawCouponCode.toUpperCase()]: couponRedemptions,
                },
              }
            : undefined,
          strictCouponValidation: Boolean(rawCouponCode),
          freeShippingThreshold:
            storeSettings.checkout?.freeShippingThreshold ?? storeSettings.freeShippingThreshold,
          minOrderAmount: storeSettings.checkout?.minOrderAmount,
          taxConfig: storeSettings.currencyAndTax?.tax,
          shippingMethods: configuredShippings,
          shippingCarrier: requestedCarrier,
          city,
          deliverySlot,
        });

        if (!totals.ok) {
          return {
            ok: false as const,
            statusCode: totals.statusCode,
            error: totals.error,
          };
        }

        if (paymentMethod && Array.isArray(configuredPaymentMethods)) {
          const pmCfg = configuredPaymentMethods.find((m) => m.id === paymentMethod);
          if (pmCfg) {
            if (pmCfg.minAmount != null && totals.totalAmount < pmCfg.minAmount) {
              return {
                ok: false as const,
                statusCode: 400,
                error: `حداقل مبلغ مجاز برای روش پرداخت «${pmCfg.label}» برابر ${new Intl.NumberFormat('fa-IR').format(pmCfg.minAmount)} تومان است.`,
              };
            }
            if (pmCfg.maxAmount != null && pmCfg.maxAmount > 0 && totals.totalAmount > pmCfg.maxAmount) {
              return {
                ok: false as const,
                statusCode: 400,
                error: `حداکثر مبلغ مجاز برای روش پرداخت «${pmCfg.label}» برابر ${new Intl.NumberFormat('fa-IR').format(pmCfg.maxAmount)} تومان است.`,
              };
            }
          }
        }

        let orderCode = String(body.orderCode || '')
          .trim()
          .toUpperCase()
          .replace(/^#/, '');
        if (!/^AMIR-[A-Z0-9]{4,12}$/.test(orderCode)) {
          orderCode = `AMIR-${crypto.randomInt(10000, 99999)}`;
        }
        const existingOrder = await authService.findOrderByCode(orderCode);
        if (existingOrder) {
          orderCode = `AMIR-${crypto.randomInt(100000, 999999)}`;
        }

        const recipientEmail = auth?.user.email || guestEmail || undefined;

        const resolvedCarrier: ShippingCarrierDTO =
          totals.shippingCarrier ??
          (totals.deliverySlot === 'express'
            ? 'tehran_courier'
            : rawCarrier === 'tipax'
            ? 'tipax'
            : 'pishtaz');

        const orderPayload: StoredOrderRecord = {
          orderCode,
          userId: auth?.user.id ?? null,
          shaparakRef: '',
          customerName,
          customerPhone,
          ...(recipientEmail ? { customerEmail: recipientEmail } : {}),
          city,
          shippingAddress,
          postalCode,
          deliverySlot: totals.deliverySlot,
          shippingCarrier: resolvedCarrier,
          paymentMethod,
          couponCode: totals.couponCode,
          subtotal: totals.subtotal,
          productDiscount: totals.productDiscount,
          couponDiscount: totals.couponDiscount,
          shippingCost: totals.shippingCost,
          ...(totals.taxAmount > 0 ? { taxAmount: totals.taxAmount } : {}),
          totalAmount: totals.totalAmount,
          status: 'pending_payment',
          paymentStatus: 'unpaid',
          ...(idempotencyKey ? { idempotencyKey } : {}),
          stockRestored: false,
          expiresAt: null,
          expiredAt: null,
          deliveryPin: String(crypto.randomInt(1000, 9999)),
          imeiSample: '',
          items: totals.items,
          createdAt: new Date().toISOString(),
        };

        const atomicResult = await storage.placeOrderAtomic({
          userId: auth?.user.id ?? null,
          idempotencyKey: idempotencyKey ?? null,
          order: orderPayload,
          stockDecrements: totals.stockDecrements,
        });

        if (holder.holderKey && !atomicResult.deduplicated) {
          cartReservations.releaseHolder(holder.holderKey);
          if (holder.guestHolderKey) {
            cartReservations.releaseHolder(holder.guestHolderKey);
          }
          if (auth?.user.id) {
            await authService.replaceUserCart(auth.user.id, []).catch(() => undefined);
          }
        }

        return {
          ok: true as const,
          atomicResult,
          recipientEmail,
        };
      });

      if (!orderExecution.ok) {
        res.status(orderExecution.statusCode).json({ error: orderExecution.error });
        return;
      }

      const { atomicResult, recipientEmail } = orderExecution;
      const saved = atomicResult.order;
      const trackingToken = issueOrderTrackingToken(saved.orderCode);

      if (!atomicResult.deduplicated) {
        void notifier
          .notifyOrderPlaced(saved, recipientEmail)
          .catch(() => undefined);
      }

      const paymentToken =
        saved.paymentStatus === 'unpaid'
          ? issueOrderPaymentToken(saved.orderCode, saved.totalAmount)
          : undefined;

      res.status(atomicResult.deduplicated ? 200 : 201).json({
        order: saved,
        syncedToDatabase: true,
        deduplicated: atomicResult.deduplicated,
        trackingToken,
        ...(paymentToken ? { paymentToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:code/verify', orderVerifyLimiter, async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      const phone = normalizePhone(req.body?.phone);
      if (!code || !/^09\d{9}$/.test(phone)) {
        res.status(400).json({ error: 'کد سفارش و شماره موبایل معتبر الزامی است.' });
        return;
      }

      const order = await authService.findOrderByCode(code);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const isAdmin = Boolean(auth && normalizeRole(auth.user.role) === 'admin');
      const isOwner = Boolean(auth && order.userId && auth.user.id === order.userId);

      if (order.userId && !isOwner && !isAdmin) {
        res.status(403).json({
          error: 'این سفارش متعلق به یک حساب کاربری ثبت‌شده است. لطفاً ابتدا وارد حساب خود شوید.',
          requiresLogin: true,
        });
        return;
      }

      if (!isOwner && !isAdmin && normalizePhone(order.customerPhone) !== phone) {
        res.status(403).json({ error: 'شماره موبایل با شماره ثبت‌شده در این سفارش مطابقت ندارد.' });
        return;
      }

      res.json({
        order,
        trackingToken: issueOrderTrackingToken(order.orderCode),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/orders/:code', async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      if (!code) {
        res.status(400).json({ error: 'کد سفارش الزامی است.' });
        return;
      }
      const order = await authService.findOrderByCode(code);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const isAdmin = Boolean(auth && normalizeRole(auth.user.role) === 'admin');
      const isOwner = Boolean(auth && order.userId && auth.user.id === order.userId);
      const isGuestOrder = !order.userId;

      const headerToken = req.headers['x-order-tracking-token'];
      const queryToken = typeof req.query.token === 'string' ? req.query.token : undefined;
      const queryPhone = typeof req.query.phone === 'string' ? normalizePhone(req.query.phone) : '';

      const guestTokenValid =
        isGuestOrder &&
        (verifyOrderTrackingToken(order.orderCode, headerToken) ||
          verifyOrderTrackingToken(order.orderCode, queryToken) ||
          (Boolean(queryPhone) && queryPhone === normalizePhone(order.customerPhone)));

      if (isAdmin || isOwner || guestTokenValid) {
        res.json({
          order,
          authorized: true,
          requiresVerification: false,
        });
        return;
      }

      res.json({
        order: null,
        authorized: false,
        requiresVerification: true,
        isGuestOrder,
        summary: toSummaryOrderDTO(order, isGuestOrder),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:code/cancel', moderateWriteLimiter, async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      if (!code) {
        res.status(400).json({ error: 'کد سفارش الزامی است.' });
        return;
      }

      const order = await authService.findOrderByCode(code);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const isAdmin = Boolean(auth && normalizeRole(auth.user.role) === 'admin');
      const isOwner = Boolean(auth && order.userId && auth.user.id === order.userId);
      const isGuestOrder = !order.userId;

      const headerToken = req.headers['x-order-tracking-token'];
      const bodyToken = typeof req.body?.trackingToken === 'string' ? req.body.trackingToken : undefined;
      const bodyPhone = typeof req.body?.phone === 'string' ? normalizePhone(req.body.phone) : '';

      const guestTokenValid =
        isGuestOrder &&
        (verifyOrderTrackingToken(order.orderCode, headerToken) ||
          verifyOrderTrackingToken(order.orderCode, bodyToken) ||
          (Boolean(bodyPhone) && bodyPhone === normalizePhone(order.customerPhone)));

      if (!isAdmin && !isOwner && !guestTokenValid) {
        res.status(403).json({ error: 'شما مجوز لغو این سفارش را ندارید.' });
        return;
      }

      if (!['pending_payment', 'paid', 'preparing'].includes(order.status)) {
        res.status(409).json({
          error:
            order.status === 'cancelled'
              ? 'این سفارش قبلاً لغو شده است.'
              : order.status === 'expired'
              ? 'این سفارش منقضی شده و قابل لغو نیست.'
              : 'سفارش پس از ارسال یا تحویل قابل لغو نیست.',
        });
        return;
      }

      const cancelReason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : undefined;
      const updated = await storage.cancelOrderAtomic(
        order.orderCode,
        cancelReason ? `لغو توسط خریدار: ${cancelReason}` : order.adminNote
      );
      if (!updated) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      void notifier
        .notifyOrderStatusChanged({
          order: updated,
          previousStatus: order.status,
          adminNote: cancelReason ? `لغو توسط خریدار: ${cancelReason}` : undefined,
        })
        .catch(() => undefined);

      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:code/payment/initiate', orderVerifyLimiter, async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      if (!code) {
        res.status(400).json({ error: 'کد سفارش الزامی است.' });
        return;
      }
      const order = await authService.findOrderByCode(code);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const isAdmin = Boolean(auth && normalizeRole(auth.user.role) === 'admin');
      const isOwner = Boolean(auth && order.userId && auth.user.id === order.userId);
      const isGuestOrder = !order.userId;

      const headerToken = req.headers['x-order-tracking-token'];
      const bodyToken = typeof req.body?.trackingToken === 'string' ? req.body.trackingToken : undefined;
      const guestTokenValid =
        isGuestOrder &&
        (verifyOrderTrackingToken(order.orderCode, headerToken) ||
          verifyOrderTrackingToken(order.orderCode, bodyToken));

      if (!isAdmin && !isOwner && !guestTokenValid) {
        res.status(403).json({ error: 'شما مجوز شروع پرداخت برای این سفارش را ندارید.' });
        return;
      }

      if (order.status === 'cancelled' || order.status === 'expired') {
        res.status(409).json({ error: 'برای سفارش لغوشده یا منقضی‌شده امکان پرداخت وجود ندارد.' });
        return;
      }
      if (order.paymentStatus === 'paid') {
        res.status(409).json({ error: 'این سفارش پیش‌تر پرداخت شده است.' });
        return;
      }

      const paymentToken = issueOrderPaymentToken(order.orderCode, order.totalAmount);
      const authority = `AMIR-AUTH-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
      const hasLiveGateway = Boolean(
        (env.ZARINPAL_MERCHANT_ID || '').trim() || (env.PAYMENT_GATEWAY_VERIFY_URL || '').trim()
      );

      void storage
        .createAuditLog({
          adminUserId: auth?.user.id ?? order.userId ?? 'guest',
          adminEmail: auth?.user.email ?? 'guest',
          action: 'payment.initiate',
          entityType: 'order',
          entityId: order.orderCode,
          details: { amount: order.totalAmount, gatewayMode: hasLiveGateway ? 'gateway' : 'sandbox' },
        })
        .catch(() => undefined);

      res.json({
        orderCode: order.orderCode,
        amount: order.totalAmount,
        authority,
        paymentToken,
        gatewayMode: hasLiveGateway ? 'gateway' : 'sandbox',
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:code/payment', orderVerifyLimiter, async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      const rawOutcome = String(req.body?.outcome || 'success').trim().toLowerCase();
      const outcome: 'success' | 'failed' = rawOutcome === 'failed' ? 'failed' : 'success';
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : undefined;

      if (!code) {
        res.status(400).json({ error: 'کد سفارش الزامی است.' });
        return;
      }
      const order = await authService.findOrderByCode(code);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const auth = await getAuthFromRequest(req);
      const isAdmin = Boolean(auth && normalizeRole(auth.user.role) === 'admin');
      const isOwner = Boolean(auth && order.userId && auth.user.id === order.userId);
      const isGuestOrder = !order.userId;

      const headerToken = req.headers['x-order-tracking-token'];
      const bodyToken = typeof req.body?.trackingToken === 'string' ? req.body.trackingToken : undefined;
      const suppliedPaymentToken =
        typeof req.body?.paymentToken === 'string' ? req.body.paymentToken.trim() : '';

      const guestTokenValid =
        isGuestOrder &&
        (verifyOrderTrackingToken(order.orderCode, headerToken) ||
          verifyOrderTrackingToken(order.orderCode, bodyToken) ||
          verifyOrderPaymentToken(order.orderCode, order.totalAmount, suppliedPaymentToken).valid);

      if (!isAdmin && !isOwner && !guestTokenValid) {
        res.status(403).json({ error: 'شما مجوز ثبت نتیجه پرداخت برای این سفارش را ندارید.' });
        return;
      }

      if (order.status === 'cancelled' || order.status === 'expired') {
        res.status(409).json({ error: 'برای سفارش لغوشده یا منقضی‌شده امکان پرداخت وجود ندارد.' });
        return;
      }

      for (const fieldName of ['amount', 'totalAmount', 'paidAmount'] as const) {
        const rawClientVal = req.body?.[fieldName];
        if (rawClientVal !== undefined && rawClientVal !== null && rawClientVal !== '') {
          const numericVal = Number(rawClientVal);
          if (!Number.isFinite(numericVal) || Math.round(numericVal) !== order.totalAmount) {
            void storage
              .createAuditLog({
                adminUserId: auth?.user.id ?? order.userId ?? 'guest',
                adminEmail: auth?.user.email ?? 'guest',
                action: 'security.payment_tamper_attempt',
                entityType: 'order',
                entityId: order.orderCode,
                details: {
                  fieldName,
                  suppliedAmount: rawClientVal,
                  expectedAmount: order.totalAmount,
                },
              })
              .catch(() => undefined);
            res.status(400).json({
              error: 'مبلغ ارسالی با مبلغ محاسبه‌شده و معتبر سفارش در سرور مطابقت ندارد.',
            });
            return;
          }
        }
      }

      const verifyUrl = (env.PAYMENT_GATEWAY_VERIFY_URL || '').trim();
      const zarinpalMerchantId = (env.ZARINPAL_MERCHANT_ID || '').trim();
      const hasLiveGateway = Boolean(verifyUrl || zarinpalMerchantId);

      let verifiedPaymentNonce: string | null = null;
      if (suppliedPaymentToken || isGuestOrder || hasLiveGateway) {
        const tokenCheck = verifyOrderPaymentToken(
          order.orderCode,
          order.totalAmount,
          suppliedPaymentToken
        );
        if (!tokenCheck.valid) {
          if (tokenCheck.reason === 'replayed') {
            res.status(409).json({ error: 'این توکن پرداخت قبلاً مصرف شده است.' });
            return;
          }
          res.status(403).json({
            error:
              tokenCheck.reason === 'expired'
                ? 'مهلت توکن پرداخت به پایان رسیده است. لطفاً تراکنش را دوباره آغاز کنید.'
                : 'توکن امنیتی پرداخت معتبر نیست.',
          });
          return;
        }
        verifiedPaymentNonce = tokenCheck.nonce;
      }

      if (order.paymentStatus === 'paid' && outcome === 'success') {
        res.json({ order, outcome: 'success', alreadyPaid: true });
        return;
      }

      if (outcome === 'success') {
        let verifiedRef = `SHP-${crypto.randomInt(10000000, 99999999)}`;

        if (hasLiveGateway) {
          const authority = typeof req.body?.authority === 'string' ? req.body.authority.trim() : '';
          if (!authority) {
            res.status(400).json({ error: 'شناسه پیگیری درگاه (authority) برای تایید پرداخت الزامی است.' });
            return;
          }
          try {
            if (verifyUrl) {
              const gwRes = await fetch(verifyUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderCode: order.orderCode,
                  amount: order.totalAmount,
                  amountRial: order.totalAmount * 10,
                  authority,
                  status: req.body?.gatewayStatus || 'OK',
                }),
              });
              const gwData = (await gwRes.json().catch(() => ({}))) as {
                verified?: boolean;
                refId?: string | number;
              };
              if (!gwRes.ok || gwData.verified !== true) {
                res.status(402).json({ error: 'تراکنش توسط درگاه پرداخت تایید نشد.' });
                return;
              }
              if (gwData.refId) {
                verifiedRef = `SHP-${String(gwData.refId)}`;
              }
            } else if (zarinpalMerchantId) {
              const zpRes = await fetch('https://payment.zarinpal.com/pg/v4/payment/verify.json', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                  merchant_id: zarinpalMerchantId,
                  amount: order.totalAmount * 10,
                  authority,
                }),
              });
              const zpJson = (await zpRes.json().catch(() => ({}))) as {
                data?: { code?: number; ref_id?: number };
              };
              const zpCode = zpJson?.data?.code;
              if (!zpRes.ok || (zpCode !== 100 && zpCode !== 101)) {
                res.status(402).json({ error: 'تایید تراکنش در درگاه بانکی با خطا مواجه شد.' });
                return;
              }
              if (zpJson?.data?.ref_id) {
                verifiedRef = `SHP-${zpJson.data.ref_id}`;
              }
            }
          } catch {
            res.status(502).json({ error: 'خطا در برقراری ارتباط امن با سرور درگاه پرداخت.' });
            return;
          }
        }

        if (verifiedPaymentNonce) {
          recordConsumedPaymentNonce(verifiedPaymentNonce);
        }

        const updated = await storage.updateOrderPayment(order.orderCode, {
          status: 'paid',
          paymentStatus: 'paid',
          shaparakRef: verifiedRef,
        });
        if (!updated) {
          res.status(404).json({ error: 'سفارش یافت نشد.' });
          return;
        }
        void storage
          .createAuditLog({
            adminUserId: auth?.user.id ?? updated.userId ?? 'guest',
            adminEmail: auth?.user.email ?? 'guest',
            action: 'payment.verified_success',
            entityType: 'order',
            entityId: updated.orderCode,
            details: { amount: updated.totalAmount, shaparakRef: verifiedRef },
          })
          .catch(() => undefined);
        await notifier.notifyPaymentResult({
          order: updated,
          outcome: 'success',
        });
        res.json({ order: updated, outcome: 'success', shaparakRef: verifiedRef });
        return;
      }

      const updated = await storage.updateOrderPayment(order.orderCode, {
        status: 'pending_payment',
        paymentStatus: 'unpaid',
        shaparakRef: '',
        adminNote: reason ? `پرداخت ناموفق: ${reason}` : order.adminNote,
      });
      if (!updated) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }
      void storage
        .createAuditLog({
          adminUserId: auth?.user.id ?? updated.userId ?? 'guest',
          adminEmail: auth?.user.email ?? 'guest',
          action: 'payment.failed',
          entityType: 'order',
          entityId: updated.orderCode,
          details: { amount: updated.totalAmount, reason: reason || null },
        })
        .catch(() => undefined);
      await notifier.notifyPaymentResult({
        order: updated,
        outcome: 'failed',
        reason,
      });
      res.json({ order: updated, outcome: 'failed' });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/notify', requireAuth, async (req: AuthenticatedRequest, res, next) => {
    try {
      const currentUser = req.authUser!;
      const orderCode = String(req.body?.orderCode || '').trim();

      if (!orderCode) {
        res.status(400).json({ error: 'orderCode is required' });
        return;
      }

      const order = await authService.findOrderByCode(orderCode);
      if (!order) {
        res.status(404).json({ error: 'سفارش یافت نشد.' });
        return;
      }

      const isAdmin = normalizeRole(currentUser.role) === 'admin';
      if (order.userId && order.userId !== currentUser.id && !isAdmin) {
        res.status(403).json({ error: 'شما مجوز ارسال اعلان برای این سفارش را ندارید.' });
        return;
      }

      const totalFormatted = new Intl.NumberFormat('fa-IR').format(order.totalAmount);
      const emailContent = buildOrderReceiptEmailContent({
        fullName: currentUser.fullName,
        orderCode: order.orderCode,
        totalFormatted,
        itemsCount: order.items.length,
      });

      const delivery = await dispatchEmail({
        to: currentUser.email,
        subject: emailContent.subject,
        html: emailContent.html,
        idempotencyKey: `order-receipt-${order.orderCode}`,
        tags: [{ name: 'category', value: 'order_receipt' }],
      });

      res.json(delivery);
    } catch (err) {
      next(err);
    }
  });

  // ============================================================================
  // Admin Panel Protected APIs (/api/admin/*) — RBAC: requireAuth + requireAdmin
  // ============================================================================
  const adminRouter = createAdminRouter(storage, {
    onStockRestocked: triggerBackInStockAlerts,
    notifier,
  });
  if (storage.mode === 'supabase') {
    const supaCfg = resolveSupabaseAdminConfig(configEnv);
    if (supaCfg.configured && supaCfg.url && supaCfg.serviceRoleKey) {
      const supabase = createClient(supaCfg.url, supaCfg.serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });
      adminRouter.use(
        createAdminPhaseRouter({
          supabase,
          sendEmail: (params) =>
            dispatchEmail({
              ...params,
              idempotencyKey:
                params.idempotencyKey ??
                `admin-${crypto.createHash('sha256').update(JSON.stringify(params)).digest('hex')}`,
            }),
        })
      );
    }
  }
  app.use('/api/admin', requireAuth, requireAdmin, adminRouter);

  // Return JSON 404 for unknown /api/* routes before SPA / Vite fallback
  app.use('/api', apiNotFoundJsonHandler);

  const distDir = path.resolve(process.cwd(), 'dist');
  const publicDir = path.resolve(process.cwd(), 'public');
  const indexPath = path.join(distDir, 'index.html');

  const serveCrawlerStaticFile = (
    routePath: string,
    fileName: string,
    contentType: string
  ) => {
    app.get(routePath, (_req, res, next) => {
      const distCandidate = path.join(distDir, fileName);
      const publicCandidate = path.join(publicDir, fileName);
      const targetFile = fs.existsSync(distCandidate)
        ? distCandidate
        : fs.existsSync(publicCandidate)
        ? publicCandidate
        : null;
      if (!targetFile) {
        next();
        return;
      }
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.sendFile(targetFile);
    });
  };

  app.get('/robots.txt', async (_req, res) => {
    const siteOrigin = (
      env.VITE_SITE_URL ||
      corsCfg.allowedOrigins.find((o) => !o.includes('admin')) ||
      'https://amir-mobile-store.codenameamir.ir'
    ).replace(/\/+$/, '');
    const seoSettings = await storage.getSeoSettings().catch(() => null);
    const disallowPaths =
      seoSettings && seoSettings.robotsDisallowPaths.length > 0
        ? seoSettings.robotsDisallowPaths
        : ['/admin', '/account', '/cart', '/checkout', '/order-confirmed', '/tracking', '/status', '/api'];
    const lines = [
      'User-agent: *',
      'Allow: /',
      ...disallowPaths.map((p) => `Disallow: ${p}`),
      '',
      `Sitemap: ${siteOrigin}/sitemap.xml`,
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(`${lines.join('\n')}\n`);
  });

  app.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const siteOrigin = (
        env.VITE_SITE_URL ||
        corsCfg.allowedOrigins.find((o) => !o.includes('admin')) ||
        'https://amir-mobile-store.codenameamir.ir'
      ).replace(/\/+$/, '');
      const [products, categories, brands, blogRes] = await Promise.all([
        storage.listProducts({}).catch(() => []),
        storage.listCategories(false).catch(() => []),
        storage.listBrands().catch(() => []),
        storage.listBlogPosts({ page: 1, limit: 200 }).catch(() => ({ posts: [] })),
      ]);
      const staticRoutes: Array<{ path: string; priority: string; changefreq: string }> = [
        { path: '/', priority: '1.0', changefreq: 'daily' },
        { path: '/catalog', priority: '0.9', changefreq: 'daily' },
        { path: '/brands', priority: '0.8', changefreq: 'weekly' },
        { path: '/compare', priority: '0.7', changefreq: 'weekly' },
        { path: '/installments', priority: '0.7', changefreq: 'monthly' },
        { path: '/blog', priority: '0.8', changefreq: 'weekly' },
        { path: '/faq', priority: '0.6', changefreq: 'monthly' },
        { path: '/about', priority: '0.5', changefreq: 'monthly' },
        { path: '/contact', priority: '0.5', changefreq: 'monthly' },
        { path: '/terms', priority: '0.4', changefreq: 'monthly' },
      ];
      const xmlEscape = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const urls: string[] = [];
      const seenLocs = new Set<string>();
      const pushUrl = (loc: string, lastmod: string, changefreq: string, priority: string) => {
        if (seenLocs.has(loc)) return;
        seenLocs.add(loc);
        urls.push(
          `  <url>\n    <loc>${xmlEscape(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
        );
      };
      const today = new Date().toISOString().slice(0, 10);
      for (const route of staticRoutes) {
        pushUrl(`${siteOrigin}${route.path}`, today, route.changefreq, route.priority);
      }
      for (const cat of categories) {
        if (cat.isActive === false || cat.noindex) continue;
        pushUrl(
          `${siteOrigin}/category/${encodeURIComponent(cat.slug)}`,
          today,
          'daily',
          '0.8'
        );
      }
      for (const b of brands) {
        if (b.isActive === false || b.noindex) continue;
        const bSlug = (b.slug || b.id || b.name).trim().toLowerCase().replace(/\s+/g, '-');
        if (!bSlug) continue;
        pushUrl(
          `${siteOrigin}/brand/${encodeURIComponent(bSlug)}`,
          today,
          'weekly',
          '0.8'
        );
      }
      for (const p of products) {
        if (p.isPublished === false || p.noindex) continue;
        const lastmod = (p.updatedAt || p.createdAt || today).slice(0, 10);
        pushUrl(
          `${siteOrigin}/product/${encodeURIComponent(p.slug)}`,
          lastmod,
          'daily',
          '0.9'
        );
      }
      for (const post of blogRes.posts) {
        if (!post.isPublished) continue;
        const lastmod = (post.updatedAt || post.publishedAt || today).slice(0, 10);
        pushUrl(
          `${siteOrigin}/blog/${encodeURIComponent(post.slug)}`,
          lastmod,
          'weekly',
          '0.7'
        );
      }
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(xml);
    } catch {
      next();
    }
  });

  serveCrawlerStaticFile('/llms.txt', 'llms.txt', 'text/plain; charset=utf-8');

  // SEO redirects for changed / legacy URLs + X-Robots-Tag for private/utility routes
  app.use(async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const reqPath = (req.path || '/').length > 1 ? req.path.replace(/\/+$/, '') : req.path || '/';
    if (
      reqPath.startsWith('/api') ||
      reqPath.startsWith('/assets') ||
      reqPath.startsWith('/src') ||
      reqPath.startsWith('/@') ||
      /\.[a-z0-9]{2,6}$/i.test(reqPath)
    ) {
      next();
      return;
    }

    // Legacy / pluralized URL normalization redirects (301)
    const querySuffix = req.originalUrl.includes('?')
      ? req.originalUrl.slice(req.originalUrl.indexOf('?'))
      : '';
    if (reqPath.startsWith('/products/')) {
      res.redirect(301, `/product/${reqPath.slice('/products/'.length)}${querySuffix}`);
      return;
    }
    if (reqPath.startsWith('/categories/')) {
      res.redirect(301, `/category/${reqPath.slice('/categories/'.length)}${querySuffix}`);
      return;
    }
    if (reqPath.startsWith('/brands/')) {
      res.redirect(301, `/brand/${reqPath.slice('/brands/'.length)}${querySuffix}`);
      return;
    }
    if (reqPath === '/mag' || reqPath.startsWith('/mag/')) {
      const rest = reqPath === '/mag' ? '' : `/${reqPath.slice('/mag/'.length)}`;
      res.redirect(301, `/blog${rest}${querySuffix}`);
      return;
    }

    try {
      const seoSettings = await storage.getSeoSettings();
      const matchedRule = seoSettings.redirects.find(
        (r) => r.isActive && r.fromPath.toLowerCase() === reqPath.toLowerCase()
      );
      if (matchedRule) {
        res.redirect(matchedRule.statusCode === 302 ? 302 : 301, matchedRule.toPath);
        return;
      }
    } catch {
      // Non-fatal
    }

    const isNoindexRoute =
      reqPath === '/admin' ||
      reqPath.startsWith('/admin/') ||
      reqPath === '/account' ||
      reqPath.startsWith('/account/') ||
      reqPath === '/cart' ||
      reqPath === '/checkout' ||
      reqPath.startsWith('/order-confirmed') ||
      reqPath.startsWith('/tracking') ||
      reqPath === '/status' ||
      (reqPath === '/catalog' && typeof req.query.q === 'string' && req.query.q.trim().length > 0);
    if (isNoindexRoute) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  const enableHmr = env.ENABLE_HMR === 'true' && env.DISABLE_HMR !== 'true';
  if (!isProd && !options.disableVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: enableHmr ? undefined : false,
        hmr: enableHmr,
        watch: enableHmr ? {} : null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(indexPath)) {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          const normalized = filePath.replace(/\\/g, '/');
          if (
            normalized.includes('/assets/') &&
            !normalized.includes('/assets/aistudio/') &&
            !normalized.endsWith('/logo-nobg-96.webp') &&
            !normalized.endsWith('/og-logo.png')
          ) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            normalized.includes('/icons/') ||
            normalized.includes('/assets/') ||
            normalized.endsWith('/favicon.svg') ||
            normalized.endsWith('/apple-touch-icon.png') ||
            normalized.endsWith('/manifest.webmanifest')
          ) {
            res.setHeader(
              'Cache-Control',
              'public, max-age=2592000, stale-while-revalidate=86400'
            );
          } else if (normalized.endsWith('/index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
    app.get('*', async (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      try {
        const seoSettings = await storage.getSeoSettings();
        let html = fs.readFileSync(indexPath, 'utf8');
        const siteOrigin = (
          env.VITE_SITE_URL ||
          corsCfg.allowedOrigins.find((o) => !o.includes('admin')) ||
          'https://amir-mobile-store.codenameamir.ir'
        ).replace(/\/+$/, '');
        const parsedRoute = parseSeoRouteFromPath(req.path || '/');
        const [products, categories, brands, blogPost] = await Promise.all([
          parsedRoute.page === 'product'
            ? storage.listProducts({}).catch(() => [])
            : Promise.resolve([]),
          parsedRoute.page === 'category' || parsedRoute.page === 'catalog'
            ? storage.listCategories(false).catch(() => [])
            : Promise.resolve([]),
          parsedRoute.page === 'brand' || parsedRoute.page === 'catalog'
            ? storage.listBrands().catch(() => [])
            : Promise.resolve([]),
          parsedRoute.page === 'blog-detail'
            ? storage
                .listBlogPosts({ page: 1, limit: 200 })
                .then((r) => r.posts.find((p) => p.slug === parsedRoute.slug) || null)
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        const routeMeta = buildServerRouteSeoMeta({
          reqPath: req.path || '/',
          queryCategory: typeof req.query.cat === 'string' ? req.query.cat : undefined,
          queryBrand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
          querySearch: typeof req.query.q === 'string' ? req.query.q : undefined,
          origin: siteOrigin,
          seoSettings,
          categories,
          brands,
          products,
          blogPost,
        });
        html = injectSeoMetaIntoHtml(html, routeMeta);

        const headSnippets: string[] = [];
        const escAttr = (s: string) =>
          s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        if (seoSettings.googleSearchConsoleVerification) {
          headSnippets.push(
            `<meta name="google-site-verification" content="${escAttr(seoSettings.googleSearchConsoleVerification)}" />`
          );
        }
        if (seoSettings.googleAnalyticsId && /^[A-Z0-9-]+$/i.test(seoSettings.googleAnalyticsId)) {
          const gaId = escAttr(seoSettings.googleAnalyticsId);
          headSnippets.push(
            `<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>`,
            `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');</script>`
          );
        }
        if (headSnippets.length > 0) {
          html = html.replace('</head>', `    ${headSnippets.join('\n    ')}\n  </head>`);
        }
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.send(html);
      } catch {
        res.sendFile(indexPath);
      }
    });
  } else if (isAiStudioPreview && !options.disableVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: false,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.get('/', (_req, res) => {
      res.json({
        service: 'amir-mobile-api',
        ok: true,
        health: '/api/health',
      });
    });
  }

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const rawMsg = err instanceof Error ? err.message : String(err);
    console.error(`[Server Error] ${req.method} ${req.path}:`, rawMsg);
    if (err instanceof StoreOperationError || err instanceof StockMovementError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    const hideDetails = isProd && !isAiStudioPreview;
    const looksLikeSqlOrInternal =
      /postgres|supabase|pgrst|relation\s+"|syntax error|column\s+"|constraint\s+"|econnrefused/i.test(
        rawMsg
      );
    res.status(500).json({
      error:
        !hideDetails && err instanceof Error && !looksLikeSqlOrInternal
          ? err.message
          : 'خطای داخلی سرور رخ داد. لطفاً دقایقی دیگر تلاش کنید.',
    });
  });

  return app;
}

const isEntrypoint =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  const portArgIdx = process.argv.indexOf('--port');
  const cliPort =
    portArgIdx >= 0 && process.argv[portArgIdx + 1]
      ? Number(process.argv[portArgIdx + 1])
      : NaN;
  const isAiStudioContainer = Boolean(process.env.APPLET_ID) && !process.env.RENDER;
  const port =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : isAiStudioContainer
      ? 3000
      : Number(process.env.PORT || 3000);
  createServerApp()
    .then((app) => {
      const server = app.listen(port, '0.0.0.0', () => {
        console.log(`Amir Mobile Store server running on http://0.0.0.0:${port}`);
      });
      const shutdown = () => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 2000).unref();
      };
      process.once('SIGTERM', shutdown);
      process.once('SIGINT', shutdown);
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exit(1);
    });
}
