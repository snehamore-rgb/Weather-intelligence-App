import React from 'react';
import { Trash2 } from 'lucide-react';
import type { GeocodingResult } from '../types/geocoding';
import { haversineDistanceKm } from '../utils/geoFormat';

interface PinnedComparisonTableProps {
  activeLocation: GeocodingResult | null;
  pinnedLocations: GeocodingResult[];
  onSelect: (loc: GeocodingResult) => void;
  onRemove: (id: number) => void;
  onClearAll: () => void;
}

export const PinnedComparisonTable: React.FC<PinnedComparisonTableProps> = ({
  activeLocation,
  pinnedLocations,
  onSelect,
  onRemove,
  onClearAll,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Pinned Location Matrix
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare resolved coordinates, elevation, population, and great-circle distance from active city
          </p>
        </div>
        {pinnedLocations.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Clear Pinned
          </button>
        )}
      </div>

      {pinnedLocations.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-slate-600">
            No locations pinned yet. Search a city and click "Pin to Matrix" to plot and compare coordinates side by side.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/40">
                <th className="py-2.5 px-5 font-medium">Location</th>
                <th className="py-2.5 px-4 font-medium">Country / Region</th>
                <th className="py-2.5 px-4 font-medium text-right">Coordinates</th>
                <th className="py-2.5 px-4 font-medium text-right">Elevation</th>
                <th className="py-2.5 px-4 font-medium text-right">Population</th>
                <th className="py-2.5 px-4 font-medium text-right">Distance</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pinnedLocations.map((loc) => {
                const isActive = activeLocation?.id === loc.id;
                const distanceKm =
                  activeLocation && !isActive
                    ? haversineDistanceKm(
                        activeLocation.latitude,
                        activeLocation.longitude,
                        loc.latitude,
                        loc.longitude
                      )
                    : null;

                return (
                  <tr
                    key={loc.id}
                    className={`transition-colors ${
                      isActive ? 'bg-sky-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 px-5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelect(loc)}
                        className="font-medium text-slate-900 hover:text-sky-700 text-left cursor-pointer"
                      >
                        {loc.name}
                        {isActive && (
                          <span className="ml-2 text-xs font-normal text-sky-700">
                            (Active)
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {[loc.admin1, loc.country].filter(Boolean).join(', ') || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 text-right whitespace-nowrap">
                      {loc.latitude.toFixed(4)}, {loc.longitude.toFixed(4)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 text-right whitespace-nowrap">
                      {loc.elevation !== undefined ? `${loc.elevation} m` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 text-right whitespace-nowrap">
                      {loc.population !== undefined ? loc.population.toLocaleString() : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 text-right whitespace-nowrap">
                      {isActive
                        ? 'Origin'
                        : distanceKm !== null
                        ? `${Math.round(distanceKm).toLocaleString()} km`
                        : '—'}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRemove(loc.id)}
                        aria-label={`Remove ${loc.name} from pinned comparison`}
                        className="inline-flex items-center justify-center p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
