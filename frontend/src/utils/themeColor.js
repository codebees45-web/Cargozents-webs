/**
 * A theme colour as rgba(), read from the CSS variables in styles/index.css
 * (so it follows light and dark mode), for map and canvas APIs that need a
 * real colour value instead of a Tailwind class.
 */
export function themeColor(name, alpha = 1) {
  if (typeof window === 'undefined') return undefined;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) return undefined;
  return `rgba(${parts.join(', ')}, ${alpha})`;
}
