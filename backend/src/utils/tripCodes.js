const crypto = require('crypto');

// Pickup PIN (4 digits) and delivery OTP (6 digits). Different lengths so a
// customer can't mix them up. Both are stored AES-256-GCM encrypted so the
// holder can see them again during a long trip; the key is derived from the
// existing server secret, so no extra .env value is needed.
const MAX_ATTEMPTS = 5;
const PIN_DIGITS = 4;
const OTP_DIGITS = 6;

let cachedKey = null;
let cachedFrom = null;
const key = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw Object.assign(new Error('Server secret is not configured'), { statusCode: 503 });
  if (cachedKey && cachedFrom === secret) return cachedKey;
  cachedKey = Buffer.from(crypto.hkdfSync('sha256', secret, 'cargozents', 'trip-codes:v1', 32));
  cachedFrom = secret;
  return cachedKey;
};

const randomDigits = (n) => String(crypto.randomInt(0, 10 ** n)).padStart(n, '0');

const encrypt = (plain) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), ct].map((b) => b.toString('base64')).join('.');
};

const decrypt = (stored) => {
  const [iv, tag, ct] = String(stored).split('.').map((s) => Buffer.from(s, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
};

const freshCode = (digits) => ({ cipher: encrypt(randomDigits(digits)), attempts: 0, lockedAt: null, usedAt: null });

/** A new pair of codes for the driver who just accepted. */
const issueCodes = (driverId) => ({
  pickup: freshCode(PIN_DIGITS),
  delivery: freshCode(OTP_DIGITS),
  driver: driverId,
  issuedAt: new Date(),
});

const newCodeFor = (kind) => freshCode(kind === 'pickup' ? PIN_DIGITS : OTP_DIGITS);

/** Constant-time compare of a submitted code against the stored one. */
const matches = (stored, submitted) => {
  const expected = Buffer.from(decrypt(stored));
  const given = Buffer.from(String(submitted ?? '').trim());
  if (given.length !== expected.length) {
    crypto.timingSafeEqual(expected, expected); // keep timing similar
    return false;
  }
  return crypto.timingSafeEqual(expected, given);
};

module.exports = { MAX_ATTEMPTS, PIN_DIGITS, OTP_DIGITS, issueCodes, newCodeFor, decrypt, matches };
