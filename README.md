# Weather Intelligence App

A React + Vite Weather Intelligence App built in Google AI Studio App Build using the public Open-Meteo Geocoding and Forecast APIs.

## Features
- City search powered by Open-Meteo Geocoding API
- Current weather metrics (temperature, humidity, wind speed, conditions)
- 7-day forecast cards and temperature trend chart
- Automated planning recommendations
- Graceful error handling for invalid cities and network errors

## APIs Used
- Geocoding: `https://geocoding-api.open-meteo.com/v1/search`
- Forecast: `https://api.open-meteo.com/v1/forecast`

## Google AI Studio to GitHub Workflow
1. Generated the Weather Intelligence App in Google AI Studio App Build.
2. Validated city search, forecast, charts, recommendations, and error states inside AI Studio.
3. Connected the app directly to this GitHub repository using AI Studio's GitHub integration.

## Cloudflare Pages Deployment
1. In Cloudflare, navigate to **Workers & Pages** > **Create** > **Pages** > **Connect to Git**.
2. Select this GitHub repository and confirm the production branch (`main`).
3. Configure build settings:
   - **Framework preset:** Vite (or None)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy** and verify the live `*.pages.dev` URL.
