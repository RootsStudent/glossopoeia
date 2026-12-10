// The coloured letter tile for a project or language; the same colours as the studio.
const TILE = ['#5546e8', '#e0498f', '#2b8ee0', '#16975e', '#e9a400', '#d9572f', '#0f9aa8', '#9b3fd1', '#c23a3a', '#5f7f16'];

export function tileColor(id: string) {
  let k = 2166136261;
  for (const c of id) k = Math.imul(k ^ c.charCodeAt(0), 16777619) >>> 0;
  return TILE[k % TILE.length];
}
export function tileLetter(name: string) {
  return (Array.from(name.trim())[0] ?? '?').toUpperCase();
}
/** a soft two-colour background for a project card's top */
export function tileGradient(id: string) {
  const a = tileColor(id), b = tileColor(id + '·');
  return `linear-gradient(135deg, ${a} 0%, ${a === b ? '#8b5cf6' : b} 100%)`;
}
