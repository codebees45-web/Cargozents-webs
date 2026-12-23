const escapeRegex = require('./escapeRegex');

/**
 * Paging for admin lists. Returns null when the caller didn't ask for a
 * page, so older callers that expect the whole list keep working.
 */
const pageParams = (query, { defaultLimit = 25, maxLimit = 100 } = {}) => {
  if (query.page === undefined) return null;
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

/** Paged list response: the items plus totals for the pager. */
const pageBody = (key, items, total, p) => ({
  success: true,
  [key]: items,
  total,
  page: p.page,
  pages: Math.max(1, Math.ceil(total / p.limit)),
  limit: p.limit,
});

/** Case-insensitive "contains" regex for a search box, or null when empty. */
const searchRegex = (q) => {
  const text = typeof q === 'string' ? q.trim().slice(0, 80) : '';
  return text ? new RegExp(escapeRegex(text), 'i') : null;
};

module.exports = { pageParams, pageBody, searchRegex };
