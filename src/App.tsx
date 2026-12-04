import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Download,
  Loader2,
  Search,
} from 'lucide-react';
import { CoordinatePlotter } from './components/CoordinatePlotter';
import { DailyTelemetryChart } from './components/DailyTelemetryChart';
import { JsonInspector } from './components/JsonInspector';
import { PinnedComparisonTable } from './components/PinnedComparisonTable';
import { SevenDayTable } from './components/SevenDayTable';
import {
  buildForecastUrl,
  buildGeocodingUrl,
  fetchForecastForLocation,
  fetchGeocoding,
} from './services/openMeteo';
import type {
  GeocodingApiResponse,
  GeocodingResult,
  WeatherApiResponse,
} from './types/geocoding';
import {
  describeFeatureCode,
  describeWeatherCode,
  formatLocalTime,
  formatUtcOffset,
} from './utils/geoFormat';

const PRESET_CITIES = [
  'Tokyo',
  'London',
  'New York',
  'Zurich',
  'Nairobi',
  'Reykjavik',
];

const LANGUAGES = [
  { code: 'en', label: 'English (en)' },
  { code: 'de', label: 'Deutsch (de)' },
  { code: 'fr', label: 'Français (fr)' },
  { code: 'es', label: 'Español (es)' },
  { code: 'it', label: 'Italiano (it)' },
  { code: 'pt', label: 'Português (pt)' },
  { code: 'ja', label: '日本語 (ja)' },
];

const STORAGE_KEY = 'meridian_pinned_locations_v1';

function loadPinnedFromStorage(): GeocodingResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [cityInput, setCityInput] = useState('Tokyo');
  const [count, setCount] = useState<number>(1);
  const [language, setLanguage] = useState<string>('en');
  const [unit, setUnit] = useState<'C' | 'F'>('C');

  const [geoResponse, setGeoResponse] = useState<GeocodingApiResponse | null>(null);
  const [activeQueryUrl, setActiveQueryUrl] = useState<string>(
    buildGeocodingUrl({ city: 'Tokyo', count: 1, language: 'en' })
  );
  const [activeForecastUrl, setActiveForecastUrl] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<GeocodingResult[]>([]);
  const [activeLocation, setActiveLocation] = useState<GeocodingResult | null>(null);
  const [weather, setWeather] = useState<WeatherApiResponse | null>(null);

  const [isLoadingGeo, setIsLoadingGeo] = useState<boolean>(true);
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasSearchedEmpty, setHasSearchedEmpty] = useState<boolean>(false);

  const [pinnedLocations, setPinnedLocations] = useState<GeocodingResult[]>(() =>
    loadPinnedFromStorage()
  );

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(pinnedLocations));
    } catch {
      // Ignore storage quota errors
    }
  }, [pinnedLocations]);

  const loadWeatherForLocation = useCallback(
    async (loc: GeocodingResult, signal?: AbortSignal) => {
      setIsLoadingWeather(true);
      setActiveForecastUrl(buildForecastUrl(loc));
      try {
        const { data, url } = await fetchForecastForLocation(loc, signal);
        setActiveForecastUrl(url);
        setWeather(data);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setWeather(null);
        }
      } finally {
        setIsLoadingWeather(false);
      }
    },
    []
  );

  const runSearch = useCallback(
    async (targetCity: string, targetCount: number, targetLang: string) => {
      const trimmed = targetCity.trim();
      if (!trimmed) {
        setErrorMessage('Enter a city or settlement name to resolve.');
        return;
      }

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoadingGeo(true);
      setErrorMessage(null);
      setHasSearchedEmpty(false);

      const params = { city: trimmed, count: targetCount, language: targetLang };
      setActiveQueryUrl(buildGeocodingUrl(params));

      try {
        const { data, url } = await fetchGeocoding(params, controller.signal);
        setActiveQueryUrl(url);
        setGeoResponse(data);

        const results = data.results ?? [];
        setCandidates(results);

        if (results.length === 0) {
          setActiveLocation(null);
          setWeather(null);
          setActiveForecastUrl(null);
          setHasSearchedEmpty(true);
          return;
        }

        const primary = results[0];
        setActiveLocation(primary);
        await loadWeatherForLocation(primary, controller.signal);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to reach Open-Meteo Geocoding API.'
        );
      } finally {
        setIsLoadingGeo(false);
      }
    },
    [loadWeatherForLocation]
  );

  useEffect(() => {
    void runSearch('Tokyo', 1, 'en');
    return () => {
      abortRef.current?.abort();
    };
  }, [runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(cityInput, count, language);
  };

  const handlePresetClick = (preset: string) => {
    setCityInput(preset);
    void runSearch(preset, count, language);
  };

  const handleSelectCandidate = (loc: GeocodingResult) => {
    setActiveLocation(loc);
    void loadWeatherForLocation(loc);
  };

  const handleSelectPinned = (loc: GeocodingResult) => {
    setCityInput(loc.name);
    setActiveLocation(loc);
    setCandidates([loc]);
    setHasSearchedEmpty(false);
    setErrorMessage(null);
    const url = buildGeocodingUrl({ city: loc.name, count, language });
    setActiveQueryUrl(url);
    void loadWeatherForLocation(loc);
  };

  const isPinned = activeLocation
    ? pinnedLocations.some((p) => p.id === activeLocation.id)
    : false;

  const togglePinActive = () => {
    if (!activeLocation) return;
    setPinnedLocations((prev) => {
      if (prev.some((p) => p.id === activeLocation.id)) {
        return prev.filter((p) => p.id !== activeLocation.id);
      }
      return [activeLocation, ...prev];
    });
  };

  const handleExportJson = () => {
    const payload = {
      geocodingUrl: activeQueryUrl,
      forecastUrl: activeForecastUrl,
      exportedAt: new Date().toISOString(),
      geocoding: geoResponse,
      activeLocation,
      forecast: weather,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    const slug = (activeLocation?.name ?? cityInput ?? 'geocoding')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    anchor.download = `open-meteo-${slug}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const formatTemp = (celsius: number) => {
    const val = unit === 'C' ? celsius : (celsius * 9) / 5 + 32;
    return val.toFixed(1);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Meridian Geocoder
          </a>

          {/* Zone 2: 4 concise single-line text links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#lookup"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Lookup
            </a>
            <a
              href="#coordinates"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Coordinates
            </a>
            <a
              href="#forecast"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Forecast
            </a>
            <a
              href="#comparison"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Comparison
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={!geoResponse}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Lookup & Query Builder Section */}
        <section id="lookup" className="space-y-5">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              City Geocoding & Coordinate Observatory
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Query the Open-Meteo Geocoding endpoint to resolve global settlements into WGS84 coordinates, elevation, administrative hierarchy, and live surface telemetry.
            </p>
          </div>

          {/* Search & Parameter Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6">
                <label
                  htmlFor="city-search"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  City or Settlement Name
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="city-search"
                    type="text"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    placeholder="Enter city name (e.g. Tokyo, Zurich, Lisbon)"
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="result-count"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Match Count
                </label>
                <select
                  id="result-count"
                  value={count}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCount(next);
                    if (cityInput.trim()) {
                      void runSearch(cityInput, next, language);
                    }
                  }}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600 font-mono tabular-nums"
                >
                  <option value={1}>count=1 (Best)</option>
                  <option value={5}>count=5</option>
                  <option value={10}>count=10</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="query-language"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Language
                </label>
                <select
                  id="query-language"
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value;
                    setLanguage(next);
                    if (cityInput.trim()) {
                      void runSearch(cityInput, count, next);
                    }
                  }}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex items-end">
                <button
                  type="submit"
                  disabled={isLoadingGeo}
                  className="w-full h-10 px-4 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-md transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {isLoadingGeo && <Loader2 className="w-4 h-4 animate-spin" />}
                  Resolve City
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">Quick lookup:</span>
                {PRESET_CITIES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeLocation?.name.toLowerCase() === preset.toLowerCase()
                        ? 'bg-sky-50 border-sky-300 text-sky-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="text-xs font-mono text-slate-500 truncate max-w-full">
                format=json
              </div>
            </div>
          </form>

          {/* Candidate Switcher when count > 1 */}
          {candidates.length > 1 && (
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs font-medium text-slate-500 mb-2.5">
                {candidates.length} geocoding matches returned — select a candidate to inspect:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {candidates.map((cand) => {
                  const selected = activeLocation?.id === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => handleSelectCandidate(cand)}
                      className={`text-left px-3.5 py-2.5 rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-sky-50 border-sky-600 text-slate-900'
                          : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold truncate">
                          {cand.name}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {cand.country_code ?? '—'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {[cand.admin1, cand.country].filter(Boolean).join(', ') || 'Unknown region'}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                        {cand.latitude.toFixed(3)}, {cand.longitude.toFixed(3)}
                        {cand.population ? ` · Pop. ${cand.population.toLocaleString()}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-900"
            >
              <div className="flex items-center gap-3 text-sm">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => void runSearch(cityInput, count, language)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-rose-300 text-rose-800 rounded hover:bg-rose-100 transition-colors cursor-pointer"
              >
                Retry Request
              </button>
            </div>
          )}

          {/* Empty Search State */}
          {hasSearchedEmpty && !isLoadingGeo && !errorMessage && (
            <div className="bg-white border border-slate-200 rounded-lg px-6 py-10 text-center space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                No matching locations returned for "{cityInput}"
              </h2>
              <p className="text-sm text-slate-600 max-w-lg mx-auto">
                The Open-Meteo Geocoding API did not find a settlement matching that query. Verify spelling or switch match count to inspect broader candidates.
              </p>
              <div className="pt-1 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => handlePresetClick('Tokyo')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors cursor-pointer"
                >
                  Reset to Tokyo
                </button>
                {count === 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCount(5);
                      void runSearch(cityInput, 5, language);
                    }}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  >
                    Retry with count=5
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Loading Skeleton */}
        {isLoadingGeo && !activeLocation && (
          <div className="space-y-6 animate-pulse">
            <div className="h-24 bg-white border border-slate-200 rounded-lg" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-24 bg-white border border-slate-200 rounded-lg" />
              ))}
            </div>
            <div className="h-80 bg-white border border-slate-200 rounded-lg" />
          </div>
        )}

        {/* Active Resolved Location Workspace */}
        {activeLocation && (
          <>
            {/* Active Location Banner + Workspace Toolbar */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                      {activeLocation.name}
                    </h2>
                    <span className="text-sm font-medium text-slate-500">
                      {[activeLocation.admin1, activeLocation.country]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </div>

                  {/* Zero-pill unboxed metadata with typographic separators */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
                    <span>GeoNames #{activeLocation.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeLocation.timezone ?? 'UTC'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeLocation.latitude.toFixed(4)}°,{' '}
                      {activeLocation.longitude.toFixed(4)}°
                    </span>
                    {geoResponse?.generationtime_ms !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          API time {geoResponse.generationtime_ms.toFixed(2)} ms
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Workspace Toolbar Controls */}
                <div className="flex items-center gap-3 shrink-0">
                  <div
                    role="group"
                    aria-label="Temperature unit"
                    className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
                  >
                    <button
                      type="button"
                      onClick={() => setUnit('C')}
                      className={`px-3 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        unit === 'C'
                          ? 'bg-white text-slate-900'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      °C
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit('F')}
                      className={`px-3 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        unit === 'F'
                          ? 'bg-white text-slate-900'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      °F
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={togglePinActive}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isPinned
                        ? 'bg-sky-50 border-sky-300 text-sky-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {isPinned ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-sky-700" />
                        Pinned to Matrix
                      </>
                    ) : (
                      <>
                        <Bookmark className="w-3.5 h-3.5 text-slate-500" />
                        Pin to Matrix
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 4-Column Primary Telemetry KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Current Temperature
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                      {weather
                        ? `${formatTemp(weather.current.temperature_2m)}°`
                        : isLoadingWeather
                        ? '—'
                        : 'N/A'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {unit}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {weather
                      ? describeWeatherCode(weather.current.weather_code)
                      : 'Loading current conditions'}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Apparent Temperature
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                      {weather
                        ? `${formatTemp(weather.current.apparent_temperature)}°`
                        : '—'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {unit}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {weather
                      ? `Today ${formatTemp(weather.daily.temperature_2m_min[0])}° – ${formatTemp(weather.daily.temperature_2m_max[0])}°`
                      : 'Awaiting telemetry'}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Relative Humidity
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                      {weather
                        ? weather.current.relative_humidity_2m
                        : '—'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      %
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {weather
                      ? `Max precip prob. ${weather.daily.precipitation_probability_max[0] ?? 0}% today`
                      : 'Awaiting telemetry'}
                  </div>
                </div>

                <div className="px-5 py-4">
                  <div className="text-xs font-medium text-slate-500">
                    Wind Speed (10 m)
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                      {weather
                        ? weather.current.wind_speed_10m.toFixed(1)
                        : '—'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      km/h
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 truncate">
                    {activeLocation.population !== undefined
                      ? `Pop. ${activeLocation.population.toLocaleString()}`
                      : describeFeatureCode(activeLocation.feature_code)}
                  </div>
                </div>
              </div>
            </section>

            {/* Coordinates & Geodetic Profile Split Grid */}
            <section
              id="coordinates"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-7">
                <CoordinatePlotter
                  activeLocation={activeLocation}
                  pinnedLocations={pinnedLocations}
                  onSelectPinned={handleSelectPinned}
                />
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Geodetic & Administrative Record
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Structured fields decoded from GeoNames record #{activeLocation.id}
                  </p>
                </div>

                <dl className="divide-y divide-slate-200 text-sm">
                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Country</dt>
                    <dd className="font-medium text-slate-900 text-right">
                      {activeLocation.country ?? '—'}{' '}
                      {activeLocation.country_code
                        ? `(${activeLocation.country_code})`
                        : ''}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Admin Division 1</dt>
                    <dd className="font-medium text-slate-900 text-right">
                      {activeLocation.admin1 ?? '—'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Admin Division 2</dt>
                    <dd className="font-medium text-slate-900 text-right">
                      {activeLocation.admin2 ?? '—'}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Feature Class</dt>
                    <dd className="font-mono text-xs text-slate-800 text-right">
                      {activeLocation.feature_code ?? '—'} ·{' '}
                      {describeFeatureCode(activeLocation.feature_code)}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">IANA Timezone</dt>
                    <dd className="font-mono text-xs text-slate-800 text-right">
                      {activeLocation.timezone ?? '—'}{' '}
                      {weather ? `(${formatUtcOffset(weather.utc_offset_seconds)})` : ''}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Local Wall Time</dt>
                    <dd className="font-mono tabular-nums text-xs font-medium text-slate-900 text-right">
                      {formatLocalTime(activeLocation.timezone)}
                    </dd>
                  </div>

                  <div className="px-5 py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Postal Codes</dt>
                    <dd className="font-mono tabular-nums text-xs text-slate-800 text-right max-w-[200px] truncate">
                      {activeLocation.postcodes &&
                      activeLocation.postcodes.length > 0
                        ? activeLocation.postcodes.slice(0, 4).join(', ')
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            {/* Forecast Telemetry Section */}
            {weather && (
              <section id="forecast" className="space-y-6">
                <DailyTelemetryChart daily={weather.daily} unit={unit} />
                <SevenDayTable daily={weather.daily} unit={unit} />
              </section>
            )}
          </>
        )}

        {/* Multi-City Pinned Comparison Matrix */}
        <section id="comparison">
          <PinnedComparisonTable
            activeLocation={activeLocation}
            pinnedLocations={pinnedLocations}
            onSelect={handleSelectPinned}
            onRemove={(id) =>
              setPinnedLocations((prev) => prev.filter((item) => item.id !== id))
            }
            onClearAll={() => setPinnedLocations([])}
          />
        </section>

        {/* Raw Open-Meteo Endpoint & JSON Payload Inspector */}
        <section>
          <JsonInspector
            geocodingUrl={activeQueryUrl}
            geocodingResponse={geoResponse}
            forecastUrl={activeForecastUrl}
            forecastResponse={weather}
          />
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>
            Meridian Geocoder · Real-time spatial resolution via Open-Meteo Geocoding & Forecast APIs
          </span>
          <a
            href="https://open-meteo.com/en/docs/geocoding-api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-600 hover:text-sky-700 hover:underline underline-offset-4"
          >
            Open-Meteo Geocoding Documentation
          </a>
        </div>
      </footer>
    </div>
  );
}
