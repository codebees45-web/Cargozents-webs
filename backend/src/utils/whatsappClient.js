const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const logger = require('./logger');

let client = null;
let isReady = false;
let initPromise = null;
let messageQueue = [];
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 5;
const MAX_INIT_RETRIES = 3;

// These flags reduce the frequency of "Navigating frame was detached" crashes
// by disabling aggressive site isolation that conflicts with WhatsApp Web's
// internal frame reloads.
const PUPPETEER_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--disable-extensions',
  // Critical: these three flags fix frame-detach by disabling Chromium's
  // site-isolation that causes the frame to be considered "detached"
  // when WhatsApp Web reloads its internal components.
  '--disable-features=IsolateOrigins,site-per-process',
  '--disable-site-isolation-trials',
  '--disable-web-security',
  // Memory management
  '--js-flags=--max-old-space-size=512',
  '--renderer-process-limit=2',
];

/**
 * Attempts a single initialization of the WhatsApp client.
 * Returns a promise that resolves to the client or null on failure.
 */
const attemptInit = () => {
  return new Promise((resolve) => {
    client = new Client({
      authStrategy: new LocalAuth({ dataPath: '.wwebjs_auth' }),
      webVersionCache: {
        type: 'remote',
        remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/{version}.html',
        strict: false,
      },
      puppeteer: {
        headless: true,
        args: PUPPETEER_ARGS,
      },
    });

    client.on('qr', (qr) => {
      logger.info('[WHATSAPP] Scan this QR code with WhatsApp (Linked Devices) to log in:');
      qrcode.generate(qr, { small: true });
    });

    client.on('ready', () => {
      isReady = true;
      reconnectAttempts = 0;
      logger.info('[WHATSAPP] Client is ready');
      resolve(client);
      processMessageQueue();
    });

    client.on('authenticated', () => {
      logger.info('[WHATSAPP] Client authenticated successfully');
    });

    client.on('auth_failure', (msg) => {
      logger.error(`[WHATSAPP] Auth failed: ${msg}`);
      isReady = false;
    });

    client.on('disconnected', async (reason) => {
      isReady = false;
      logger.warn(`[WHATSAPP] Client disconnected: ${reason}. Attempting recovery...`);

      try {
        await client.destroy();
      } catch (err) {
        logger.error(`[WHATSAPP] Error destroying client: ${err.message}`);
      }

      client = null;
      initPromise = null;

      // Exponential backoff reconnect
      if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 60000);
        logger.info(`[WHATSAPP] Reconnect attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS} in ${delay / 1000}s`);
        setTimeout(() => initWhatsApp(), delay);
      } else {
        logger.error(`[WHATSAPP] Max reconnect attempts (${MAX_RECONNECT_ATTEMPTS}) reached. WhatsApp notifications disabled.`);
      }
    });

    client.initialize().catch((err) => {
      isReady = false;
      logger.error(`[WHATSAPP] Initialization attempt failed: ${err?.message || err}`);
      // Clean up the broken client
      try { client.destroy(); } catch (_) { /* ignore */ }
      client = null;
      resolve(null);
    });
  });
};

/**
 * Initialize WhatsApp with retry logic.
 * The "Navigating frame was detached" error is often transient —
 * retrying after a brief delay usually succeeds.
 */
const initWhatsApp = () => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    for (let attempt = 1; attempt <= MAX_INIT_RETRIES; attempt++) {
      logger.info(`[WHATSAPP] Initialization attempt ${attempt}/${MAX_INIT_RETRIES}...`);
      const result = await attemptInit();
      if (result) return result;

      if (attempt < MAX_INIT_RETRIES) {
        const delay = 3000 * attempt; // 3s, 6s, 9s
        logger.info(`[WHATSAPP] Retrying in ${delay / 1000}s...`);
        await new Promise((r) => setTimeout(r, delay));
        // Reset for next attempt
        initPromise = null;
      }
    }

    logger.error(
      `[WHATSAPP] All ${MAX_INIT_RETRIES} initialization attempts failed. ` +
        'WhatsApp notifications are disabled, but the API will keep running.'
    );
    return null;
  })();

  return initPromise;
};

/**
 * Process queued messages
 */
const processMessageQueue = async () => {
  while (messageQueue.length > 0 && client && isReady) {
    const { phone, message, callback } = messageQueue.shift();
    try {
      const digits = String(phone).replace(/\D/g, '');
      const numberId = typeof client.getNumberId === 'function' ? await client.getNumberId(digits) : null;
      const chatId = numberId?._serialized || `${digits}@c.us`;
      await client.sendMessage(chatId, message);
      logger.info(`[WHATSAPP] Queued message sent to ${digits}`);
      callback?.(true);
    } catch (err) {
      logger.error(`[WHATSAPP] Failed to send queued message to ${phone}: ${err.message}`);
      callback?.(false);
    }
  }
};

/**
 * Sends a WhatsApp message.
 * @param {string} phone - Number in international format WITHOUT + or leading zeros, e.g. "919876543210"
 * @param {string} message
 * @returns {Promise<boolean>} true if sent, false if failed/queued
 */
const sendWhatsApp = async (phone, message) => {
  // Quick no-op when WhatsApp is disabled
  if (process.env.WHATSAPP_ENABLED !== 'true') {
    logger.info(`[WHATSAPP] Disabled. Skipping message to ${phone}`);
    return false;
  }

  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return false;

  try {
    if (!initPromise) {
      initWhatsApp();
    }

    if (!client || !isReady) {
      logger.warn(`[WHATSAPP] Client not ready yet (scan QR if needed). Queuing message for ${digits}.`);
      if (messageQueue.length < 50) {
        messageQueue.push({ phone: digits, message });
      }
      return false;
    }

    const numberId = typeof client.getNumberId === 'function' ? await client.getNumberId(digits) : null;
    if (typeof client.getNumberId === 'function' && !numberId) {
      logger.warn(`[WHATSAPP] Number ${digits} is not registered on WhatsApp`);
      return false;
    }
    const chatId = numberId?._serialized || `${digits}@c.us`;
    await client.sendMessage(chatId, message);
    logger.info(`[WHATSAPP] Sent to ${digits}`);
    return true;
  } catch (err) {
    logger.error(`[WHATSAPP] Failed to send to ${digits}: ${err.message}`);

    // If the browser frame is dead, wipe the client so it re-initializes next time
    if (err.message && err.message.toLowerCase().includes('detached')) {
      logger.warn('[WHATSAPP] Detected detached frame — resetting client for next call.');
      isReady = false;
      try { await client?.destroy(); } catch (_) { /* ignore */ }
      client = null;
      initPromise = null;
    }

    if (messageQueue.length < 50) {
      messageQueue.push({ phone: digits, message });
    }
    return false;
  }
};

/**
 * Returns the current WhatsApp client status for debugging / health checks.
 */
const getWhatsAppStatus = () => ({
  isReady,
  isInitialized: !!client,
  queuedMessages: messageQueue.length,
  reconnectAttempts,
});

module.exports = { initWhatsApp, sendWhatsApp, getWhatsAppStatus };