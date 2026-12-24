// Boot smoke-test for the three web apps: every page must load with no script error,
// no CSP violation and no request to a host outside the allow-list, with the backend mocked.
//   node --test tests/ui/           (YL_CAPTAIN_DIR=<captain checkout> to include captain/admin)
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const RIDER = path.resolve(__dirname, '../..');
const CAPTAIN = process.env.YL_CAPTAIN_DIR || path.resolve(RIDER, '../captain');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const ALLOWED = [/^http:\/\/127\.0\.0\.1:/, /^https:\/\/lwlnavdeagdosnmbjiyr\.supabase\.co\//, /^wss:\/\/lwlnavdeagdosnmbjiyr\.supabase\.co\//, /^https:\/\/tiles\.openfreemap\.org\//, /^https:\/\/tile\.openstreetmap\.org\//, /^https:\/\/router\.project-osrm\.org\//, /^https:\/\/nominatim\.openstreetmap\.org\//, /^data:/, /^blob:/];

function serve(root) {
  return new Promise((res) => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, path.normalize(p));
      if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

let browser, servers = {};
before(async () => {
  browser = await chromium.launch();
  servers.rider = await serve(RIDER);
  if (fs.existsSync(path.join(CAPTAIN, 'admin.html'))) servers.captain = await serve(CAPTAIN);
});
after(async () => { await browser?.close(); for (const s of Object.values(servers)) s.close(); });

async function boot(server, page_) {
  const ctx = await browser.newContext({ locale: 'ar', serviceWorkers: 'block', viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  const problems = [], foreign = [];
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) problems.push('csp: ' + m.text()); });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('http://127.0.0.1')) return route.continue();
    if (!ALLOWED.some((re) => re.test(u))) foreign.push(u);
    if (/supabase\.co\/auth\/v1\/user/.test(u)) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"message":"no session"}' });
    if (/supabase\.co\/rest\/v1\//.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    return route.fulfill({ status: 204, body: '' });
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/${page_}`, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const text = (await page.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('input,button')].map((e) => e.placeholder || e.textContent).join(' '))).trim();
  await ctx.close();
  return { problems, foreign, text };
}

for (const [app, pages] of Object.entries({ rider: ['index.html', 'track.html', 'about.html', 'terms.html'], captain: ['index.html', 'admin.html', 'admin-topup.html', 'terms.html', 'staging/index.html'] })) {
  for (const p of pages) {
    test(`${app}/${p} boots clean`, async (t) => {
      if (!servers[app]) return t.skip('checkout not present');
      const r = await boot(servers[app], p);
      assert.deepStrictEqual(r.problems, [], 'script errors / CSP violations');
      assert.deepStrictEqual(r.foreign, [], 'requests to hosts outside the allow-list');
      assert.ok(r.text.length > 5, 'page rendered something');
    });
  }
}
