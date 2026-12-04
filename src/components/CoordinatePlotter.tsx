import React, { useMemo, useState } from 'react';
import type { GeocodingResult } from '../types/geocoding';
import { formatDMS, haversineDistanceKm } from '../utils/geoFormat';

interface CoordinatePlotterProps {
  activeLocation: GeocodingResult | null;
  pinnedLocations: GeocodingResult[];
  onSelectPinned: (loc: GeocodingResult) => void;
}

// Simplified equirectangular continent paths mapped onto 720x360 (lon: -180..180 => 0..720, lat: 90..-90 => 0..360)
const CONTINENT_PATHS: string[] = [
  // North America
  'M 64 56 L 98 48 L 146 44 L 194 42 L 222 58 L 246 72 L 238 92 L 214 108 L 204 128 L 188 140 L 178 158 L 160 162 L 152 146 L 136 132 L 122 118 L 106 102 L 88 94 L 68 82 Z',
  // Greenland
  'M 232 24 L 278 18 L 296 34 L 274 56 L 246 58 L 230 42 Z',
  // South America
  'M 196 164 L 224 166 L 254 188 L 284 206 L 276 238 L 256 268 L 236 298 L 224 316 L 214 308 L 210 278 L 202 246 L 190 212 L 186 184 Z',
  // Europe
  'M 332 96 L 348 76 L 372 62 L 398 54 L 424 62 L 428 84 L 412 102 L 392 108 L 374 114 L 352 114 L 336 108 Z',
  // UK & Ireland
  'M 336 74 L 346 70 L 350 86 L 338 88 Z',
  // Africa
  'M 336 120 L 368 116 L 402 122 L 432 138 L 456 162 L 444 196 L 432 232 L 412 264 L 392 268 L 378 242 L 372 204 L 348 188 L 328 168 L 326 142 Z',
  // Madagascar
  'M 454 224 L 464 218 L 462 244 L 450 248 Z',
  // Asia
  'M 426 56 L 486 44 L 568 42 L 648 50 L 682 64 L 664 88 L 634 104 L 612 122 L 598 144 L 576 164 L 548 176 L 522 158 L 502 178 L 484 168 L 462 154 L 436 140 L 422 116 L 418 86 Z',
  // Japan
  'M 628 96 L 640 88 L 644 106 L 632 118 L 624 110 Z',
  // Indonesia / Maritime SE Asia
  'M 546 186 L 584 184 L 604 196 L 578 202 L 548 196 Z',
  // Australia
  'M 588 224 L 634 216 L 668 232 L 672 264 L 646 282 L 606 276 L 582 256 Z',
  // New Zealand
  'M 692 268 L 704 260 L 702 284 L 688 292 Z',
  // Antarctica Shelf
  'M 20 340 L 180 334 L 360 338 L 540 334 L 700 340 L 720 360 L 0 360 Z',
];

function projectLon(lon: number): number {
  return ((lon + 180) / 360) * 720;
}

function projectLat(lat: number): number {
  return ((90 - lat) / 180) * 360;
}

export const CoordinatePlotter: React.FC<CoordinatePlotterProps> = ({
  activeLocation,
  pinnedLocations,
  onSelectPinned,
}) => {
  const [hoverCoord, setHoverCoord] = useState<{ lat: number; lon: number } | null>(null);

  const activePoint = useMemo(() => {
    if (!activeLocation) return null;
    return {
      x: projectLon(activeLocation.longitude),
      y: projectLat(activeLocation.latitude),
    };
  }, [activeLocation]);

  const secondaryPinned = useMemo(() => {
    return pinnedLocations.filter((p) => p.id !== activeLocation?.id);
  }, [pinnedLocations, activeLocation]);

  const primaryComparison = secondaryPinned[0] ?? null;
  const comparisonDistance = useMemo(() => {
    if (!activeLocation || !primaryComparison) return null;
    return haversineDistanceKm(
      activeLocation.latitude,
      activeLocation.longitude,
      primaryComparison.latitude,
      primaryComparison.longitude
    );
  }, [activeLocation, primaryComparison]);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const lon = relX * 360 - 180;
    const lat = 90 - relY * 180;
    setHoverCoord({ lat, lon });
  };

  const lonLines = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
  const latLines = [-60, -30, 0, 30, 60];

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Equirectangular Coordinate Projection
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            WGS84 graticule plot with 30° meridian and parallel intervals
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono tabular-nums text-slate-600">
          {hoverCoord ? (
            <span>
              Probe: {hoverCoord.lat.toFixed(2)}°, {hoverCoord.lon.toFixed(2)}°
            </span>
          ) : (
            <span className="text-slate-400">Move cursor over grid to probe</span>
          )}
          {comparisonDistance !== null && primaryComparison && (
            <span className="text-sky-700 font-medium">
              Δ {primaryComparison.name}: {Math.round(comparisonDistance).toLocaleString()} km
            </span>
          )}
        </div>
      </div>

      <div className="relative bg-slate-50">
        <svg
          viewBox="0 0 720 360"
          className="w-full h-auto block cursor-crosshair select-none"
          role="img"
          aria-label={
            activeLocation
              ? `World coordinate projection showing ${activeLocation.name} at ${activeLocation.latitude}, ${activeLocation.longitude}`
              : 'World coordinate projection'
          }
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverCoord(null)}
        >
          {/* Ocean background */}
          <rect x="0" y="0" width="720" height="360" fill="#F8FAFC" />

          {/* Tropics & Polar circles */}
          <line
            x1="0"
            y1={projectLat(23.436)}
            x2="720"
            y2={projectLat(23.436)}
            stroke="#E2E8F0"
            strokeDasharray="3 3"
            strokeWidth="0.75"
          />
          <line
            x1="0"
            y1={projectLat(-23.436)}
            x2="720"
            y2={projectLat(-23.436)}
            stroke="#E2E8F0"
            strokeDasharray="3 3"
            strokeWidth="0.75"
          />

          {/* Graticule Meridians & Parallels */}
          {lonLines.map((lon) => {
            const x = projectLon(lon);
            const isPrime = lon === 0;
            return (
              <g key={`lon-${lon}`}>
                <line
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="360"
                  stroke={isPrime ? '#CBD5E1' : '#E2E8F0'}
                  strokeWidth={isPrime ? '1.1' : '0.7'}
                />
                <text
                  x={x + 3}
                  y="353"
                  fontSize="8"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#94A3B8"
                >
                  {lon}°
                </text>
              </g>
            );
          })}

          {latLines.map((lat) => {
            const y = projectLat(lat);
            const isEquator = lat === 0;
            return (
              <g key={`lat-${lat}`}>
                <line
                  x1="0"
                  y1={y}
                  x2="720"
                  y2={y}
                  stroke={isEquator ? '#CBD5E1' : '#E2E8F0'}
                  strokeWidth={isEquator ? '1.1' : '0.7'}
                />
                <text
                  x="6"
                  y={y - 4}
                  fontSize="8"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#94A3B8"
                >
                  {lat}°
                </text>
              </g>
            );
          })}

          {/* Simplified Continents */}
          <g fill="#E2E8F0" stroke="#CBD5E1" strokeWidth="0.75" opacity="0.85">
            {CONTINENT_PATHS.map((d, idx) => (
              <path key={idx} d={d} />
            ))}
          </g>

          {/* Line to primary comparison city if present */}
          {activePoint && primaryComparison && (
            <line
              x1={activePoint.x}
              y1={activePoint.y}
              x2={projectLon(primaryComparison.longitude)}
              y2={projectLat(primaryComparison.latitude)}
              stroke="#0284C7"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity="0.65"
            />
          )}

          {/* Secondary pinned markers */}
          {secondaryPinned.map((loc) => {
            const px = projectLon(loc.longitude);
            const py = projectLat(loc.latitude);
            return (
              <g
                key={loc.id}
                className="cursor-pointer"
                onClick={() => onSelectPinned(loc)}
              >
                <circle
                  cx={px}
                  cy={py}
                  r="4"
                  fill="#FFFFFF"
                  stroke="#475569"
                  strokeWidth="1.5"
                />
                <text
                  x={px + 7}
                  y={py + 3}
                  fontSize="9"
                  fontFamily="DM Sans, sans-serif"
                  fill="#475569"
                >
                  {loc.name}
                </text>
              </g>
            );
          })}

          {/* Active Location Crosshairs & Reticle */}
          {activePoint && activeLocation && (
            <g>
              <line
                x1={activePoint.x}
                y1="0"
                x2={activePoint.x}
                y2="360"
                stroke="#0284C7"
                strokeWidth="1"
                opacity="0.35"
              />
              <line
                x1="0"
                y1={activePoint.y}
                x2="720"
                y2={activePoint.y}
                stroke="#0284C7"
                strokeWidth="1"
                opacity="0.35"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="11"
                fill="#0284C7"
                fillOpacity="0.12"
                stroke="#0284C7"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4"
                fill="#0284C7"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />

              {/* Label placement adjusted near edges */}
              <g
                transform={`translate(${
                  activePoint.x > 540 ? activePoint.x - 150 : activePoint.x + 14
                }, ${activePoint.y < 42 ? activePoint.y + 18 : activePoint.y - 12})`}
              >
                <rect
                  x="0"
                  y="-12"
                  width="136"
                  height="32"
                  rx="4"
                  fill="#0F172A"
                  fillOpacity="0.92"
                />
                <text
                  x="8"
                  y="1"
                  fontSize="10"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fill="#FFFFFF"
                >
                  {activeLocation.name.slice(0, 18)}
                </text>
                <text
                  x="8"
                  y="13"
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                  fill="#BAE6FD"
                >
                  {activeLocation.latitude.toFixed(3)}, {activeLocation.longitude.toFixed(3)}
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>

      {activeLocation && (
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-t border-slate-200 bg-white text-xs">
          <div className="px-4 py-3">
            <div className="text-slate-500">Latitude (DMS)</div>
            <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
              {formatDMS(activeLocation.latitude, true)}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500">Longitude (DMS)</div>
            <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
              {formatDMS(activeLocation.longitude, false)}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500">Decimal Degrees</div>
            <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
              {activeLocation.latitude.toFixed(4)}, {activeLocation.longitude.toFixed(4)}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-slate-500">Elevation</div>
            <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
              {activeLocation.elevation !== undefined ? `${activeLocation.elevation} m` : '—'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
