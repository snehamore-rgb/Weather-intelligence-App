import React, { useMemo, useState } from 'react';
import type { WeatherDaily } from '../types/geocoding';
import { describeWeatherCode } from '../utils/geoFormat';

interface DailyTelemetryChartProps {
  daily: WeatherDaily;
  unit: 'C' | 'F';
}

function toDisplayTemp(celsius: number, unit: 'C' | 'F'): number {
  return unit === 'C' ? celsius : (celsius * 9) / 5 + 32;
}

function formatDayShort(isoDate: string, idx: number): string {
  if (idx === 0) return 'Today';
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'numeric',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return isoDate;
  }
}

export const DailyTelemetryChart: React.FC<DailyTelemetryChartProps> = ({
  daily,
  unit,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const series = useMemo(() => {
    return daily.time.map((dateStr, i) => ({
      dateStr,
      label: formatDayShort(dateStr, i),
      tMax: toDisplayTemp(daily.temperature_2m_max[i], unit),
      tMin: toDisplayTemp(daily.temperature_2m_min[i], unit),
      precipProb: daily.precipitation_probability_max[i] ?? 0,
      weatherCode: daily.weather_code[i] ?? 0,
    }));
  }, [daily, unit]);

  const width = 680;
  const height = 220;
  const padLeft = 42;
  const padRight = 22;
  const padTop = 20;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { minTemp, maxTemp, points, maxPath, minPath, bandArea } = useMemo(() => {
    if (series.length === 0) {
      return {
        minTemp: 0,
        maxTemp: 10,
        points: [],
        maxPath: '',
        minPath: '',
        bandArea: '',
      };
    }
    const allTemps = series.flatMap((s) => [s.tMin, s.tMax]);
    const rawMin = Math.min(...allTemps);
    const rawMax = Math.max(...allTemps);
    const pad = Math.max(2, (rawMax - rawMin) * 0.18);
    const minT = Math.floor(rawMin - pad);
    const maxT = Math.ceil(rawMax + pad);
    const span = Math.max(1, maxT - minT);

    const pts = series.map((item, i) => {
      const x = padLeft + (i / Math.max(1, series.length - 1)) * plotW;
      const yMax = padTop + ((maxT - item.tMax) / span) * plotH;
      const yMin = padTop + ((maxT - item.tMin) / span) * plotH;
      return { x, yMax, yMin, ...item };
    });

    const dMax = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yMax.toFixed(1)}`)
      .join(' ');
    const dMin = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yMin.toFixed(1)}`)
      .join(' ');
    const band =
      pts.length > 1
        ? `${dMax} ${[...pts]
            .reverse()
            .map((p) => `L ${p.x.toFixed(1)} ${p.yMin.toFixed(1)}`)
            .join(' ')} Z`
        : '';

    return {
      minTemp: minT,
      maxTemp: maxT,
      points: pts,
      maxPath: dMax,
      minPath: dMin,
      bandArea: band,
    };
  }, [series, plotW, plotH]);

  const inspected = activeIndex !== null ? points[activeIndex] : points[0];

  if (series.length === 0) return null;

  const yTicks = [minTemp, Math.round((minTemp + maxTemp) / 2), maxTemp];

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            7-Day Temperature Envelope & Precipitation Probability
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily maximum/minimum temperature bounds and peak precipitation likelihood
          </p>
        </div>

        {inspected && (
          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-700">
            <span>{inspected.label}</span>
            <span className="font-semibold text-sky-700">
              High {inspected.tMax.toFixed(1)}°{unit}
            </span>
            <span className="text-slate-600">
              Low {inspected.tMin.toFixed(1)}°{unit}
            </span>
            <span className="text-slate-500">
              Precip {inspected.precipProb}%
            </span>
            <span className="hidden sm:inline font-sans text-slate-500">
              {describeWeatherCode(inspected.weatherCode)}
            </span>
          </div>
        )}
      </div>

      <div className="px-4 py-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block select-none"
          onMouseLeave={() => setActiveIndex(null)}
        >
          {yTicks.map((tick) => {
            const y =
              padTop + ((maxTemp - tick) / Math.max(1, maxTemp - minTemp)) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#64748B"
                >
                  {tick}°
                </text>
              </g>
            );
          })}

          {/* Precipitation probability bars */}
          {points.map((pt, i) => {
            const barH = (pt.precipProb / 100) * (plotH * 0.42);
            const barW = Math.max(14, plotW / series.length - 44);
            return (
              <rect
                key={`bar-${i}`}
                x={pt.x - barW / 2}
                y={padTop + plotH - barH}
                width={barW}
                height={barH}
                rx="2"
                fill="#BAE6FD"
                opacity="0.7"
              />
            );
          })}

          {/* Thermal envelope fill */}
          {bandArea && <path d={bandArea} fill="#0284C7" fillOpacity="0.1" />}

          {/* Min & Max polylines */}
          {minPath && (
            <path
              d={minPath}
              fill="none"
              stroke="#64748B"
              strokeWidth="1.75"
              strokeDasharray="4 3"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {maxPath && (
            <path
              d={maxPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Data vertices */}
          {points.map((pt, i) => (
            <g key={`pts-${i}`}>
              <circle
                cx={pt.x}
                cy={pt.yMax}
                r={activeIndex === i ? 4.5 : 3}
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
              <circle
                cx={pt.x}
                cy={pt.yMin}
                r={activeIndex === i ? 4 : 2.5}
                fill="#64748B"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          ))}

          {/* Crosshair vertical line */}
          {activeIndex !== null && points[activeIndex] && (
            <line
              x1={points[activeIndex].x}
              y1={padTop}
              x2={points[activeIndex].x}
              y2={padTop + plotH}
              stroke="#0F172A"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.35"
            />
          )}

          {/* X-axis day labels */}
          {points.map((pt, i) => (
            <text
              key={`xlabel-${i}`}
              x={pt.x}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
              fill="#64748B"
            >
              {pt.label}
            </text>
          ))}

          {/* Hover bands */}
          {points.map((pt, i) => {
            const stepW = plotW / Math.max(1, series.length - 1);
            return (
              <rect
                key={`hit-${i}`}
                x={pt.x - stepW / 2}
                y={padTop}
                width={stepW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setActiveIndex(i)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
