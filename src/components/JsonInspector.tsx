import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import type { GeocodingApiResponse, WeatherApiResponse } from '../types/geocoding';

interface JsonInspectorProps {
  geocodingUrl: string;
  geocodingResponse: GeocodingApiResponse | null;
  forecastUrl: string | null;
  forecastResponse: WeatherApiResponse | null;
}

export const JsonInspector: React.FC<JsonInspectorProps> = ({
  geocodingUrl,
  geocodingResponse,
  forecastUrl,
  forecastResponse,
}) => {
  const [activeTab, setActiveTab] = useState<'geocoding' | 'forecast'>('geocoding');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const showingForecast = activeTab === 'forecast';
  const activeUrl = showingForecast ? forecastUrl ?? '' : geocodingUrl;
  const activePayload = showingForecast ? forecastResponse : geocodingResponse;
  const formattedJson = activePayload ? JSON.stringify(activePayload, null, 2) : '';

  const copyText = async (text: string, type: 'url' | 'json') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'url') {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 1800);
      } else {
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 1800);
      }
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Open-Meteo Endpoint & JSON Payload Inspector
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect the live Geocoding and Forecast REST requests and responses
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="API endpoint tab"
            className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'geocoding'}
              onClick={() => setActiveTab('geocoding')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'geocoding'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Geocoding API
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'forecast'}
              onClick={() => setActiveTab('forecast')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'forecast'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Forecast API
            </button>
          </div>

          <button
            type="button"
            onClick={() => copyText(activeUrl, 'url')}
            disabled={!activeUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copiedUrl ? 'Copied URL' : 'Copy URL'}
          </button>
          <button
            type="button"
            onClick={() => copyText(formattedJson, 'json')}
            disabled={!activePayload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
            {copiedJson ? 'Copied JSON' : 'Copy JSON'}
          </button>
        </div>
      </div>

      <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
        <code className="text-xs font-mono text-sky-800 break-all">
          {activeUrl || 'No active endpoint URL'}
        </code>
        {activeUrl && (
          <a
            href={activeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-sky-700 whitespace-nowrap shrink-0"
          >
            <span>Open</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      <div className="p-5 bg-slate-900 text-slate-100 overflow-x-auto max-h-80">
        {activePayload ? (
          <pre className="text-xs font-mono leading-relaxed tabular-nums">
            {formattedJson}
          </pre>
        ) : (
          <div className="text-xs font-mono text-slate-400">
            {showingForecast
              ? 'Resolve a city to inspect its Open-Meteo Forecast JSON payload.'
              : 'Execute a city search to inspect the Open-Meteo Geocoding JSON payload.'}
          </div>
        )}
      </div>
    </div>
  );
};
