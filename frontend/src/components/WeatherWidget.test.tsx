import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WeatherWidget, { getWeatherAlerts, type WeatherDay } from './WeatherWidget';

const mockDays: WeatherDay[] = [
  { date: '2026-07-10', low: 14, high: 24, code: 1, rain: 10, precipitation: 0, snow: 0, humidity: 55, wind: 12 },
  { date: '2026-07-11', low: -2, high: 4, code: 95, rain: 90, precipitation: 22, snow: 4, humidity: 88, wind: 48 },
];

describe('WeatherWidget & alerts', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('flags severe weather alerts accurately', () => {
    expect(getWeatherAlerts(mockDays[0])).toHaveLength(0);
    const alerts = getWeatherAlerts(mockDays[1]);
    expect(alerts.some((a) => a.text.includes('Thunderstorm'))).toBe(true);
    expect(alerts.some((a) => a.text.includes('Snowfall'))).toBe(true);
    expect(alerts.some((a) => a.text.includes('Heavy rain'))).toBe(true);
    expect(alerts.some((a) => a.text.includes('Sub-zero'))).toBe(true);
    expect(alerts.some((a) => a.text.includes('gusts'))).toBe(true);
  });

  it('switches forecast days and displays alerts on severe days', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(mockDays), { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );

    render(<WeatherWidget lat={31.02} lon={78.17} />);

    await waitFor(() => {
      expect(screen.getByText('Partly cloudy')).toBeInTheDocument();
    });

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[1]);

    expect(screen.getByText('Thunderstorms')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Thunderstorm risk');
  });
});
