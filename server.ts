import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import {
  fuseWeatherProviderReadings,
  mapMetNoSymbolToWmoCode,
  mapWttrCodeToWmoCode,
  type SiteWeatherReading,
  type WeatherProviderSample,
} from './src/utils/weatherService';

dotenv.config();

const PORT = 3000;
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;
const STATION_FALLBACK_TTL_MS = 15 * 60 * 1000;
const serverWeatherCache = new Map<
  string,
  { expiresAt: number; reading: SiteWeatherReading }
>();
const stationSampleCache = new Map<
  string,
  { expiresAt: number; sample: WeatherProviderSample }
>();

async function fetchJsonWithTimeout(
  url: string,
  headers: Record<string, string> = {},
  timeoutMs: number = 5500
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', ...headers },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
const JSON_RECORDS_FILE = path.join(process.cwd(), 'astra_records.json');
const LEGACY_MIRROR_FILE = path.join(process.cwd(), 'mysql_cpanel_store.json');

interface PersistedJsonStore {
  pinCode: string;
  lastSyncedAt: string | null;
  pinApproved: boolean;
  payload: Record<string, unknown> | null;
}

function readJsonStore(): PersistedJsonStore {
  try {
    if (fs.existsSync(JSON_RECORDS_FILE)) {
      const raw = fs.readFileSync(JSON_RECORDS_FILE, 'utf-8');
      return JSON.parse(raw);
    }
    if (fs.existsSync(LEGACY_MIRROR_FILE)) {
      const raw = fs.readFileSync(LEGACY_MIRROR_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {
    // Fallback below
  }
  return {
    pinCode: process.env.SYNC_APPROVAL_PIN || '133702',
    lastSyncedAt: null,
    pinApproved: false,
    payload: null,
  };
}

function writeJsonStore(store: PersistedJsonStore): void {
  try {
    fs.writeFileSync(JSON_RECORDS_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Ignore write error in read-only environments
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Check JSON store status
  app.get(['/api/records/status', '/api/mysql/status'], (_req, res) => {
    const store = readJsonStore();
    res.json({
      connected: true,
      mode: 'json_file_store',
      hostLabel: 'astra_records.json',
      lastSyncedAt: store.lastSyncedAt,
      pinApproved: store.pinApproved,
    });
  });

  // Get stored records from astra_records.json
  app.get(['/api/records', '/api/mysql/state'], (_req, res) => {
    const store = readJsonStore();
    res.json({
      lastSyncedAt: store.lastSyncedAt,
      pinApproved: store.pinApproved,
      payload: store.payload,
    });
  });

  // Save/update records anytime into astra_records.json (when unlocked or approved via 6-digit PIN)
  app.post(['/api/records/save', '/api/mysql/sync'], (req, res) => {
    const { pin, targetPin, payload } = req.body || {};
    const store = readJsonStore();
    const storedPin =
      store.pinCode && store.pinCode !== '123456' ? store.pinCode : '133702';
    const activePin =
      typeof targetPin === 'string' && /^\d{6}$/.test(targetPin) && targetPin !== '123456'
        ? targetPin
        : storedPin;

    // If a PIN was explicitly provided, validate it
    if (pin !== undefined && (typeof pin !== 'string' || !/^\d{6}$/.test(pin) || pin !== activePin)) {
      res.status(401).json({
        ok: false,
        error: 'Invalid 6-digit approval PIN.',
      });
      return;
    }

    const nowFormatted = new Date().toLocaleTimeString('en-US', {
      timeZone: 'Asia/Manila',
      hour: '2-digit',
      minute: '2-digit',
    });

    const incomingSavedMs = Number(
      (payload as { savedAtMs?: number } | null)?.savedAtMs || 0
    );
    const existingSavedMs = Number(
      (store.payload as { savedAtMs?: number } | null)?.savedAtMs || 0
    );
    const shouldKeepExistingPayload =
      !payload || (incomingSavedMs === 0 && existingSavedMs > 0);

    const updatedStore: PersistedJsonStore = {
      pinCode: activePin,
      lastSyncedAt: nowFormatted,
      pinApproved: true,
      payload: shouldKeepExistingPayload ? store.payload : payload,
    };
    writeJsonStore(updatedStore);

    res.json({
      ok: true,
      file: 'astra_records.json',
      lastSyncedAt: nowFormatted,
      pinApproved: true,
    });
  });

  // Live Multi-Source Site Weather Proxy (Open-Meteo + MET Norway + wttr.in station obs)
  app.get('/api/weather/live', async (req, res) => {
    const latNum = Number(req.query.lat);
    const lonNum = Number(req.query.lon);
    const latitude = Number.isFinite(latNum) ? Math.max(-90, Math.min(90, latNum)) : 10.3186;
    const longitude = Number.isFinite(lonNum) ? Math.max(-180, Math.min(180, lonNum)) : 123.9022;
    const locationName =
      typeof req.query.name === 'string' && req.query.name.trim()
        ? req.query.name.trim()
        : 'Cebu City (Vertex Central Site)';
    const locationId =
      typeof req.query.locationId === 'string' && req.query.locationId.trim()
        ? req.query.locationId.trim()
        : `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const force = req.query.force === '1' || req.query.force === 'true';

    const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const cached = serverWeatherCache.get(cacheKey);
    if (!force && cached && cached.expiresAt > Date.now()) {
      res.json({
        ok: true,
        cached: true,
        reading: {
          ...cached.reading,
          locationId,
          locationName,
        },
      });
      return;
    }

    const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      latitude
    )}&longitude=${encodeURIComponent(
      longitude
    )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,cloud_cover,weather_code,wind_speed_10m,wind_gusts_10m,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Asia%2FManila`;
    const metNoUrl = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${latitude.toFixed(
      4
    )}&lon=${longitude.toFixed(4)}`;
    const wttrUrl = `https://wttr.in/${latitude.toFixed(4)},${longitude.toFixed(
      4
    )}?format=j1`;

    const [omRes, metRes, wttrRes] = await Promise.allSettled([
      fetchJsonWithTimeout(omUrl, {}, 5500),
      fetchJsonWithTimeout(
        metNoUrl,
        { 'User-Agent': 'ASTRA-Safety-DMR/1.0' },
        5500
      ),
      fetchJsonWithTimeout(wttrUrl, {}, 5500),
    ]);

    const samples: WeatherProviderSample[] = [];

    if (omRes.status === 'fulfilled' && omRes.value?.current) {
      const c = omRes.value.current;
      const d = omRes.value.daily;
      const precipTotal =
        Number(c.precipitation ?? 0) ||
        Number(c.rain ?? 0) + Number(c.showers ?? 0);
      samples.push({
        provider: 'Open-Meteo',
        temperatureC: Number(c.temperature_2m),
        feelsLikeC: Number(c.apparent_temperature),
        humidityPercent: Number(c.relative_humidity_2m),
        windSpeedKmh: Number(c.wind_speed_10m),
        windGustsKmh:
          c.wind_gusts_10m !== undefined ? Number(c.wind_gusts_10m) : undefined,
        cloudCoverPercent:
          c.cloud_cover !== undefined ? Number(c.cloud_cover) : undefined,
        precipitationMm: precipTotal,
        rainChancePercent: Array.isArray(d?.precipitation_probability_max)
          ? Number(d.precipitation_probability_max[0])
          : undefined,
        tempHighC: Array.isArray(d?.temperature_2m_max)
          ? Number(d.temperature_2m_max[0])
          : undefined,
        tempLowC: Array.isArray(d?.temperature_2m_min)
          ? Number(d.temperature_2m_min[0])
          : undefined,
        wmoCode: Number(c.weather_code ?? 1),
        isDay: c.is_day === 1,
      });
    }

    if (
      metRes.status === 'fulfilled' &&
      Array.isArray(metRes.value?.properties?.timeseries) &&
      metRes.value.properties.timeseries.length > 0
    ) {
      const entry = metRes.value.properties.timeseries[0];
      const details = entry?.data?.instant?.details;
      const next1h = entry?.data?.next_1_hours;
      if (details) {
        const windMs = Number(details.wind_speed);
        const precip1h = Number(next1h?.details?.precipitation_amount ?? 0);
        samples.push({
          provider: 'MET Norway',
          temperatureC: Number(details.air_temperature),
          humidityPercent: Number(details.relative_humidity),
          windSpeedKmh: Number.isFinite(windMs) ? windMs * 3.6 : undefined,
          cloudCoverPercent:
            details.cloud_area_fraction !== undefined
              ? Number(details.cloud_area_fraction)
              : undefined,
          precipitationMm: Number.isFinite(precip1h) ? precip1h : undefined,
          wmoCode: mapMetNoSymbolToWmoCode(next1h?.summary?.symbol_code),
        });
      }
    }

    if (
      wttrRes.status === 'fulfilled' &&
      Array.isArray(wttrRes.value?.current_condition) &&
      wttrRes.value.current_condition.length > 0
    ) {
      const cc = wttrRes.value.current_condition[0];
      const area = wttrRes.value.nearest_area?.[0];
      const stationName = area?.areaName?.[0]?.value;
      const regionName = area?.region?.[0]?.value;
      const stationLabel =
        stationName && regionName && stationName !== regionName
          ? `${stationName}, ${regionName}`
          : stationName || regionName;

      const stationSample: WeatherProviderSample = {
        provider: 'Station Obs',
        temperatureC: Number(cc.temp_C),
        feelsLikeC: Number(cc.FeelsLikeC),
        humidityPercent: Number(cc.humidity),
        windSpeedKmh: Number(cc.windspeedKmph),
        cloudCoverPercent: Number(cc.cloudcover),
        precipitationMm: Number(cc.precipMM ?? 0),
        wmoCode: mapWttrCodeToWmoCode(cc.weatherCode),
        stationLabel,
      };
      stationSampleCache.set(cacheKey, {
        expiresAt: Date.now() + STATION_FALLBACK_TTL_MS,
        sample: stationSample,
      });
      samples.push(stationSample);
    } else {
      const cachedStation = stationSampleCache.get(cacheKey);
      if (cachedStation && cachedStation.expiresAt > Date.now()) {
        samples.push(cachedStation.sample);
      }
    }

    if (samples.length === 0) {
      res.status(503).json({
        ok: false,
        error: 'All live weather providers temporarily unreachable.',
      });
      return;
    }

    const reading = fuseWeatherProviderReadings(samples, {
      id: locationId,
      name: locationName,
      latitude,
      longitude,
    });

    serverWeatherCache.set(cacheKey, {
      expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
      reading,
    });

    res.json({
      ok: true,
      cached: false,
      reading,
    });
  });

  // Bind port 3000 immediately so dev server readiness probes succeed right away
  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`ASTRA Safety & DOLE JSON Server running on http://localhost:${PORT}`);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server: httpServer,
        },
        watch: null,
      },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return httpServer;
}

startServer();


