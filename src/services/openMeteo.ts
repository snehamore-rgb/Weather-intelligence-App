import type {
  GeocodingApiResponse,
  GeocodingResult,
  SearchParams,
  WeatherApiResponse,
} from '../types/geocoding';

export function buildGeocodingUrl(params: SearchParams): string {
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.searchParams.set('name', params.city.trim());
  url.searchParams.set('count', String(params.count));
  url.searchParams.set('language', params.language);
  url.searchParams.set('format', 'json');
  return url.toString();
}

export async function fetchGeocoding(
  params: SearchParams,
  signal?: AbortSignal
): Promise<{ data: GeocodingApiResponse; url: string }> {
  const url = buildGeocodingUrl(params);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Geocoding request failed (${response.status})`);
  }
  const data = (await response.json()) as GeocodingApiResponse;
  if (data.error) {
    throw new Error(data.reason || 'Open-Meteo geocoding returned an error');
  }
  return { data, url };
}

export function buildForecastUrl(
  geo: Pick<GeocodingResult, 'latitude' | 'longitude'>
): string {
  const params = new URLSearchParams({
    latitude: String(geo.latitude),
    longitude: String(geo.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString().replace(/%2C/g, ',')}`;
}

export async function fetchForecastForLocation(
  geo: Pick<GeocodingResult, 'latitude' | 'longitude'>,
  signal?: AbortSignal
): Promise<{ data: WeatherApiResponse; url: string }> {
  const url = buildForecastUrl(geo);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Forecast request failed (${response.status})`);
  }
  const data = (await response.json()) as WeatherApiResponse;
  return { data, url };
}
