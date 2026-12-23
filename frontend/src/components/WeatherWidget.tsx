import { useEffect, useState } from 'react';
import {
  AlertTriangle, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow,
  CloudSun, Droplets, RefreshCw, Sun, Umbrella, Wind,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import './WeatherWidget.css';

export type WeatherDay = {
  date: string;
  low: number;
  high: number;
  code: number;
  rain: number | null;
  precipitation?: number | null;
  snow?: number | null;
  humidity: number | null;
  wind: number | null;
};

export interface WeatherAlert {
  level: 'warning' | 'caution';
  text: string;
}

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' });
const fullDate = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata',
});

function conditions(code: number) {
  if (code === 0) return { label: 'Clear', Icon: Sun, tone: 'sun' };
  if (code <= 2) return { label: 'Partly cloudy', Icon: CloudSun, tone: 'sun' };
  if (code === 3) return { label: 'Overcast', Icon: Cloud, tone: 'cloud' };
  if (code <= 48) return { label: 'Fog', Icon: CloudFog, tone: 'cloud' };
  if (code <= 55) return { label: 'Drizzle', Icon: CloudDrizzle, tone: 'rain' };
  if ([56, 57, 66, 67].includes(code)) return { label: 'Freezing rain', Icon: CloudRain, tone: 'rain' };
  if (code <= 65) return { label: 'Rain', Icon: CloudRain, tone: 'rain' };
  if (code <= 77 || code === 85 || code === 86) return { label: 'Snow', Icon: CloudSnow, tone: 'snow' };
  if (code <= 82) return { label: 'Showers', Icon: CloudRain, tone: 'rain' };
  return { label: 'Thunderstorms', Icon: CloudLightning, tone: 'storm' };
}

export function getWeatherAlerts(day: WeatherDay): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  if (day.code >= 95) {
    alerts.push({ level: 'warning', text: 'Thunderstorm risk — avoid exposed ridges.' });
  }
  if ((day.snow ?? 0) >= 2 || [73, 75, 86].includes(day.code)) {
    alerts.push({
      level: 'warning',
      text: day.snow && day.snow >= 1 ? `Snowfall forecast (about ${Math.round(day.snow)} cm) — expect slippery trails.` : 'Snowfall expected — carry traction and warm layers.',
    });
  }
  if ((day.precipitation ?? 0) >= 15 || [65, 82].includes(day.code)) {
    alerts.push({
      level: 'warning',
      text: `Heavy rain expected (${day.precipitation ? Math.round(day.precipitation) + ' mm' : 'high volume'}) — watch for landslides and swollen streams.`,
    });
  }
  if (day.low <= 0) {
    alerts.push({ level: 'caution', text: `Sub-zero low (${Math.round(day.low)}°C) — pack insulated layers and protect water bottles.` });
  } else if (day.high >= 38) {
    alerts.push({ level: 'caution', text: `High heat (${Math.round(day.high)}°C) — start at dawn and carry extra electrolytes.` });
  }
  if ((day.wind ?? 0) >= 40) {
    alerts.push({ level: 'caution', text: `Strong gusts up to ${Math.round(day.wind!)} km/h — secure tents and windproof layers.` });
  }
  return alerts;
}

function reading(value: number | null | undefined, unit: string) {
  return value == null ? '—' : Math.round(value) + unit;
}

async function fetchDirectForecast(lat: number, lon: number, signal: AbortSignal): Promise<WeatherDay[]> {
  const query = new URLSearchParams({
    latitude: Number(lat).toFixed(5),
    longitude: Number(lon).toFixed(5),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,snowfall_sum,relative_humidity_2m_mean,wind_speed_10m_max',
    timezone: 'Asia/Kolkata',
    forecast_days: '7',
  });
  const res = await fetch('https://api.open-meteo.com/v1/forecast?' + query, { signal });
  if (!res.ok) throw Error('Forecast unavailable');
  const { daily } = await res.json();
  if (!daily?.time || daily.time.length !== 7) throw Error('Incomplete forecast');
  return daily.time.map((date: string, i: number) => {
    const low = daily.temperature_2m_min[i];
    const high = daily.temperature_2m_max[i];
    const code = daily.weather_code[i];
    if (![low, high, code].every(Number.isFinite)) throw Error('Incomplete forecast');
    return {
      date,
      low,
      high,
      code,
      rain: daily.precipitation_probability_max?.[i] ?? null,
      precipitation: daily.precipitation_sum?.[i] ?? null,
      snow: daily.snowfall_sum?.[i] ?? null,
      humidity: daily.relative_humidity_2m_mean?.[i] ?? null,
      wind: daily.wind_speed_10m_max?.[i] ?? null,
    };
  });
}

export default function WeatherWidget({ lat, lon }: { lat: number; lon: number }) {
  const [days, setDays] = useState<WeatherDay[]>();
  const [selected, setSelected] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch<WeatherDay[]>('/api/weather?lat=' + lat + '&lon=' + lon, { signal: ctrl.signal })
      .catch(() => {
        if (ctrl.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        return fetchDirectForecast(lat, lon, ctrl.signal);
      })
      .then((data) => { if (!ctrl.signal.aborted) setDays(data); })
      .catch(() => { if (!ctrl.signal.aborted) setDays([]); });
    return () => ctrl.abort();
  }, [lat, lon, attempt]);

  if (!days) return <div role="status" aria-label="Loading forecast" className="shimmer weather-loading" />;
  if (!days.length) return (
    <div className="weather-error" role="status">
      Forecast unavailable
      <button type="button" onClick={() => { setDays(undefined); setAttempt((n) => n + 1); }}>
        <RefreshCw size={14} /> Try again
      </button>
    </div>
  );

  const day = days[selected];
  const { label, Icon, tone } = conditions(day.code);
  const dayAlerts = getWeatherAlerts(day);
  const metrics = [
    { Icon: Droplets, name: 'Avg humidity', value: reading(day.humidity, '%') },
    { Icon: Wind, name: 'Max wind', value: reading(day.wind, ' km/h') },
    { Icon: Umbrella, name: 'Precip. chance', value: reading(day.rain, '%') },
  ];

  return (
    <div className="trail-weather">
      <div className="weather-days" role="group" aria-label="Choose forecast day">
        {days.map((entry, index) => {
          const date = new Date(entry.date + 'T12:00:00Z');
          const weather = conditions(entry.code);
          return (
            <button
              type="button" key={entry.date} aria-pressed={index === selected}
              aria-label={fullDate.format(date) + ', ' + weather.label + ', high ' + reading(entry.high, '°C')}
              onClick={() => setSelected(index)}
            >
              <time dateTime={entry.date}>{weekday.format(date)}</time>
              <weather.Icon className={'sky-' + weather.tone} aria-hidden="true" />
              <strong>{reading(entry.high, '°')}</strong>
            </button>
          );
        })}
      </div>

      <div className="weather-detail" aria-live="polite" aria-atomic="true">
        <time dateTime={day.date}>{fullDate.format(new Date(day.date + 'T12:00:00Z'))}</time>
        <div className="weather-summary">
          <div>
            <div className="weather-temperatures">
              <strong aria-label={'High ' + reading(day.high, '°C')}>{Math.round(day.high)}<sup>°C</sup></strong>
              <span>Low {reading(day.low, '°')}</span>
            </div>
            <p>{label}</p>
          </div>
          <Icon aria-hidden="true" className={'sky-' + tone} strokeWidth={1.5} />
        </div>

        {dayAlerts.length > 0 && (
          <div className="weather-alerts" role="alert">
            {dayAlerts.map((a) => (
              <div key={a.text} className={`weather-alert-item weather-alert-${a.level}`}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>{a.text}</span>
              </div>
            ))}
          </div>
        )}

        <dl>
          {metrics.map((metric) => (
            <div key={metric.name}>
              <dt><metric.Icon size={16} aria-hidden="true" />{metric.name}</dt>
              <dd>{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
