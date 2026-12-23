import type { Trek } from '../types';

export const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
export const price = (n: number) => '₹' + n.toLocaleString('en-IN');
export const range = (budget?: number[]) => budget?.length === 2 ? budget.map(price).join('–') : '—';
export const trekPath = (t: Pick<Trek, '_id' | 'slug'>) => '/trek/' + (t.slug || t._id);
export const duration = (t: Trek) => t.duration + (t.duration === 1 ? ' day' : ' days');
export const summary = (t: Trek) => t.facts || t.guide;
export function inSeason(season: string | undefined, month: string) {
  if (!month) return true;
  const m = months.indexOf(month);
  return m >= 0 && !!season?.split(',').some(part => {
    const [start, end = start] = part.trim().split(/[–-]/).map(x => months.indexOf(x.trim()));
    return start >= 0 && end >= 0 && (start <= end ? m >= start && m <= end : m >= start || m <= end);
  });
}

const aliases: Record<string, string> = {
  'Hampta Pass': 'Hamta Manali', 'Kashmir Great Lakes': 'KGL Sonamarg',
  'Chopta to Chandrashila': 'Tungnath', 'Gaumukh Tapovan': 'Gomukh',
  'Dzüko Valley': 'Dzukou Dzuko Kohima', 'Sandakphu Phalut': 'Sandakfu Darjeeling',
  'Chandratal Lake': 'Chandra Taal Spiti', 'Agasthyakoodam': 'Agasthyarkoodam',
  'Kumara Parvatha': 'Pushpagiri', 'Mechuka Valley': 'Menchukha',
  'Triund': 'Dharamshala McLeodganj', 'Prashar Lake': 'Parashar',
  'Goecha La': 'Goechala', 'Chembra Peak': 'Wayanad', 'Lohagad Fort': 'Lonavala',
  'Tadiandamol': 'Coorg Kodagu', 'Nongriat Living Root Bridges': 'Double Decker Cherrapunji Sohra',
  'Phugtal Monastery': 'Phuktal Zanskar', 'Deoria Tal': 'Deoriyatal',
};
const normalize = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function closeWord(q: string, word: string) {
  const max = q.length >= 8 ? 2 : 1;
  if (q.length < 4 || Math.abs(word.length - q.length) > max) return false;
  let prev = Array.from({ length: word.length + 1 }, (_, i) => i);
  for (let i = 1; i <= q.length; i++) {
    const row = [i];
    for (let j = 1; j <= word.length; j++) row.push(Math.min(
      row[j-1] + 1, prev[j] + 1, prev[j-1] + Number(q[i-1] !== word[j-1])));
    prev = row;
  }
  return prev[word.length] <= max;
}

export function matches(t: Trek, search: string) {
  const terms = normalize(search).split(' ').filter(w => w && !['trek', 'treks'].includes(w));
  const text = normalize([t.name, t.state, aliases[t.name], t.trackName, t.startPoint, t.endPoint].join(' '));
  return terms.every(q => text.includes(q) || text.split(' ').some(w => closeWord(q, w)));
}

export type Point = [number, number];
export function km(a?: Point, b?: Point) {
  if (!a || !b) return Infinity;
  const rad = Math.PI / 180;
  const h = Math.sin((a[1]-b[1])*rad/2)**2 + Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((a[0]-b[0])*rad/2)**2;
  return Math.round(12742 * Math.asin(Math.min(1, Math.sqrt(h))));
}
export const cities: Record<string, Point> = {
  Ahmedabad:[72.57,23.02], Bengaluru:[77.59,12.97], Chandigarh:[76.78,30.73], Chennai:[80.27,13.08],
  Dehradun:[78.03,30.32], Delhi:[77.21,28.61], Guwahati:[91.74,26.14], Hyderabad:[78.49,17.39],
  Jaipur:[75.79,26.91], Kochi:[76.27,9.93], Kolkata:[88.36,22.57], Leh:[77.58,34.15],
  Manali:[77.19,32.24], Mumbai:[72.88,19.08], Pune:[73.86,18.52], Siliguri:[88.43,26.73], Srinagar:[74.8,34.08],
};
export const levels = ['Easy','Moderate','Hard'];
export function withinBudget(t: Trek, cap: number) {
  return !cap || (summary(t)?.budget?.[1] ?? Infinity) <= cap;
}
export type Preferences = { from?: Point; fromLabel?: string; budget: number; days: number; month: string; level: string };
export function recommend(treks: Trek[], p: Preferences) {
  return treks.filter(t => inSeason(summary(t)?.season,p.month) && withinBudget(t,p.budget) &&
    t.duration <= p.days && levels.indexOf(t.difficulty) <= levels.indexOf(p.level))
    .map(t => {
      const distance = km(t.geometry?.coordinates,p.from);
      const reasons = [duration(t), p.month + ' is in season', range(summary(t)?.budget)];
      if (Number.isFinite(distance)) {
        reasons.push(`~${distance.toLocaleString('en-IN')} km ${p.fromLabel ? `from ${p.fromLabel}` : 'away'}`);
      }
      const score = (Number.isFinite(distance) ? distance / 200 : 0) + (p.days - t.duration) / p.days + (t.difficulty === p.level ? 0 : 1);
      return { t, reasons, score };
    }).sort((a,b) => a.score-b.score).slice(0,5);
}
export function similar(current: Trek, all: Trek[]) {
  const score = (t: Trek) => Number(current.state === t.state)*3 + Number(current.difficulty === t.difficulty)*4
    + 3/(Math.abs(t.duration-current.duration)+1) + 2/(1+km(current.geometry?.coordinates,t.geometry?.coordinates)/100)
    + Number(months.some(m => inSeason(summary(t)?.season,m) && inSeason(summary(current)?.season,m)));
  return all.filter(t=>t._id !== current._id).sort((a,b)=>score(b)-score(a)).slice(0,3);
}
