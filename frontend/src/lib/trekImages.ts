export function getMonogramAvatar(name?: string): string {
  const clean = (name || '').trim();
  const initials = clean
    ? clean
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
        .replace(/[^A-Z0-9]/g, '') || 'S'
    : 'S';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128' viewBox='0 0 128 128'><rect width='128' height='128' rx='64' fill='%232d6a4f'/><text x='64' y='66' text-anchor='middle' dominant-baseline='central' fill='%23faf9f6' font-family='Georgia, serif' font-style='italic' font-weight='700' font-size='50' letter-spacing='-1'>${initials}</text></svg>`;
  return `data:image/svg+xml,${svg}`;
}

export const DEFAULT_AVATAR = getMonogramAvatar('S');

export function resolveAvatar(url?: string | null, name?: string): string {
  if (!url || url.includes('api.dicebear.com')) {
    return getMonogramAvatar(name);
  }
  return url;
}

export const FALLBACK_TREK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='400' viewBox='0 0 600 400'%3E%3Crect width='600' height='400' fill='%23e8f5e9'/%3E%3Cpath d='M0 300 L150 120 L300 200 L420 80 L600 280 L600 400 L0 400Z' fill='%23a8d5b5'/%3E%3Cpath d='M0 350 L100 200 L250 280 L350 160 L500 240 L600 180 L600 400 L0 400Z' fill='%232d6a4f' opacity='0.6'/%3E%3Ccircle cx='480' cy='80' r='40' fill='%23fff9c4' opacity='0.8'/%3E%3C/svg%3E";

export function getTrekImage(_name: string, image?: string): string {
  return image || FALLBACK_TREK_IMAGE;
}
