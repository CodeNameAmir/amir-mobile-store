import {execSync} from 'child_process';
import fs from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function copyIndexTo404Plugin(): Plugin {
  return {
    name: 'copy-index-to-404',
    closeBundle() {
      const rootDir = import.meta.dirname;
      const distDir = path.resolve(rootDir, 'dist');
      const indexFile = path.join(distDir, 'index.html');
      const fallbackFile = path.join(distDir, '404.html');
      if (!fs.existsSync(indexFile)) return;
      fs.copyFileSync(indexFile, fallbackFile);

      // Materialize static HTML entry points for key crawlable routes so object-storage
      // hosts (ArvanCloud S3 / GitHub Pages) serve HTTP 200 instead of 403/404 on direct visits.
      const routePaths = new Set<string>([
        'catalog',
        'brands',
        'compare',
        'installments',
        'blog',
        'faq',
        'about',
        'contact',
        'terms',
        'privacy',
        'cart',
        'checkout',
        'tracking',
        'account',
      ]);

      try {
        const catalogSrc = fs.readFileSync(path.join(rootDir, 'src/data/catalog.ts'), 'utf8');
        for (const m of catalogSrc.matchAll(/slug:\s*'([^']+)'/g)) {
          if (m[1]) routePaths.add(`category/${m[1]}`);
        }
        const brandsBlockMatch = catalogSrc.match(/export const DEFAULT_BRANDS[\s\S]*?\];/);
        if (brandsBlockMatch) {
          for (const m of brandsBlockMatch[0].matchAll(/id:\s*'([^']+)'/g)) {
            if (m[1]) routePaths.add(`brand/${m[1]}`);
          }
        }
      } catch {
        // Optional catalog seed
      }

      try {
        const storeDataSrc = fs.readFileSync(path.join(rootDir, 'server/storeData.ts'), 'utf8');
        const prodStart = storeDataSrc.indexOf('export const DEFAULT_DEV_PRODUCTS');
        const prodEnd = storeDataSrc.indexOf('export const VALID_STOCK_MOVEMENT_TYPES');
        if (prodStart >= 0 && prodEnd > prodStart) {
          for (const m of storeDataSrc.slice(prodStart, prodEnd).matchAll(/slug:\s*'([^']+)'/g)) {
            if (m[1]) routePaths.add(`product/${m[1]}`);
          }
        }
        const blogStart = storeDataSrc.indexOf('export const DEFAULT_DEV_BLOG_POSTS');
        if (blogStart >= 0) {
          for (const m of storeDataSrc.slice(blogStart).matchAll(/slug:\s*'([^']+)'/g)) {
            if (m[1]) routePaths.add(`blog/${m[1]}`);
          }
        }
      } catch {
        // Optional server seed
      }

      for (const rel of routePaths) {
        const safeRel = rel.replace(/^\/+|\/+$/g, '');
        if (!safeRel || safeRel.includes('..')) continue;
        const targetDir = path.join(distDir, safeRel);
        if (fs.existsSync(targetDir) && !fs.statSync(targetDir).isDirectory()) continue;
        fs.mkdirSync(targetDir, { recursive: true });
        fs.copyFileSync(indexFile, path.join(targetDir, 'index.html'));
      }
    },
  };
}

function generateSitemapPlugin(): Plugin {
  return {
    name: 'generate-static-sitemap',
    closeBundle() {
      const rootDir = import.meta.dirname;
      const distDir = path.resolve(rootDir, 'dist');
      if (!fs.existsSync(distDir)) return;

      const siteOrigin = (
        process.env.VITE_SITE_URL || 'https://amir-mobile-store.codenameamir.ir'
      ).replace(/\/+$/, '');
      const today = new Date().toISOString().slice(0, 10);
      const xmlEscape = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

      const staticRoutes: Array<{ path: string; changefreq: string; priority: string }> = [
        { path: '/', changefreq: 'daily', priority: '1.0' },
        { path: '/catalog', changefreq: 'daily', priority: '0.9' },
        { path: '/brands', changefreq: 'weekly', priority: '0.8' },
        { path: '/compare', changefreq: 'weekly', priority: '0.8' },
        { path: '/installments', changefreq: 'weekly', priority: '0.8' },
        { path: '/blog', changefreq: 'daily', priority: '0.9' },
        { path: '/faq', changefreq: 'monthly', priority: '0.7' },
        { path: '/about', changefreq: 'monthly', priority: '0.6' },
        { path: '/contact', changefreq: 'monthly', priority: '0.6' },
        { path: '/terms', changefreq: 'monthly', priority: '0.5' },
        { path: '/privacy', changefreq: 'monthly', priority: '0.4' },
      ];

      const categorySlugs = new Set<string>();
      const brandSlugs = new Set<string>();
      const productSlugs = new Set<string>();
      const blogSlugs = new Set<string>();

      try {
        const catalogSrc = fs.readFileSync(path.join(rootDir, 'src/data/catalog.ts'), 'utf8');
        const catStart = catalogSrc.indexOf('export const CATEGORY_ITEMS');
        const catEnd = catalogSrc.indexOf('export const DEFAULT_BRANDS');
        if (catStart >= 0 && catEnd > catStart) {
          for (const m of catalogSrc.slice(catStart, catEnd).matchAll(/slug:\s*'([^']+)'/g)) {
            if (m[1]) categorySlugs.add(m[1]);
          }
        }
        const brandEnd = catalogSrc.indexOf('export function resolveBlogCoverImage');
        if (catEnd >= 0 && brandEnd > catEnd) {
          for (const m of catalogSrc.slice(catEnd, brandEnd).matchAll(/id:\s*'([^']+)'/g)) {
            if (m[1]) brandSlugs.add(m[1]);
          }
        }
      } catch {
        // Optional catalog seed
      }

      try {
        const storeDataSrc = fs.readFileSync(path.join(rootDir, 'server/storeData.ts'), 'utf8');
        const productsSectionStart = storeDataSrc.indexOf('export const DEFAULT_DEV_PRODUCTS');
        const productsSectionEnd = storeDataSrc.indexOf('export const VALID_STOCK_MOVEMENT_TYPES');
        if (productsSectionStart >= 0 && productsSectionEnd > productsSectionStart) {
          const productsBlock = storeDataSrc.slice(productsSectionStart, productsSectionEnd);
          for (const m of productsBlock.matchAll(/slug:\s*'([^']+)'/g)) {
            if (m[1]) productSlugs.add(m[1]);
          }
        }
        const blogSectionStart = storeDataSrc.indexOf('export const DEFAULT_DEV_BLOG_POSTS');
        if (blogSectionStart >= 0) {
          const blogBlock = storeDataSrc.slice(blogSectionStart);
          for (const m of blogBlock.matchAll(/slug:\s*'([^']+)'/g)) {
            if (m[1]) blogSlugs.add(m[1]);
          }
        }
      } catch {
        // Fallback silently if server/storeData.ts is unavailable
      }

      try {
        const digikalaSrc = fs.readFileSync(
          path.join(rootDir, 'src/data/digikalaProducts.ts'),
          'utf8'
        );
        const digiProdStart = digikalaSrc.indexOf('export const DIGIKALA_EXTRA_PRODUCTS');
        if (digiProdStart >= 0) {
          const digiBlock = digikalaSrc.slice(digiProdStart);
          for (const m of digiBlock.matchAll(/"slug":\s*"([^"]+)"/g)) {
            if (m[1]) productSlugs.add(m[1]);
          }
        }
      } catch {
        // Optional extra products seed
      }

      const seenLocs = new Set<string>();
      const urls: string[] = [];
      const pushUrl = (loc: string, changefreq: string, priority: string) => {
        if (seenLocs.has(loc)) return;
        seenLocs.add(loc);
        urls.push(
          `  <url>\n    <loc>${xmlEscape(loc)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
        );
      };

      for (const route of staticRoutes) {
        pushUrl(`${siteOrigin}${route.path}`, route.changefreq, route.priority);
      }
      for (const slug of categorySlugs) {
        pushUrl(`${siteOrigin}/category/${encodeURIComponent(slug)}`, 'daily', '0.85');
      }
      for (const slug of brandSlugs) {
        pushUrl(`${siteOrigin}/brand/${encodeURIComponent(slug)}`, 'weekly', '0.8');
      }
      for (const slug of productSlugs) {
        pushUrl(`${siteOrigin}/product/${encodeURIComponent(slug)}`, 'daily', '0.85');
      }
      for (const slug of blogSlugs) {
        pushUrl(`${siteOrigin}/blog/${encodeURIComponent(slug)}`, 'weekly', '0.7');
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
      fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
    },
  };
}

function readGit(command: string): string | null {
  try {
    const out = execSync(command, {stdio: ['ignore', 'pipe', 'ignore']})
      .toString()
      .trim();
    return out || null;
  } catch {
    return null;
  }
}

function resolveBuildCommitInfo() {
  const commitSha =
    process.env.VITE_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    readGit('git rev-parse HEAD');
  const branch =
    process.env.VITE_GIT_BRANCH ||
    process.env.GITHUB_REF_NAME ||
    readGit('git rev-parse --abbrev-ref HEAD');
  const repository =
    process.env.VITE_GITHUB_REPO ||
    process.env.GITHUB_REPOSITORY ||
    readGit('git remote get-url origin');
  const commitMessage =
    process.env.VITE_GIT_COMMIT_MESSAGE || readGit('git log -1 --pretty=%s');
  const commitAuthor =
    process.env.VITE_GIT_COMMIT_AUTHOR || readGit('git log -1 --pretty=%an');
  const commitDate =
    process.env.VITE_GIT_COMMIT_DATE || readGit('git log -1 --pretty=%cI');
  const runNumber =
    process.env.VITE_GITHUB_RUN_NUMBER || process.env.GITHUB_RUN_NUMBER || null;
  const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const source =
    process.env.GITHUB_ACTIONS === 'true'
      ? 'github-actions'
      : commitSha
      ? 'git-local'
      : 'local-preview';

  return {
    commitSha,
    branch,
    repository,
    serverUrl,
    commitMessage,
    commitAuthor,
    commitDate,
    runNumber,
    builtAt: new Date().toISOString(),
    source,
  };
}

export default defineConfig(() => {
  const buildInfo = resolveBuildCommitInfo();

  return {
    // Root-absolute base ensures nested SPA routes resolve scripts and assets cleanly (override via VITE_BASE_PATH for subpath hosting)
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss(), copyIndexTo404Plugin(), generateSitemapPlugin()],
    define: {
      __APP_BUILD_INFO__: JSON.stringify(buildInfo),
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('node_modules/react-dom/') || id.includes('node_modules/react/')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('node_modules/@supabase/')) {
              return 'vendor-supabase';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    server: {
      allowedHosts: true as const,
      ws: process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true' ? undefined : false,
      hmr: process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true'
          ? {}
          : null,
    },
  };
});
