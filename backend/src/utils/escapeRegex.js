// Makes user input safe to pass to new RegExp(): "[" or "(" are matched literally.
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = escapeRegex;
