const { cached, fetchJson } = require('../utils/external');

async function getTrekWeather(req, res) {
  const { lat, lon } = req.query;
  if ([lat, lon].some(v => typeof v !== 'string' || !v.trim() || !Number.isFinite(Number(v))) ||
      Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return res.status(400).json({ error: 'Latitude and longitude required.' });
  }
  const query = new URLSearchParams({
    latitude: Number(lat).toFixed(5), longitude: Number(lon).toFixed(5),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,relative_humidity_2m_mean,wind_speed_10m_max',
    timezone: 'Asia/Kolkata', forecast_days: '7',
  });
  try {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const days = await cached('weather:' + today + query, async () => {
      const { daily } = await fetchJson('https://api.open-meteo.com/v1/forecast?' + query);
      if (daily?.time?.length !== 7) throw Error('Incomplete forecast');
      return daily.time.map((date, i) => {
        const low = daily.temperature_2m_min[i];
        const high = daily.temperature_2m_max[i];
        const code = daily.weather_code[i];
        if (![low, high, code].every(Number.isFinite)) throw Error('Incomplete forecast');
        return {
          date, low, high, code,
          rain: daily.precipitation_probability_max?.[i] ?? null,
          precipitation: daily.precipitation_sum?.[i] ?? null,
          snow: daily.snowfall_sum?.[i] ?? null,
          humidity: daily.relative_humidity_2m_mean?.[i] ?? null,
          wind: daily.wind_speed_10m_max?.[i] ?? null,
        };
      });
    }, 30 * 60000, 3 * 3600000);
    res.json(days);
  } catch {
    res.status(503).json({ error: 'Forecast temporarily unavailable.' });
  }
}

module.exports = { getTrekWeather };
