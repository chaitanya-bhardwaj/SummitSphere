import { describe, it, expect } from 'vitest';
import { cities, inSeason, matches, recommend, similar, trekPath, withinBudget } from './discovery';
import type { Trek } from '../types';

const sampleTreks: Trek[] = [
  {
    _id: '1',
    name: 'Hampta Pass',
    slug: 'hampta-pass',
    state: 'Himachal Pradesh',
    difficulty: 'Moderate',
    duration: 5,
    description: 'Crossover trek from Kullu to Lahaul.',
    user_id: 'u1',
    startPoint: 'Jobra',
    endPoint: 'Chhatru',
    geometry: { type: 'Point', coordinates: [77.36, 32.25] },
    facts: { season: 'Jun–Sep', distance: '26 km', highPointM: 4287, budget: [8000, 14000] },
  },
  {
    _id: '2',
    name: 'Kashmir Great Lakes',
    slug: 'kashmir-great-lakes',
    state: 'Jammu & Kashmir',
    difficulty: 'Hard',
    duration: 7,
    description: 'Alpine lakes circuit.',
    user_id: 'u1',
    geometry: { type: 'Point', coordinates: [75.29, 34.31] },
    facts: { season: 'Jul–Sep', distance: '69 km', highPointM: 4206, budget: [14000, 22000] },
  },
  {
    _id: '3',
    name: 'Tadiandamol',
    slug: 'tadiandamol',
    state: 'Karnataka',
    difficulty: 'Moderate',
    duration: 1,
    description: 'Highest peak in Kodagu.',
    user_id: 'u1',
    geometry: { type: 'Point', coordinates: [75.61, 12.22] },
    facts: { season: 'Oct–Feb', distance: '11–14 km', highPointM: 1748, budget: [1500, 3500] },
  },
  {
    _id: '4',
    name: 'Chopta to Chandrashila',
    slug: 'chopta-to-chandrashila',
    state: 'Uttarakhand',
    difficulty: 'Moderate',
    duration: 2,
    description: 'Ridge summit above Tungnath.',
    user_id: 'u1',
    geometry: { type: 'Point', coordinates: [79.22, 30.49] },
    facts: { season: 'Mar–Jun, Sep–Nov', distance: '9–10 km', highPointM: 4000, budget: [3000, 6000] },
  },
];

describe('discovery helpers', () => {
  it('supports smart search with aliases, destinations, and spelling mistakes', () => {
    expect(matches(sampleTreks[0], 'Manali')).toBe(true);
    expect(matches(sampleTreks[0], 'Hamta')).toBe(true);
    expect(matches(sampleTreks[0], 'Himchal')).toBe(true);
    expect(matches(sampleTreks[1], 'KGL')).toBe(true);
    expect(matches(sampleTreks[2], 'Coorg')).toBe(true);
    expect(matches(sampleTreks[3], 'Tungnath')).toBe(true);
    expect(matches(sampleTreks[2], 'Ladakh')).toBe(false);
  });

  it('matches months across single, multi-range, and year-wrapping seasons', () => {
    expect(inSeason('Oct–Feb', 'Jan')).toBe(true);
    expect(inSeason('Oct–Feb', 'Nov')).toBe(true);
    expect(inSeason('Oct–Feb', 'Jul')).toBe(false);
    expect(inSeason('Mar–Jun, Sep–Nov', 'Oct')).toBe(true);
    expect(inSeason('Mar–Jun, Sep–Nov', 'Aug')).toBe(false);
  });

  it('filters by estimated budget ceiling', () => {
    expect(withinBudget(sampleTreks[2], 5000)).toBe(true);
    expect(withinBudget(sampleTreks[0], 10000)).toBe(false);
    expect(withinBudget(sampleTreks[0], 15000)).toBe(true);
  });

  it('recommends matching treks with reasons ordered by relevance', () => {
    const recs = recommend(sampleTreks, {
      from: cities.Bengaluru,
      budget: 5000,
      days: 3,
      month: 'Dec',
      level: 'Moderate',
    });
    expect(recs).toHaveLength(1);
    expect(recs[0].t.name).toBe('Tadiandamol');
    expect(recs[0].reasons.some((r) => r.includes('Dec is in season'))).toBe(true);
  });

  it('finds similar treks excluding the current one and builds readable URLs', () => {
    const sims = similar(sampleTreks[0], sampleTreks);
    expect(sims).toHaveLength(3);
    expect(sims.every((t) => t._id !== sampleTreks[0]._id)).toBe(true);
    expect(trekPath(sampleTreks[0])).toBe('/trek/hampta-pass');
  });
});
