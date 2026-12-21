// READ-ONLY deployment smoke test. Visits every route, records console errors,
// page errors, and failed network requests. Does not modify any site code.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://localhost:5173';

const PUBLIC_ROUTES = [
  '/', '/about', '/pricing', '/contact', '/faqs', '/how-it-works',
  '/industries', '/terms', '/privacy', '/login', '/signup', '/verify-otp',
  '/forgot-password', '/reset-password',
];

// Protected routes: should redirect to /login, never crash.
const PROTECTED_ROUTES = [
  '/dashboard', '/buyer/dashboard', '/buyer/orders', '/buyer/checkout',
  '/buyer/prebooking', '/shipper/dashboard', '/shipper/shipments',
  '/driver/dashboard', '/driver/wallet', '/admin/dashboard',
  '/admin/live-map', '/agency', '/complaints', '/onboarding',
  '/this-page-does-not-exist',
];

const IGNORE = [
  /Download the React DevTools/i,
  /google.*maps.*(key|ApiNotActivated)/i,
  /Failed to load resource.*favicon/i,
];

async function visit(page, route, findings) {
  const consoleErrors = [];
  const pageErrors = [];
  const failed = [];

  const onConsole = (msg) => {
    if (msg.type() === 'error' && !IGNORE.some((r) => r.test(msg.text()))) {
      consoleErrors.push(msg.text().slice(0, 300));
    }
  };
  const onPageError = (err) => pageErrors.push(String(err.message).slice(0, 300));
  const onFailed = (req) => {
    const url = req.url();
    if (IGNORE.some((r) => r.test(url))) return;
    failed.push(`${req.failure()?.errorText || 'FAILED'} ${url.slice(0, 160)}`);
  };

  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('requestfailed', onFailed);

  let status = null;
  try {
    const resp = await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 45000 });
    status = resp ? resp.status() : null;
  } catch (e) {
    pageErrors.push(`NAVIGATION: ${e.message.slice(0, 200)}`);
  }

  await page.waitForTimeout(1200);

  page.off('console', onConsole);
  page.off('pageerror', onPageError);
  page.off('requestfailed', onFailed);

  const finalUrl = page.url().replace(BASE, '') || '/';
  const bodyText = (await page.textContent('body').catch(() => '')) || '';

  findings.push({
    route,
    status,
    finalUrl,
    redirected: finalUrl !== route,
    bodyLen: bodyText.trim().length,
    blankPage: bodyText.trim().length < 40,
    hasBuildPlaceholder: /Page under construction/i.test(bodyText),
    consoleErrors,
    pageErrors,
    failed,
  });
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch();
  } catch {
    browser = await chromium.launch({ channel: 'chrome' });
  }
  const findings = [];

  for (const route of PUBLIC_ROUTES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await visit(page, route, findings);
    await ctx.close();
  }

  for (const route of PROTECTED_ROUTES) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await visit(page, route, findings);
    await ctx.close();
  }

  // Mobile viewport pass on the most important pages
  for (const route of ['/', '/pricing', '/login', '/signup']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const page = await ctx.newPage();
    const before = findings.length;
    await visit(page, route, findings);
    findings[before].route = `${route} (mobile)`;
    await ctx.close();
  }

  await browser.close();

  let problems = 0;
  for (const f of findings) {
    const bad =
      f.pageErrors.length || f.consoleErrors.length || f.blankPage || f.failed.length || f.status !== 200;
    if (bad) problems++;
    console.log('='.repeat(78));
    console.log(`${bad ? 'PROBLEM' : 'OK     '} ${f.route}  ->  HTTP ${f.status}  final=${f.finalUrl}${f.redirected ? ' (redirected)' : ''}`);
    if (f.blankPage) console.log(`  BLANK/RENDERING: body text length ${f.bodyLen}`);
    if (f.hasBuildPlaceholder) console.log('  PLACEHOLDER: shows "Page under construction"');
    f.pageErrors.forEach((e) => console.log(`  JS-PAGE-ERROR: ${e}`));
    f.consoleErrors.forEach((e) => console.log(`  CONSOLE-ERROR: ${e}`));
    f.failed.forEach((e) => console.log(`  REQ-FAILED: ${e}`));
  }

  console.log('='.repeat(78));
  console.log(`TOTAL ROUTES TESTED: ${findings.length}   ROUTES WITH PROBLEMS: ${problems}`);
})();
