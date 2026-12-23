import type { Trek } from '../types';

export interface PackingItem {
  name: string;
  packed: boolean;
}

const MONTH_INDEX = (dateStr?: string) => {
  if (!dateStr) return new Date().getMonth();
  const parsed = new Date(dateStr + 'T00:00:00');
  return Number.isNaN(parsed.getTime()) ? new Date().getMonth() : parsed.getMonth();
};

/**
 * Generates a trek- and season-aware packing checklist using the trek's guide,
 * elevation, duration, difficulty, and planned travel month.
 */
export function buildPackingList(trek: Trek, startDate?: string): PackingItem[] {
  const month = MONTH_INDEX(startDate); // 0 = Jan ... 11 = Dec
  const isMonsoon = month >= 5 && month <= 8; // Jun–Sep
  const isWinter = month === 11 || month <= 2; // Dec–Mar
  const highPointM = trek.guide?.highPointM || trek.facts?.highPointM || (trek.maxAltitude ? Math.round(trek.maxAltitude * 0.3048) : 0);
  const isHighAltitude = highPointM >= 3200;
  const isMultiDay = trek.duration > 1;

  const items: string[] = [
    'Broken-in trekking shoes with ankle grip',
    '2 L reusable water bottles or hydration bladder',
    'Government photo ID (original + photocopies)',
    'Basic first-aid kit, blister tape & personal medicines',
    'Sunscreen (SPF 50+), lip balm & sunglasses',
    'Headlamp or torch with spare batteries',
    'Power bank & offline maps saved on phone',
    'Trail snacks, dry fruits & ORS electrolyte sachets',
    'Trash pouch (pack out all waste)',
  ];

  // Extract trek-specific packing suggestions from guide.packing
  if (trek.guide?.packing) {
    const raw = trek.guide.packing
      .replace(/\.$/, '')
      .split(/,|;|\band\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4 && s.length <= 70);
    for (const entry of raw) {
      const clean = entry.charAt(0).toUpperCase() + entry.slice(1);
      items.push(clean);
    }
  }

  if (isMultiDay) {
    items.push(
      '40–55 L backpack with rain cover',
      'Quick-dry base layers (2–3 pairs)',
      'Woollen trekking socks (3 pairs) + dry camp socks',
      'Fleece mid-layer & windproof outer shell',
      'Trekking poles for steep descents',
      'Water purification tablets or filter',
    );
  } else {
    items.push('15–25 L daypack', 'Sun cap & lightweight windbreaker');
  }

  if (isHighAltitude) {
    items.push(
      'Insulated down/synthetic jacket',
      'Thermal innerwear (top & bottom)',
      'Warm beanie, neck gaiter & insulated gloves',
    );
  }

  if (isWinter && isHighAltitude) {
    items.push('Microspikes / crampons & gaiters (check snow conditions)', 'Waterproof winter gloves');
  }

  if (isMonsoon || ['Meghalaya', 'Kerala', 'Karnataka', 'Maharashtra', 'Goa', 'Sikkim', 'Nagaland'].includes(trek.state)) {
    items.push('Breathable rain poncho or waterproof jacket', 'Dry bags / zip-locks for electronics');
  }

  if (isMonsoon && ['Karnataka', 'Kerala', 'Meghalaya', 'Nagaland', 'West Bengal', 'Sikkim'].includes(trek.state)) {
    items.push('Leech socks or salt/repellent for forest trails');
  }

  // Deduplicate case-insensitively
  const seen = new Set<string>();
  const unique: PackingItem[] = [];
  for (const name of items) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ name, packed: false });
  }
  return unique;
}

export function addDays(isoDate: string, daysToAdd: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + daysToAdd));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toISOString().slice(0, 10);
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function tripHasEnded(start: string, dayCount: number): boolean {
  const endMs = Date.parse(start) + Math.max(0, dayCount - 1) * 86400000;
  return Number.isFinite(endMs) && endMs <= Date.now() + 19800000;
}
