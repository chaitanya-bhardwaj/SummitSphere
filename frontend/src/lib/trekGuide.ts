import type { Trek } from '../types';

export function planningRows(guide: NonNullable<Trek['guide']>): [string, string][] {
  return [
    ['Best months', guide.season],
    ['Walk', guide.distance],
    ['Est. per person', guide.budget.map(n => '₹' + n.toLocaleString('en-IN')).join('–') + ' excluding travel to the region'],
    ['Getting there', guide.access],
    ['Where to stay', guide.stay],
    ['Permits & fees', guide.permits],
    ['What to pack', guide.packing],
    ['Water', guide.water],
    ['Mobile coverage', guide.signal],
  ];
}
