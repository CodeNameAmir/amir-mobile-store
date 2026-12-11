import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;

export const GOOGLE_OAUTH_STATE_COOKIE_NAME = 'google_oauth_state_nonce';
export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

export interface PendingGoogleOAuthState {
  nonceHash: string;
  codeVerifier: string;
  openerOrigin: string;
  expiresAt: number;
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture?: string;
}

const globalOAuthStore = globalThis as typeof globalThis & {
  __amirGoogleOAuthStates?: Map<string, PendingGoogleOAuthState>;
};

const pendingGoogleStates = (globalOAuthStore.__amirGoogleOAuthStates ??= new Map());

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function getGoogleOAuthAppUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = (env['APP_URL'] || '').trim().replace(/\/+$/, '');
  return raw || 'http://localhost:3000';
}

export function getGoogleOAuthRedirectUri(env: NodeJS.ProcessEnv = process.env): string {
  return `${getGoogleOAuthAppUrl(env)}/auth/google/callback`;
}

export function getGoogleOAuthCredentials(env: NodeJS.ProcessEnv = process.env): {
  clientId: string;
  clientSecret: string;
  configured: boolean;
} {
  const clientId = (env['GOOGLE_CLIENT_ID'] || '').trim();
  const clientSecret = (env['GOOGLE_CLIENT_SECRET'] || '').trim();
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function createGoogleOAuthState(openerOrigin: string): {
  state: string;
  nonce: string;
  codeChallenge: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingGoogleStates.entries()) {
    if (entry.expiresAt <= now) {
      pendingGoogleStates.delete(key);
    }
  }
  while (pendingGoogleStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingGoogleStates.keys().next().value;
    if (!oldestKey) break;
    pendingGoogleStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

  pendingGoogleStates.set(state, {
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    openerOrigin,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeGoogleOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { codeVerifier: string; openerOrigin: string } | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingGoogleStates.get(incomingState);
  if (!entry) return null;
  pendingGoogleStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return null;
  }

  return {
    codeVerifier: entry.codeVerifier,
    openerOrigin: entry.openerOrigin,
  };
}

export function clearGoogleOAuthStatesForTest(): void {
  pendingGoogleStates.clear();
}

export function renderGoogleOAuthCallbackHtml(params: {
  success: boolean;
  targetOrigin: string;
  errorMessage?: string;
}): string {
  const payload = params.success
    ? { type: 'GOOGLE_AUTH_SUCCESS' }
    : {
        type: 'GOOGLE_AUTH_ERROR',
        error: params.errorMessage || 'ورود با حساب گوگل ناموفق بود.',
      };

  let safeOrigin = params.targetOrigin;
  try {
    safeOrigin = new URL(params.targetOrigin).origin;
  } catch {
    safeOrigin = '/';
  }

  const safePayloadJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const safeOriginJson = JSON.stringify(safeOrigin).replace(/</g, '\\u003c');
  const accountHref = safeOrigin === '/' ? '/account' : `${safeOrigin}/account`;
  const escapedAccountHref = accountHref
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const statusText = params.success
    ? 'ورود با حساب گوگل با موفقیت انجام شد. این پنجره به‌صورت خودکار بسته می‌شود...'
    : params.errorMessage || 'احراز هویت با گوگل ناموفق بود. می‌توانید این پنجره را ببندید و دوباره تلاش کنید.';
  const escapedStatusText = statusText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="fa" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ورود با حساب گوگل</title>
  </head>
  <body style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;background:#F7F8FA;color:#11161E;text-align:center;">
    <div style="max-width:360px;width:100%;padding:24px;border-radius:16px;background:#FFFFFF;border:1px solid #E4E8EE;">
      <p style="margin:0;font-size:14px;line-height:1.7;">${escapedStatusText}</p>
      <div id="fallback-actions" style="display:none;margin-top:16px;">
        <p style="margin:0 0 12px;font-size:12px;color:#4A5464;line-height:1.6;">
          ${params.success ? 'حساب کاربری شما در صفحه اصلی فروشگاه فعال شده است.' : 'لطفاً این پنجره را ببندید و دوباره امتحان کنید.'}
        </p>
        <button id="close-btn" type="button" style="width:100%;height:42px;border-radius:10px;border:none;background:#1453D6;color:#FFFFFF;font-size:13px;font-weight:600;cursor:pointer;">
          بستن این پنجره
        </button>
        <a href="${escapedAccountHref}" style="display:inline-block;margin-top:12px;font-size:12px;color:#1453D6;text-decoration:none;">
          باز کردن حساب کاربری در همین پنجره
        </a>
      </div>
    </div>
    <script>
      (function () {
        var msg = ${safePayloadJson};
        var targetOrigin = ${safeOriginJson};
        if (window.opener && !window.opener.closed && targetOrigin && targetOrigin !== '/') {
          try {
            window.opener.postMessage(msg, targetOrigin);
          } catch (e) {}
        }
        try {
          window.close();
        } catch (e) {}
        var closeBtn = document.getElementById('close-btn');
        if (closeBtn) {
          closeBtn.addEventListener('click', function () {
            window.close();
          });
        }
        setTimeout(function () {
          var box = document.getElementById('fallback-actions');
          if (box) box.style.display = 'block';
        }, 350);
      })();
    </script>
  </body>
</html>`;
}

export async function exchangeGoogleCodeForUser(params: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
  fetchFn?: typeof fetch;
}): Promise<GoogleUserProfile> {
  const fetcher = params.fetchFn || fetch;

  const tokenResp = await fetcher(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      code_verifier: params.codeVerifier,
      redirect_uri: params.redirectUri,
    }),
    signal: AbortSignal.timeout(12_000),
  });

  const tokenText = await tokenResp.text();
  let tokenData: { access_token?: string; error?: string; error_description?: string } = {};
  try {
    tokenData = JSON.parse(tokenText) as typeof tokenData;
  } catch {
    throw new Error('پاسخ نامعتبر از سرویس توکن گوگل دریافت شد.');
  }

  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'تبادل کد گوگل ناموفق بود.');
  }

  const profileResp = await fetcher(GOOGLE_USERINFO_URL, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${tokenData.access_token}`,
    },
    signal: AbortSignal.timeout(12_000),
  });

  const profileText = await profileResp.text();
  let profileData: {
    sub?: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
    given_name?: string;
    picture?: string;
  } = {};
  try {
    profileData = JSON.parse(profileText) as typeof profileData;
  } catch {
    throw new Error('پاسخ نامعتبر از سرویس اطلاعات کاربر گوگل دریافت شد.');
  }

  if (!profileResp.ok || !profileData.email) {
    throw new Error('دریافت اطلاعات حساب گوگل با خطا مواجه شد.');
  }

  const emailVerified =
    profileData.email_verified === true || profileData.email_verified === 'true';

  return {
    sub: String(profileData.sub || ''),
    email: String(profileData.email).trim().toLowerCase(),
    emailVerified,
    name: String(profileData.name || profileData.given_name || '').trim(),
    picture: typeof profileData.picture === 'string' ? profileData.picture.trim() : undefined,
  };
}
