const cache = new Map();

async function cached(key, load, ttl = 30 * 60000, staleFor = 0) {
  const hit = cache.get(key);
  if (hit?.expires > Date.now()) return hit.value;
  if (cache.size >= 160) cache.delete(cache.keys().next().value);
  const value = Promise.resolve().then(load);
  cache.set(key, { value, expires: Date.now() + ttl });
  try {
    const result = await value;
    if (staleFor) cache.set(key, { value: result, expires: Date.now() + ttl, until: Date.now() + ttl + staleFor });
    return result;
  } catch (error) {
    if (hit?.until > Date.now()) {
      cache.set(key, { ...hit, expires: Math.min(hit.until, Date.now() + 60000) });
      return hit.value;
    }
    cache.delete(key);
    throw error;
  }
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'SummitSphere/2.0 (Indian trekking directory)' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    console.warn(`Upstream ${response.status} for ${new URL(url).hostname}${new URL(url).pathname}`);
    throw Error(`Upstream unavailable (${response.status})`);
  }
  return response.json();
}

async function elevations(points) {
  const query = new URLSearchParams({
    latitude: points.map(p => p.coordinates[1]).join(','),
    longitude: points.map(p => p.coordinates[0]).join(','),
  });
  const { elevation } = await fetchJson('https://api.open-meteo.com/v1/elevation?' + query);
  if (elevation?.length !== points.length || !elevation.every(Number.isFinite)) throw Error('No elevation');
  return points.map(({ km }, i) => ({ km, metres: elevation[i] }));
}

module.exports = { cached, fetchJson, elevations };
