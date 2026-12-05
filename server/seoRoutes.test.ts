import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createServerApp } from '../server.ts';
import { createMemoryAuthStorage, hashPassword } from './authStore.ts';

const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const STOREFRONT_ORIGIN = 'https://amir-mobile-store.codenameamir.ir';
const ADMIN_ORIGIN = 'https://admin-panel-ams.codenameamir.ir';

function createCookieJar() {
  const cookies = new Map<string, string>();
  return {
    capture(res: Response) {
      const setCookies =
        typeof res.headers.getSetCookie === 'function'
          ? res.headers.getSetCookie()
          : res.headers.get('set-cookie')
          ? [res.headers.get('set-cookie')!]
          : [];
      for (const raw of setCookies) {
        const firstPart = raw.split(';')[0] || '';
        const eqIdx = firstPart.indexOf('=');
        if (eqIdx <= 0) continue;
        const name = firstPart.slice(0, eqIdx).trim();
        const value = firstPart.slice(eqIdx + 1).trim();
        if (!value || raw.toLowerCase().includes('max-age=0')) {
          cookies.delete(name);
        } else {
          cookies.set(name, value);
        }
      }
    },
    header(): string {
      return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    },
  };
}

test('SEO infrastructure: sitemap.xml, robots.txt, 301/302 redirects, X-Robots-Tag, Web Vitals, and Admin SEO APIs', async () => {
  const storage = createMemoryAuthStorage();
  const adminPassword = 'AdminSeoSecret2026!';
  await storage.createUser({
    email: 'seo-admin@codenameamir.ir',
    fullName: 'مدیر سئو',
    phone: '09120007777',
    passwordHash: hashPassword(adminPassword),
    role: 'admin',
  });

  const app = await createServerApp({
    env: {
      NODE_ENV: 'production',
      AUTH_SESSION_SECRET: TEST_SECRET,
      CORS_ORIGIN: `${STOREFRONT_ORIGIN},${ADMIN_ORIGIN}`,
    },
    storage,
    disableVite: true,
    sendEmail: async () => ({ sent: true, provider: 'resend', emailId: 'seo-test' }),
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const jar = createCookieJar();
  const adminJson = async (path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Forwarded-Proto': 'https',
      Origin: ADMIN_ORIGIN,
      ...(jar.header() ? { Cookie: jar.header() } : {}),
      ...(init.headers as Record<string, string> | undefined),
    };
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
    jar.capture(res);
    const body = await res.json().catch(() => null);
    return { res, body };
  };

  try {
    // 1. Admin login
    const login = await adminJson('/api/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'seo-admin@codenameamir.ir', password: adminPassword }),
    });
    assert.equal(login.res.status, 200);
    assert.equal(login.body.user.role, 'admin');

    // 2. Dynamic /robots.txt
    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert.match(robotsTxt, /User-agent: \*/);
    assert.match(robotsTxt, /Allow: \//);
    assert.match(robotsTxt, /Disallow: \/account/);
    assert.match(robotsTxt, /Sitemap: https:\/\/amir-mobile-store\.codenameamir\.ir\/sitemap\.xml/);

    // 3. Dynamic /sitemap.xml includes semantic categories, brands, products, blog
    const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    const sitemapXml = await sitemapRes.text();
    assert.match(sitemapXml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.match(sitemapXml, /\/category\/phones<\/loc>/);
    assert.match(sitemapXml, /\/brands<\/loc>/);
    assert.match(sitemapXml, /\/brand\/apple<\/loc>/);
    assert.match(sitemapXml, /\/product\/iphone-16-pro-max<\/loc>/);

    // Flag a product noindex and confirm it is omitted from sitemap.xml
    await adminJson('/api/admin/products/iphone-16-pro-max', {
      method: 'PATCH',
      body: JSON.stringify({ noindex: true }),
    });
    const sitemapAfterNoindex = await (await fetch(`${baseUrl}/sitemap.xml`)).text();
    assert.equal(sitemapAfterNoindex.includes('/product/iphone-16-pro-max</loc>'), false);

    // Restore indexability
    await adminJson('/api/admin/products/iphone-16-pro-max', {
      method: 'PATCH',
      body: JSON.stringify({ noindex: false }),
    });

    // 4. Legacy 301 redirects
    const legacyChecks: Array<[string, string]> = [
      ['/products/iphone-16-pro-max', '/product/iphone-16-pro-max'],
      ['/categories/phones', '/category/phones'],
      ['/brands/apple', '/brand/apple'],
      ['/mag', '/blog'],
    ];
    for (const [fromPath, expectedLocation] of legacyChecks) {
      const r = await fetch(`${baseUrl}${fromPath}`, { redirect: 'manual' });
      assert.equal(r.status, 301, `Expected 301 for ${fromPath}`);
      assert.equal(r.headers.get('location'), expectedLocation);
    }

    // 5. Save custom SEO settings (GSC, GA4, custom disallow, custom 302 redirect)
    const saveSettings = await adminJson('/api/admin/seo/settings', {
      method: 'PUT',
      body: JSON.stringify({
        googleSearchConsoleVerification: 'verify-gsc-amir-2026',
        googleAnalyticsId: 'G-AMIR12345',
        robotsDisallowPaths: ['/account', '/cart', '/private-promo'],
        redirects: [
          {
            id: 'r-custom-1',
            fromPath: '/old-iphone-landing',
            toPath: '/product/iphone-16-pro-max',
            statusCode: 302,
            isActive: true,
          },
        ],
      }),
    });
    assert.equal(saveSettings.res.status, 200);
    assert.equal(saveSettings.body.seoSettings.googleSearchConsoleVerification, 'verify-gsc-amir-2026');
    assert.equal(saveSettings.body.seoSettings.googleAnalyticsId, 'G-AMIR12345');

    // Public store config exposes seoSettings
    const storeConfig = await (
      await fetch(`${baseUrl}/api/store/config`, { headers: { Origin: STOREFRONT_ORIGIN } })
    ).json();
    assert.equal(storeConfig.settings.seoSettings.googleAnalyticsId, 'G-AMIR12345');

    // Updated robots.txt reflects /private-promo
    const updatedRobots = await (await fetch(`${baseUrl}/robots.txt`)).text();
    assert.match(updatedRobots, /Disallow: \/private-promo/);

    // Custom 302 redirect triggers
    const customRedirect = await fetch(`${baseUrl}/old-iphone-landing`, { redirect: 'manual' });
    assert.equal(customRedirect.status, 302);
    assert.equal(customRedirect.headers.get('location'), '/product/iphone-16-pro-max');

    // 6. X-Robots-Tag: noindex, nofollow on private/search routes
    for (const privatePath of ['/account', '/cart', '/catalog?q=iphone']) {
      const resp = await fetch(`${baseUrl}${privatePath}`);
      assert.equal(
        resp.headers.get('x-robots-tag'),
        'noindex, nofollow',
        `Expected X-Robots-Tag on ${privatePath}`
      );
    }

    // 7. Web Vitals collection + Admin summary
    const vitalPost = await fetch(`${baseUrl}/api/seo/vitals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: STOREFRONT_ORIGIN },
      body: JSON.stringify({
        name: 'LCP',
        value: 1450,
        rating: 'good',
        path: '/product/iphone-16-pro-max',
        deviceType: 'mobile',
      }),
    });
    assert.equal(vitalPost.status, 202);

    const vitalsSummary = await adminJson('/api/admin/seo/vitals');
    assert.equal(vitalsSummary.res.status, 200);
    assert.equal(vitalsSummary.body.totalSamples, 1);
    const lcpRow = vitalsSummary.body.summary.find((s: { name: string }) => s.name === 'LCP');
    assert.equal(lcpRow.latestValue, 1450);
    assert.equal(lcpRow.p75Value, 1450);

    // 8. Admin technical SEO audit endpoint
    const auditRes = await adminJson('/api/admin/seo/audit');
    assert.equal(auditRes.res.status, 200);
    assert.ok(auditRes.body.summary.totalChecked > 0);
    assert.ok(Array.isArray(auditRes.body.issues));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
