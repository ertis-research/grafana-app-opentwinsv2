/**
 * Stable colour for the first of a list of types (or any key), so the same type always gets the same
 * colour across graphs. Kept dependency-free so pure modules can use it.
 */
export function typeColor(types: string[]): string {
  if (!types.length) { return 'hsl(200, 15%, 70%)'; }

  let hash = 0;
  const typeStr = types[0];

  for (let i = 0; i < typeStr.length; i++) {
    hash = (hash * 31 + typeStr.charCodeAt(i)) & 0xffffffff;
  }

  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 75%, 65%)`;
}
