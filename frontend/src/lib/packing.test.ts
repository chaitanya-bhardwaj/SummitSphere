import { describe, it, expect, beforeEach } from 'vitest';
import { addDays, buildPackingList, formatShortDate, tripHasEnded } from './packing';
import { getOfflineTrek, isTrekOffline, listOfflineTreks, removeTrekOffline, saveTrekOffline } from './offline';
import type { Trek } from '../types';

const winterHimalayanTrek: Trek = {
  _id: 'abc123',
  slug: 'kedarkantha',
  name: 'Kedarkantha',
  state: 'Uttarakhand',
  difficulty: 'Moderate',
  duration: 5,
  description: 'Winter summit climb.',
  user_id: 'u1',
  guide: {
    distance: '20 km',
    highPointM: 3800,
    season: 'Dec–Mar, Apr–Jun',
    budget: [6000, 11000],
    access: 'From Dehradun to Sankri',
    days: ['Arrive Sankri', 'Juda Ka Talab', 'Base camp', 'Summit', 'Return'],
    stay: 'Camps',
    permits: 'Forest entry',
    packing: 'Warm fleece, gaiters and waterproof boots.',
    water: 'Fill at camp',
    signal: 'No signal above Sankri',
    sources: ['https://indiahikes.com/kedarkantha-trek'],
  },
};

describe('packing list & offline helpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('tailors packing list to season, altitude, and guide suggestions', () => {
    const winterList = buildPackingList(winterHimalayanTrek, '2026-01-15');
    const names = winterList.map((i) => i.name.toLowerCase());
    expect(names.some((n) => n.includes('microspikes'))).toBe(true);
    expect(names.some((n) => n.includes('gaiters'))).toBe(true);
    expect(names.some((n) => n.includes('down/synthetic jacket'))).toBe(true);
  });

  it('checks whether a trip end date has passed and adds days timezone-safely', () => {
    expect(addDays('2027-01-06', 0)).toBe('2027-01-06');
    expect(addDays('2027-01-06', 4)).toBe('2027-01-10');
    expect(formatShortDate('2027-01-06')).toContain('6 Jan 2027');
    expect(tripHasEnded('2020-01-01', 3)).toBe(true);
    expect(tripHasEnded('2099-06-01', 4)).toBe(false);
  });

  it('saves, reads by id or slug, lists, and removes offline treks', () => {
    expect(isTrekOffline('abc123')).toBe(false);
    expect(saveTrekOffline(winterHimalayanTrek)).toBe(true);
    expect(isTrekOffline('abc123')).toBe(true);
    expect(getOfflineTrek('kedarkantha')?.trek.name).toBe('Kedarkantha');
    expect(listOfflineTreks()).toHaveLength(1);
    removeTrekOffline('abc123');
    expect(isTrekOffline('abc123')).toBe(false);
  });
});
