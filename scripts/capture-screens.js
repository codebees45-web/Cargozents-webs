const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT_DIR = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(ROOT_DIR, '.env.screenshots') });

const BASE_URL = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const API_URL = (process.env.API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT_DIR, 'screenshots');
const MAX_BYTES = 5 * 1024 * 1024;

const ACCOUNTS = {
  buyer: {
    email: process.env.BUYER_EMAIL,
    password: process.env.BUYER_PASSWORD,
  },
  shipper: {
    email: process.env.SHIPPER_EMAIL,
    password: process.env.SHIPPER_PASSWORD,
  },
  driver: {
    email: process.env.DRIVER_EMAIL,
    password: process.env.DRIVER_PASSWORD,
  },
  agency: {
    email: process.env.AGENCY_EMAIL,
    password: process.env.AGENCY_PASSWORD,
  },
};

const captured = [];
const skipped = [];

async function apiLogin(creds) {
  if (!creds?.email || !creds?.password) return null;
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: creds.email, password: creds.password }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.token ? data : null;
}

async function simulateLiveDriverPing(driverToken) {
  if (!driverToken) return;
  const coords = [
    [79.10, 12.91],
    [79.1325, 12.9165],
  ];
  for (const coordinates of coords) {
    await fetch(`${API_URL}/drivers/location`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${driverToken}`,
      },
      body: JSON.stringify({ coordinates, accuracy: 12 }),
    }).catch(() => {});
  }
}

async function loginUI(page, creds) {
  if (!creds?.email || !creds?.password) {
    throw new Error('Missing credentials in .env.screenshots');
  }
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('input[name="email"], input[type="email"]', { timeout: 15000 });
  await page.fill('input[name="email"], input[type="email"]', creds.email);
  await page.fill('input[name="password"], input[type="password"]', creds.password);
  await page.click('button[type="submit"]');
  try {
    await page.waitForFunction(() => !window.location.pathname.endsWith('/login'), null, { timeout: 20000 });
  } catch (err) {
    const txt = await page.locator('body').innerText().catch(() => '');
    throw new Error(`Login failed for ${creds.email}: ${err.message} | Body: ${txt.slice(0, 200).replace(/\s+/g, ' ')}`);
  }
  await page.waitForTimeout(1000);
}

async function maskSensitive(page) {
  await page.evaluate(() => {
    document.querySelectorAll('input[type="password"]').forEach((el) => {
      el.value = '********';
      el.style.filter = 'blur(4px)';
    });

    const emailRe = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    const phoneRe = /(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
    const tokenRe = /\b(eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|rzp_(?:test|live)_[A-Za-z0-9]+|AIza[0-9A-Za-z_-]{20,})\b/g;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (!node.nodeValue) continue;
      let text = node.nodeValue;
      let changed = false;
      if (emailRe.test(text)) {
        text = text.replace(emailRe, 'demo@cargozents.test');
        changed = true;
      }
      if (phoneRe.test(text)) {
        text = text.replace(phoneRe, '+91 90000 00000');
        changed = true;
      }
      if (tokenRe.test(text)) {
        text = text.replace(tokenRe, '[REDACTED]');
        changed = true;
      }
      if (changed) node.nodeValue = text;
    }
  });
}

async function waitForLeaflet(page) {
  await page.waitForSelector('.leaflet-container', { timeout: 15000 });
  await page.waitForSelector('.leaflet-marker-icon', { timeout: 15000 }).catch(() => {});
  await page.waitForFunction(
    () => {
      const tiles = Array.from(document.querySelectorAll('.leaflet-tile'));
      return tiles.length > 0 && tiles.every((img) => img.complete && img.naturalWidth > 0);
    },
    { timeout: 15000 }
  ).catch(() => {});
  await page.waitForTimeout(800);
}

async function saveShot(page, filename, { fullPage = true } = {}) {
  await maskSensitive(page);
  const outPath = path.join(OUT_DIR, filename);
  await page.screenshot({ path: outPath, fullPage });
  const size = fs.statSync(outPath).size;
  if (size > MAX_BYTES) {
    // Re-capture viewport-only if fullPage exceeded 5 MB
    await page.screenshot({ path: outPath, fullPage: false });
  }
  const finalSize = fs.statSync(outPath).size;
  captured.push({ filename, sizeKB: Math.round(finalSize / 1024) });
  console.log(`Captured: ${filename} (${Math.round(finalSize / 1024)} KB)`);
}

async function runCapture(name, fn) {
  try {
    await fn();
  } catch (err) {
    skipped.push({ filename: name, reason: err.message });
    console.warn(`Skipped: ${name} -> ${err.message}`);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Verify frontend is reachable
  const probe = await fetch(BASE_URL).catch(() => null);
  if (!probe || !probe.ok) {
    throw new Error(`Frontend not reachable at ${BASE_URL}. Start frontend & backend first.`);
  }

  // Wait for backend to respond on /health, then simulate a live driver GPS ping
  for (let i = 0; i < 10; i++) {
    const h = await fetch(`${API_URL}/health`).catch(() => null);
    if (h?.ok) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const driverAuth = await apiLogin(ACCOUNTS.driver).catch(() => null);
  await simulateLiveDriverPing(driverAuth?.token);

  const buyerAuth = await apiLogin(ACCOUNTS.buyer);
  console.log('buyerAuth ok:', !!buyerAuth?.token);
  let buyerOrderId = null;
  let shipmentId = null;
  if (buyerAuth?.token) {
    const ordersRes = await fetch(`${API_URL}/orders/my-orders`, {
      headers: { Authorization: `Bearer ${buyerAuth.token}` },
    }).then((r) => r.json()).catch(() => null);
    const active = ordersRes?.orders?.find((o) => o.shipment) || ordersRes?.orders?.[0];
    buyerOrderId = active?._id || null;
    shipmentId = active?.shipment?._id || active?.shipment || null;
    console.log('Demo buyerOrderId:', buyerOrderId, 'shipmentId:', shipmentId);
  }

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
  }

  try {
    // --- AGENCY SHOT (02) ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await loginUI(page, ACCOUNTS.agency);

      await runCapture('02-agency-fleet-dashboard.png', async () => {
        await page.goto(`${BASE_URL}/agency/fleet-locations`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await saveShot(page, '02-agency-fleet-dashboard.png');
      });

      await context.close();
    }

    // --- BUYER SHOTS (01, 03, 04, 07, 08) ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await loginUI(page, ACCOUNTS.buyer);

      await runCapture('01-live-tracking-map.png', async () => {
        if (!buyerOrderId) throw new Error('No buyer order found for live map');
        await page.goto(`${BASE_URL}/buyer/orders/${buyerOrderId}/track`, { waitUntil: 'domcontentloaded' });
        try {
          await waitForLeaflet(page);
        } catch (e) {
          const bodyText = await page.locator('body').innerText().catch(() => '');
          throw new Error(`${e.message} | Page text: ${bodyText.slice(0, 200).replace(/\s+/g, ' ')}`);
        }
        await page.locator('.leaflet-container').scrollIntoViewIfNeeded();
        await saveShot(page, '01-live-tracking-map.png', { fullPage: false });
      });

      await runCapture('03-buyer-order-tracking.png', async () => {
        if (!buyerOrderId) throw new Error('No buyer order found to track');
        await page.goto(`${BASE_URL}/buyer/orders/${buyerOrderId}/track`, { waitUntil: 'domcontentloaded' });
        await waitForLeaflet(page);
        await saveShot(page, '03-buyer-order-tracking.png');
      });

      await runCapture('04-order-management-buyer.png', async () => {
        await page.goto(`${BASE_URL}/buyer/orders`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await saveShot(page, '04-order-management-buyer.png');
      });

      await runCapture('07-prebooking.png', async () => {
        await page.goto(`${BASE_URL}/buyer/prebooking`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await saveShot(page, '07-prebooking.png');
      });

      await runCapture('08-payment-razorpay-test.png', async () => {
        // Seed cart from API product if cart is empty so checkout step 2 renders cleanly
        const prodsRes = await fetch(`${API_URL}/products`).then((r) => r.json()).catch(() => null);
        const firstProd = prodsRes?.products?.find((p) => p.shipper?._id || p.shipper) || prodsRes?.products?.[0];
        if (!firstProd) throw new Error('No active product found for checkout demo');
        await page.evaluate((p) => {
          localStorage.setItem(
            'loadshare_cart',
            JSON.stringify({
              shipperId: p.shipper?._id || p.shipper,
              shipperName: p.shipper?.name || 'Kaveri Builders',
              items: [
                {
                  product: p._id,
                  name: p.name,
                  price: p.price,
                  unit: p.unit || 'unit',
                  weightPerUnit: p.weightPerUnit || 50,
                  stock: p.stock || 100,
                  quantity: 2,
                  shipperId: p.shipper?._id || p.shipper,
                  shipperName: p.shipper?.name || 'Kaveri Builders',
                },
              ],
            })
          );
        }, firstProd);

        await page.goto(`${BASE_URL}/buyer/checkout`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('button:has-text("CONTINUE")', { timeout: 15000 });
        // Step 0 -> Step 1 (Address)
        const continueBtn = page.locator('button:has-text("CONTINUE")').first();
        await continueBtn.click();
        await page.waitForTimeout(400);

        // Fill demo Chennai -> Bengaluru delivery address & contact
        await page.fill('input[name="city"]', 'Bengaluru').catch(() => {});
        await page.fill('input[name="state"]', 'Karnataka').catch(() => {});
        await page.fill('input[name="pincode"]', '560058').catch(() => {});
        await page.fill('input[name="receiverName"]', 'Deccan Infrastructure').catch(() => {});
        await page.fill('input[name="receiverPhone"]', '9000000199').catch(() => {});
        await page.evaluate(() => {
          const inputs = Array.from(document.querySelectorAll('input'));
          const addr = inputs.find((i) => i.placeholder?.toLowerCase().includes('street') || i.placeholder?.toLowerCase().includes('area'));
          if (addr && !addr.value) {
            addr.value = '18 Peenya Industrial Area, Bengaluru';
            addr.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
        await continueBtn.click();
        await page.waitForTimeout(500);

        // Select Razorpay radio if visible
        const rzpRadio = page.locator('label:has-text("Razorpay")').first();
        if (await rzpRadio.count()) await rzpRadio.click();
        await page.waitForTimeout(400);
        await saveShot(page, '08-payment-razorpay-test.png');
      });

      await context.close();
    }

    // --- SHIPPER SHOT (05) ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await loginUI(page, ACCOUNTS.shipper);

      await runCapture('05-shipper-dashboard.png', async () => {
        await page.goto(`${BASE_URL}/shipper/dashboard`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await saveShot(page, '05-shipper-dashboard.png');
      });

      await context.close();
    }

    // --- DRIVER SHOT (06) ---
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await loginUI(page, ACCOUNTS.driver);

      await runCapture('06-driver-dashboard.png', async () => {
        await page.goto(`${BASE_URL}/driver/dashboard`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(1500);
        await saveShot(page, '06-driver-dashboard.png');
      });

      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log('\n=== SCREENSHOT CAPTURE SUMMARY ===');
  console.log('Output folder:', OUT_DIR);
  console.log(`Captured (${captured.length}):`);
  for (const c of captured) {
    console.log(`  - ${c.filename} (${c.sizeKB} KB)`);
  }
  console.log(`Skipped (${skipped.length}):`);
  for (const s of skipped) {
    console.log(`  - ${s.filename}: ${s.reason}`);
  }
}

main().catch((err) => {
  console.error('Screenshot run failed:', err.message);
  process.exit(1);
});
