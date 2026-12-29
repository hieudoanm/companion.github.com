/**
 * E2E screenshot capture — renders the static export (out/) in headless
 * Chromium and saves deterministic 16:9 PNGs into ../screenshots/.
 *
 * Serves `out/` directly — the desktop app build has no basePath. GitHub API
 * traffic is mocked, so no token or network access is needed.
 *
 * Usage: pnpm e2e:screenshots   (run `pnpm build` first if out/ is stale)
 * Options:
 *   APP_ORIGIN=http://localhost:3200  capture a running dev server instead
 *   PLAYWRIGHT_PKG=/abs/path/to/pkg   use an external playwright install
 */

import { createServer } from 'node:http';
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { installGitHubMocks } from './github-mocks.mjs';

const require = createRequire(import.meta.url);
let chromium;
for (const spec of [
  'playwright',
  '@playwright/test',
  process.env.PLAYWRIGHT_PKG,
].filter(Boolean)) {
  try {
    ({ chromium } = require(spec));
    break;
  } catch {
    // try next candidate
  }
}
if (!chromium) {
  console.error(
    'playwright not found — run `pnpm add -D playwright` in this package'
  );
  process.exit(1);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url)); // package root
const OUT_DIR = join(ROOT, 'out');
const SHOTS_DIR = process.env.SHOTS_DIR
  ? normalize(process.env.SHOTS_DIR)
  : join(ROOT, 'screenshots');
const LIGHT_THEME = 'githubcompanion-light';
const TOKEN_KEY = 'githubcompanion-gh-token';
const THEME_KEY = 'githubcompanion-theme';
const MOCK_TOKEN = 'gho_screenshot_mock_token';

const PAGES = [
  { path: '/', name: 'home', ready: 'Your GitHub workspace' },
  {
    path: '/apps/dashboard/',
    name: 'dashboard-repositories',
    ready: 'companion.github.com',
  },
  {
    path: '/apps/dashboard/pulls/',
    name: 'dashboard-pulls',
    ready: 'Squash & merge',
  },
  {
    path: '/apps/dashboard/issues/',
    name: 'dashboard-issues',
    ready: 'Not planned',
  },
  {
    path: '/apps/dashboard/actions/',
    name: 'dashboard-actions',
    ready: 'macOS job',
  },
  {
    path: '/apps/dashboard/artifacts/',
    name: 'dashboard-artifacts',
    ready: 'coverage-report',
  },
  {
    path: '/apps/dashboard/releases/',
    name: 'dashboard-releases',
    ready: 'GitHub Companion v1.2',
  },
  {
    path: '/apps/wrapped/',
    name: 'wrapped',
    ready: 'Total contributions',
  },
  {
    path: '/apps/wrapped/',
    name: 'wrapped-story',
    ready: 'Total contributions',
    story: true,
  },
  { path: '/apps/following/', name: 'following', ready: 'My Following' },
];

const VIEWPORT = { width: 1600, height: 900 }; // 16:9

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const resolveFile = async (urlPath) => {
  let file = normalize(join(OUT_DIR, decodeURIComponent(urlPath)));
  if (!file.startsWith(OUT_DIR)) return null;
  const fileStat = await stat(file).catch(() => null);
  if (fileStat?.isDirectory()) {
    const index = join(file, 'index.html');
    file = (await stat(index).catch(() => null))?.isFile()
      ? index
      : `${file}.html`;
  } else if (!extname(file)) file += '.html';
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
};

const serve = () =>
  new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const file = await resolveFile(new URL(req.url, 'http://x').pathname);
      if (!file) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      });
      res.end(await readFile(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });

const externalOrigin = process.env.APP_ORIGIN?.replace(/\/$/, '');
let server = null;
let base = externalOrigin;
if (!base) {
  if (!(await stat(join(OUT_DIR, 'index.html')).catch(() => null))?.isFile()) {
    console.error('out/index.html not found — run `pnpm build` first');
    process.exit(1);
  }
  server = await serve();
  base = `http://127.0.0.1:${server.address().port}`;
}

try {
  await rm(SHOTS_DIR, { recursive: true, force: true });
  await mkdir(SHOTS_DIR, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
  });

  await installGitHubMocks(page);
  await page.addInitScript(
    ({ tokenKey, themeKey, token, theme }) => {
      localStorage.setItem(tokenKey, token);
      localStorage.setItem(themeKey, theme);
      document.documentElement.dataset.theme = theme;
    },
    {
      tokenKey: TOKEN_KEY,
      themeKey: THEME_KEY,
      token: MOCK_TOKEN,
      theme: LIGHT_THEME,
    }
  );

  const hideNoise = async () => {
    await page.addStyleTag({
      content: `
        nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }
        *, *::before, *::after {
          animation-duration: 0.001s !important;
          animation-delay: 0s !important;
          transition-duration: 0.001s !important;
          scroll-behavior: auto !important;
          caret-color: transparent !important;
        }
      `,
    });
  };

  for (const [i, spec] of PAGES.entries()) {
    const url = `${base}${spec.path}`;
    const response = await page.goto(url, { waitUntil: 'load' });
    if (!response || !response.ok()) {
      throw new Error(`${url} → HTTP ${response?.status()}`);
    }
    await page
      .getByText(spec.ready, { exact: false })
      .first()
      .waitFor({ timeout: 30_000 });
    await hideNoise();
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(450);

    if (spec.story) {
      await page.getByRole('button', { name: /view stories/i }).click();
      await page.getByRole('button', { name: /pause stories/i }).click();
      await page.locator('#story-frame').waitFor({ timeout: 10_000 });
      await hideNoise();
      await page.mouse.move(800, 450);
      await page.waitForTimeout(250);
    }

    const file = `${String(i).padStart(2, '0')}-${spec.name}.png`;
    await page.screenshot({ path: join(SHOTS_DIR, file) });
    console.log(`saved screenshots/${file} (${url})`);
  }

  await browser.close();
} finally {
  server?.close();
}
