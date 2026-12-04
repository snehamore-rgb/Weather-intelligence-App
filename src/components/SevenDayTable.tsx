import React from 'react';
import type { WeatherDaily } from '../types/geocoding';
import { describeWeatherCode } from '../utils/geoFormat';

interface SevenDayTableProps {
  daily: WeatherDaily;
  unit: 'C' | 'F';
}

function formatTemp(celsius: number, unit: 'C' | 'F'): string {
  const val = unit === 'C' ? celsius : (celsius * 9) / 5 + 32;
  return `${val.toFixed(1)}°`;
}

function formatDayLabel(isoDate: string, idx: number): string {
  if (idx === 0) return 'Today';
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export const SevenDayTable: React.FC<SevenDayTableProps> = ({ daily, unit }) => {
  if (!daily.time || daily.time.length === 0) return null;

  const overallMin = Math.min(...daily.temperature_2m_min);
  const overallMax = Math.max(...daily.temperature_2m_max);
  const tempRange = Math.max(1, overallMax - overallMin);

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <h3 className="text-sm font-semibold text-slate-900">
          7-Day Forecast Breakdown
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Daily WMO condition, min/max temperature envelope, and maximum precipitation probability
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/40">
              <th className="py-2.5 px-5 font-medium">Date</th>
              <th className="py-2.5 px-4 font-medium">Condition</th>
              <th className="py-2.5 px-4 font-medium">Temperature Range</th>
              <th className="py-2.5 px-5 font-medium text-right">Max Precip Prob.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {daily.time.map((dateStr, i) => {
              const tMin = daily.temperature_2m_min[i];
              const tMax = daily.temperature_2m_max[i];
              const precipProb = daily.precipitation_probability_max[i] ?? 0;
              const leftPct = ((tMin - overallMin) / tempRange) * 100;
              const widthPct = Math.max(4, ((tMax - tMin) / tempRange) * 100);

              return (
                <tr key={dateStr} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                    {formatDayLabel(dateStr, i)}
                  </td>
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                    {describeWeatherCode(daily.weather_code[i])}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <span className="font-mono tabular-nums text-xs text-slate-500 w-11 text-right">
                        {formatTemp(tMin, unit)}
                      </span>
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full relative overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 bg-sky-600 rounded-full"
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                          }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-xs font-medium text-slate-900 w-11">
                        {formatTemp(tMax, unit)}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-700 text-right whitespace-nowrap">
                    {precipProb}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
