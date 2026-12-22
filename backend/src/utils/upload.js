const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Public files (profile photos only) live here and are served at /uploads.
const PUBLIC_UPLOAD_DIR = path.join(__dirname, '../uploads');

// Verification documents (licences, RCs, permits, ...) live OUTSIDE the
// public folder and are only ever streamed through an authenticated route
// (GET /api/users/documents/:id/file). backend/private/ is gitignored.
const PRIVATE_DOCUMENT_DIR = path.join(__dirname, '../../private/documents');

// Older uploads were written to these public folders. They are only read
// (never written) so existing documents keep working through the
// authenticated route.
const LEGACY_UPLOAD_DIRS = [PUBLIC_UPLOAD_DIR, path.join(__dirname, '../../uploads')];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// File types are decided by the file's actual bytes, never by the
// browser-supplied MIME type or the original file name. An .html file
// renamed to .pdf (or sent as application/pdf) is rejected.
const FILE_TYPES = {
  jpg: {
    mime: 'image/jpeg',
    test: (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  png: {
    mime: 'image/png',
    test: (b) =>
      b.length >= 8 &&
      b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  webp: {
    mime: 'image/webp',
    test: (b) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  },
  pdf: {
    mime: 'application/pdf',
    test: (b) => b.length >= 5 && b.toString('ascii', 0, 5) === '%PDF-',
  },
};

/** Returns { ext, mime } for a supported file, or null. */
const detectFileType = (buffer, allowed = Object.keys(FILE_TYPES)) => {
  for (const ext of allowed) {
    if (FILE_TYPES[ext].test(buffer)) return { ext, mime: FILE_TYPES[ext].mime };
  }
  return null;
};

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

/**
 * Builds [multer, finalize] middleware for a single-file field.
 * The file is held in memory, its content type is verified, and only then
 * is it written to `dir` with a random name and an extension that matches
 * the verified type. Downstream code sees the usual req.file.filename /
 * req.file.path / req.file.mimetype fields.
 */
const makeUploader = (field, { allowed, dir, label }) => {
  const receive = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    fileFilter: (req, file, cb) => {
      // Cheap early reject on the declared type; the real check is below.
      const declaredOk = allowed.some((ext) => FILE_TYPES[ext].mime === file.mimetype) ||
        (allowed.includes('jpg') && file.mimetype === 'image/jpg');
      if (!declaredOk) return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
      cb(null, true);
    },
  }).single(field);

  const receiveWithErrors = (req, res, next) => {
    receive(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'File is too large. The maximum size is 5MB.'
            : `Invalid file. Only ${label} files are allowed.`;
        return res.status(400).json({ success: false, message });
      }
      return next(err);
    });
  };

  const finalize = async (req, res, next) => {
    if (!req.file) return next();
    try {
      const type = detectFileType(req.file.buffer, allowed);
      if (!type) {
        req.file = undefined;
        return res.status(400).json({
          success: false,
          message: `Invalid file. Only ${label} files are allowed.`,
        });
      }

      ensureDir(dir);
      const filename = `${field}-${Date.now()}-${crypto.randomBytes(12).toString('hex')}.${type.ext}`;
      const filePath = path.join(dir, filename);
      await fs.promises.writeFile(filePath, req.file.buffer, { flag: 'wx' });

      req.file.buffer = undefined;
      req.file.filename = filename;
      req.file.path = filePath;
      req.file.destination = dir;
      req.file.mimetype = type.mime;
      return next();
    } catch (err) {
      return next(err);
    }
  };

  return [receiveWithErrors, finalize];
};

// Profile photos are public and shown with <img>, so images only.
const profilePhotoUpload = makeUploader('profilePhoto', {
  allowed: ['jpg', 'png', 'webp'],
  dir: PUBLIC_UPLOAD_DIR,
  label: 'JPG, PNG or WEBP image',
});

// Verification documents are private.
const documentUpload = makeUploader('document', {
  allowed: ['jpg', 'png', 'webp', 'pdf'],
  dir: PRIVATE_DOCUMENT_DIR,
  label: 'JPG, PNG, WEBP or PDF',
});

module.exports = {
  profilePhotoUpload,
  documentUpload,
  detectFileType,
  FILE_TYPES,
  PUBLIC_UPLOAD_DIR,
  PRIVATE_DOCUMENT_DIR,
  LEGACY_UPLOAD_DIRS,
};
