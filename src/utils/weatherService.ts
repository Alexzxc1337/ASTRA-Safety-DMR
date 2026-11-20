import { formatManilaTime } from './dmrLogic';

export interface SiteLocationPreset {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

export const SITE_WEATHER_LOCATIONS: SiteLocationPreset[] = [
  {
    id: 'cebu-vertex',
    name: 'Cebu City (Vertex Central Site)',
    latitude: 10.3186,
    longitude: 123.9022,
  },
  {
    id: 'cebu-mandaue',
    name: 'Mandaue City (Metro Cebu)',
    latitude: 10.3236,
    longitude: 123.9223,
  },
  {
    id: 'manila-ncr',
    name: 'Metro Manila (NCR)',
    latitude: 14.5995,
    longitude: 120.9842,
  },
  {
    id: 'davao-site',
    name: 'Davao City',
    latitude: 7.1907,
    longitude: 125.4553,
  },
];

export type WeatherConditionShort =
  | 'Sunny'
  | 'Clear'
  | 'Partly Cloudy'
  | 'Cloudy'
  | 'Light Rain'
  | 'Heavy Rain';

export interface SiteWeatherReading {
  conditionCode: number;
  conditionLabel: string;
  conditionShort: WeatherConditionShort;
  description: string;
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  windSpeedKmh: number;
  windGustsKmh?: number;
  rainChancePercent?: number;
  precipitationMm?: number;
  cloudCoverPercent?: number;
  tempHighC?: number;
  tempLowC?: number;
  isDay?: boolean;
  formattedWithTemp: string;
  locationId?: string;
  locationName: string;
  stationLabel?: string;
  latitude: number;
  longitude: number;
  fetchedAt: string;
  fetchedAtMs?: number;
  providers?: string[];
  providerSummary?: string;
  source: 'live_api' | 'cached_offline';
}

export interface WeatherProviderSample {
  provider: string;
  temperatureC?: number;
  feelsLikeC?: number;
  humidityPercent?: number;
  windSpeedKmh?: number;
  windGustsKmh?: number;
  cloudCoverPercent?: number;
  precipitationMm?: number;
  rainChancePercent?: number;
  tempHighC?: number;
  tempLowC?: number;
  wmoCode?: number;
  isDay?: boolean;
  stationLabel?: string;
}

export const WEATHER_CACHE_STORAGE_KEY = 'acdc_dmr_live_weather_v2';
export const LEGACY_WEATHER_CACHE_KEY = 'acdc_dmr_live_weather_v1';

export interface MapWeatherOptions {
  isDay?: boolean;
  cloudCoverPercent?: number;
  precipitationMm?: number;
  windSpeedKmh?: number;
}

/**
 * Maps WMO Weather interpretation codes (WW) plus live cloud/precipitation signals
 * to ACDC DMR site weather classifications.
 */
export function mapWmoCodeToSiteWeather(
  weatherCode: number,
  temperatureC: number,
  options?: MapWeatherOptions
): {
  conditionLabel: string;
  conditionShort: WeatherConditionShort;
  description: string;
  formattedWithTemp: string;
} {
  const roundedTemp = Math.round(
    Number.isFinite(temperatureC) ? temperatureC : 31
  );
  const isDay = options?.isDay ?? true;
  const precip = options?.precipitationMm ?? 0;
  const cloud = options?.cloudCoverPercent;

  // Thunderstorms / Severe Heavy Rain (WMO 65, 67, 82, 95-99, or heavy precip >= 4mm/h)
  if (
    weatherCode === 65 ||
    weatherCode === 67 ||
    weatherCode === 82 ||
    weatherCode >= 95 ||
    precip >= 4
  ) {
    const conditionLabel = 'HEAVY RAIN';
    return {
      conditionLabel,
      conditionShort: 'Heavy Rain',
      description:
        weatherCode >= 95 ? 'Thunderstorm & Heavy Rain' : 'Heavy Rain Showers',
      formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
    };
  }

  // Light to moderate rain / drizzle (WMO 51-63, 80-81, or measurable rain >= 0.2mm)
  if (
    (weatherCode >= 51 && weatherCode <= 64) ||
    weatherCode === 80 ||
    weatherCode === 81 ||
    precip >= 0.2
  ) {
    const conditionLabel = 'LIGHT RAIN';
    return {
      conditionLabel,
      conditionShort: 'Light Rain',
      description: weatherCode <= 55 && precip < 0.5 ? 'Light Drizzle' : 'Light Rain Showers',
      formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
    };
  }

  // Overcast / Fog / High Cloud Cover (>= 75%)
  if (
    weatherCode === 3 ||
    weatherCode === 45 ||
    weatherCode === 48 ||
    (cloud !== undefined && cloud >= 75)
  ) {
    const conditionLabel = 'CLOUDY / OVERCAST';
    return {
      conditionLabel,
      conditionShort: 'Cloudy',
      description:
        weatherCode === 45 || weatherCode === 48
          ? 'Hazy / Overcast'
          : cloud !== undefined
          ? `Overcast (${Math.round(cloud)}% cloud)`
          : 'Mostly Cloudy / Overcast',
      formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
    };
  }

  // Partly Cloudy (WMO 2 or moderate cloud cover 30-74%)
  if (weatherCode === 2 || (cloud !== undefined && cloud >= 30)) {
    const conditionLabel = 'PARTLY CLOUDY';
    return {
      conditionLabel,
      conditionShort: 'Partly Cloudy',
      description:
        cloud !== undefined && cloud > 0
          ? `${Math.round(cloud)}% cloud cover`
          : isDay
          ? 'Scattered Clouds'
          : 'Partly Cloudy Night',
      formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
    };
  }

  // Clear sky / Mainly clear (0 or 1)
  if (weatherCode === 0 || weatherCode === 1) {
    if (!isDay) {
      const conditionLabel = 'CLEAR SKY';
      return {
        conditionLabel,
        conditionShort: 'Clear',
        description: weatherCode === 0 ? 'Clear Night Sky' : 'Mainly Clear Night',
        formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
      };
    }
    const conditionLabel = 'SUNNY DAY';
    return {
      conditionLabel,
      conditionShort: 'Sunny',
      description: weatherCode === 0 ? 'Clear & Sunny Sky' : 'Mainly Clear & Sunny',
      formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
    };
  }

  const conditionLabel = 'PARTLY CLOUDY';
  return {
    conditionLabel,
    conditionShort: 'Partly Cloudy',
    description: isDay ? 'Scattered Clouds' : 'Partly Cloudy Night',
    formattedWithTemp: `${conditionLabel} (${roundedTemp}°C)`,
  };
}

/**
 * Formats a SiteWeatherReading into the DMR weather string, optionally appending temperature in °C.
 */
export function formatLiveWeatherDmrString(
  reading: Pick<SiteWeatherReading, 'conditionLabel' | 'temperatureC'>,
  includeTemperature: boolean = true
): string {
  const base = (reading.conditionLabel || 'SUNNY DAY').trim();
  const temp = Math.round(
    Number.isFinite(reading.temperatureC) ? reading.temperatureC : 31
  );
  if (!includeTemperature) {
    return base;
  }
  if (/\(-?\d+°C\)/i.test(base)) {
    return base;
  }
  return `${base} (${temp}°C)`;
}

/**
 * Computes numeric median from finite values for outlier-resistant multi-API consensus.
 */
function medianOf(values: Array<number | undefined>): number | undefined {
  const valid = values
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
    .sort((a, b) => a - b);
  if (valid.length === 0) return undefined;
  const mid = Math.floor(valid.length / 2);
  if (valid.length % 2 === 1) return valid[mid];
  return (valid[mid - 1] + valid[mid]) / 2;
}

/**
 * Computes heat index / apparent temperature (°C) if a provider lacks feelsLike.
 */
export function computeHeatIndexC(tempC: number, humidityPct: number): number {
  if (!Number.isFinite(tempC) || !Number.isFinite(humidityPct)) return tempC;
  if (tempC < 26) return tempC;
  // Simplified Steadman/NOAA adjustment for warm tropical climates
  const adjustment = Math.max(0, (humidityPct - 55) * 0.14);
  return Math.round(tempC + adjustment);
}

/**
 * Maps MET Norway symbol_code string (e.g. "rain", "partlycloudy_day", "clearsky_night")
 * into an equivalent WMO code.
 */
export function mapMetNoSymbolToWmoCode(symbolCode?: string): number {
  const s = String(symbolCode || '').toLowerCase();
  if (!s) return 1;
  if (s.includes('thunder')) return 95;
  if (s.includes('heavyrain')) return 65;
  if (s.includes('rain')) return 61;
  if (s.includes('drizzle') || s.includes('sleet')) return 53;
  if (s.includes('cloudy') && !s.includes('partly')) return 3;
  if (s.includes('partlycloudy')) return 2;
  if (s.includes('fog')) return 45;
  if (s.includes('fair')) return 1;
  if (s.includes('clearsky')) return 0;
  return 1;
}

/**
 * Maps WorldWeatherOnline / wttr.in numeric weatherCode to WMO code.
 */
export function mapWttrCodeToWmoCode(wttrCode?: number | string): number {
  const code = Number(wttrCode);
  if (!Number.isFinite(code)) return 1;
  if (code === 113) return 0; // Sunny / Clear
  if (code === 116) return 2; // Partly Cloudy
  if (code === 119 || code === 122) return 3; // Cloudy / Overcast
  if (code === 143 || code === 248 || code === 260) return 45; // Mist / Fog
  if ([176, 263, 266, 293, 296, 353].includes(code)) return 61; // Patchy / Light rain
  if ([299, 302, 305, 308, 356, 359].includes(code)) return 65; // Moderate/Heavy rain
  if (code >= 386) return 95; // Thunder
  return 2;
}

/**
 * Combines live weather samples from multiple free meteorological APIs
 * (Open-Meteo, MET Norway, wttr.in Ground Station) into a single high-accuracy reading.
 */
export function fuseWeatherProviderReadings(
  samples: WeatherProviderSample[],
  location: SiteLocationPreset,
  now: Date = new Date()
): SiteWeatherReading {
  if (!samples || samples.length === 0) {
    return createFallbackWeatherReading(location, now);
  }

  const providers = Array.from(
    new Set(samples.map((s) => s.provider).filter(Boolean))
  );

  const medTemp = medianOf(samples.map((s) => s.temperatureC)) ?? 30;
  const roundedTemp = Math.round(medTemp);

  const medHumidity = Math.round(
    Math.min(100, Math.max(10, medianOf(samples.map((s) => s.humidityPercent)) ?? 70))
  );

  const rawFeels = medianOf(samples.map((s) => s.feelsLikeC));
  const feelsLikeC = Math.round(
    rawFeels !== undefined ? rawFeels : computeHeatIndexC(medTemp, medHumidity)
  );

  const medWind = Math.round(
    Math.max(0, medianOf(samples.map((s) => s.windSpeedKmh)) ?? 10)
  );

  const maxGusts = samples
    .map((s) => s.windGustsKmh)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const windGustsKmh =
    maxGusts.length > 0 ? Math.round(Math.max(...maxGusts)) : undefined;

  const precipVals = samples
    .map((s) => s.precipitationMm)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const maxPrecip =
    precipVals.length > 0
      ? Math.round(Math.max(...precipVals) * 10) / 10
      : 0;

  // Prefer station/blended cloud cover when ground observation differs from NWP clear sky
  const cloudVals = samples
    .map((s) => s.cloudCoverPercent)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const blendedCloud =
    cloudVals.length > 0
      ? Math.round(
          cloudVals.length === 1
            ? cloudVals[0]
            : Math.min(100, cloudVals.reduce((a, b) => a + b, 0) / cloudVals.length)
        )
      : undefined;

  // Pick the most severe/protective WMO condition code reported (rain takes precedence for safety)
  const wmoCandidates = samples
    .map((s) => s.wmoCode)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const bestWmo =
    wmoCandidates.length > 0 ? Math.max(...wmoCandidates) : 1;

  // Determine day/night from Open-Meteo or Manila local clock (6 AM – 6 PM)
  const explicitIsDay = samples.find((s) => typeof s.isDay === 'boolean')?.isDay;
  let isDay = explicitIsDay;
  if (isDay === undefined) {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        hour: 'numeric',
        hour12: false,
      }).format(now);
      const hr = Number(hourStr);
      isDay = Number.isFinite(hr) ? hr >= 6 && hr < 18 : true;
    } catch {
      isDay = true;
    }
  }

  const rainChance = samples.find(
    (s) => typeof s.rainChancePercent === 'number' && Number.isFinite(s.rainChancePercent)
  )?.rainChancePercent;
  const tempHigh = samples.find(
    (s) => typeof s.tempHighC === 'number' && Number.isFinite(s.tempHighC)
  )?.tempHighC;
  const tempLow = samples.find(
    (s) => typeof s.tempLowC === 'number' && Number.isFinite(s.tempLowC)
  )?.tempLowC;
  const stationLabel = samples.find((s) => s.stationLabel)?.stationLabel;

  const mapped = mapWmoCodeToSiteWeather(bestWmo, roundedTemp, {
    isDay,
    cloudCoverPercent: blendedCloud,
    precipitationMm: maxPrecip,
    windSpeedKmh: medWind,
  });

  return {
    conditionCode: bestWmo,
    conditionLabel: mapped.conditionLabel,
    conditionShort: mapped.conditionShort,
    description: mapped.description,
    temperatureC: roundedTemp,
    feelsLikeC,
    humidityPercent: medHumidity,
    windSpeedKmh: medWind,
    windGustsKmh,
    rainChancePercent:
      rainChance !== undefined ? Math.round(rainChance) : undefined,
    precipitationMm: maxPrecip,
    cloudCoverPercent: blendedCloud,
    tempHighC: tempHigh !== undefined ? Math.round(tempHigh) : undefined,
    tempLowC: tempLow !== undefined ? Math.round(tempLow) : undefined,
    isDay,
    formattedWithTemp: mapped.formattedWithTemp,
    locationId: location.id,
    locationName: location.name,
    stationLabel,
    latitude: location.latitude,
    longitude: location.longitude,
    fetchedAt: `${formatManilaTime(now)} PHT`,
    fetchedAtMs: now.getTime(),
    providers,
    providerSummary:
      providers.length > 1
        ? `${providers.join(' + ')}`
        : providers[0] || 'Open-Meteo',
    source: 'live_api',
  };
}

/**
 * Builds a deterministic fallback weather reading when offline or before network settles.
 */
export function createFallbackWeatherReading(
  location: SiteLocationPreset = SITE_WEATHER_LOCATIONS[0],
  now: Date = new Date()
): SiteWeatherReading {
  const mapped = mapWmoCodeToSiteWeather(1, 31);
  return {
    conditionCode: 1,
    conditionLabel: mapped.conditionLabel,
    conditionShort: mapped.conditionShort,
    description: mapped.description,
    temperatureC: 31,
    feelsLikeC: 34,
    humidityPercent: 68,
    windSpeedKmh: 11,
    formattedWithTemp: mapped.formattedWithTemp,
    locationId: location.id,
    locationName: location.name,
    latitude: location.latitude,
    longitude: location.longitude,
    fetchedAt: `${formatManilaTime(now)} PHT`,
    fetchedAtMs: now.getTime(),
    providerSummary: 'Offline Fallback',
    source: 'cached_offline',
  };
}

/**
 * Stores and retrieves location-scoped cached weather readings so switching cities
 * never shows another site's stale forecast.
 */
export function getCachedSiteWeather(
  locationIdOrCoords?: string | { latitude: number; longitude: number }
): SiteWeatherReading | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    if (raw) {
      const cacheMap = JSON.parse(raw) as Record<string, SiteWeatherReading>;
      if (typeof locationIdOrCoords === 'string') {
        const hit = cacheMap[locationIdOrCoords];
        if (hit && typeof hit.temperatureC === 'number') return hit;
      } else if (locationIdOrCoords) {
        const match = Object.values(cacheMap).find(
          (item) =>
            Math.abs(item.latitude - locationIdOrCoords.latitude) < 0.05 &&
            Math.abs(item.longitude - locationIdOrCoords.longitude) < 0.05
        );
        if (match) return match;
      } else {
        const first = Object.values(cacheMap)[0];
        if (first && typeof first.temperatureC === 'number') return first;
      }
    }

    // Legacy single-entry cache migration fallback
    const legacyRaw = localStorage.getItem(LEGACY_WEATHER_CACHE_KEY);
    if (!legacyRaw) return null;
    const parsed = JSON.parse(legacyRaw) as SiteWeatherReading;
    if (
      parsed &&
      typeof parsed.conditionLabel === 'string' &&
      typeof parsed.temperatureC === 'number'
    ) {
      if (
        typeof locationIdOrCoords === 'string' &&
        parsed.locationId &&
        parsed.locationId !== locationIdOrCoords
      ) {
        return null;
      }
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedSiteWeather(
  reading: SiteWeatherReading,
  locationId: string = reading.locationId || 'default'
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(WEATHER_CACHE_STORAGE_KEY);
    const cacheMap: Record<string, SiteWeatherReading> = raw
      ? JSON.parse(raw)
      : {};
    cacheMap[locationId] = reading;
    localStorage.setItem(WEATHER_CACHE_STORAGE_KEY, JSON.stringify(cacheMap));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Fetches live weather directly from Open-Meteo (browser-compatible fallback when Node proxy is unavailable).
 */
export async function fetchOpenMeteoDirect(
  location: SiteLocationPreset,
  timeoutMs: number = 6000
): Promise<SiteWeatherReading> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    location.latitude
  )}&longitude=${encodeURIComponent(
    location.longitude
  )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,cloud_cover,weather_code,wind_speed_10m,wind_gusts_10m,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Asia%2FManila`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }
    const data = await response.json();
    const current = data?.current;
    if (!current) {
      throw new Error('Missing Open-Meteo current payload');
    }

    const precipTotal =
      Number(current.precipitation ?? 0) ||
      Number(current.rain ?? 0) + Number(current.showers ?? 0);

    const sample: WeatherProviderSample = {
      provider: 'Open-Meteo',
      temperatureC: Number(current.temperature_2m),
      feelsLikeC: Number(current.apparent_temperature),
      humidityPercent: Number(current.relative_humidity_2m),
      windSpeedKmh: Number(current.wind_speed_10m),
      windGustsKmh:
        current.wind_gusts_10m !== undefined
          ? Number(current.wind_gusts_10m)
          : undefined,
      cloudCoverPercent:
        current.cloud_cover !== undefined
          ? Number(current.cloud_cover)
          : undefined,
      precipitationMm: precipTotal,
      rainChancePercent: Array.isArray(data?.daily?.precipitation_probability_max)
        ? Number(data.daily.precipitation_probability_max[0])
        : undefined,
      tempHighC: Array.isArray(data?.daily?.temperature_2m_max)
        ? Number(data.daily.temperature_2m_max[0])
        : undefined,
      tempLowC: Array.isArray(data?.daily?.temperature_2m_min)
        ? Number(data.daily.temperature_2m_min[0])
        : undefined,
      wmoCode: Number(current.weather_code ?? 1),
      isDay: current.is_day === 1,
    };

    return fuseWeatherProviderReadings([sample], location);
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetches real-time multi-source weather conditions via `/api/weather/live`
 * (combining Open-Meteo + MET Norway + wttr.in ground stations),
 * falling back directly to Open-Meteo on static hosts, then location-scoped cache.
 */
export async function fetchLiveSiteWeather(options?: {
  locationId?: string;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  forceRefresh?: boolean;
}): Promise<SiteWeatherReading> {
  const defaultLoc = SITE_WEATHER_LOCATIONS[0];
  const locId = options?.locationId ?? defaultLoc.id;
  const lat = options?.latitude ?? defaultLoc.latitude;
  const lon = options?.longitude ?? defaultLoc.longitude;
  const locName = options?.locationName ?? defaultLoc.name;

  const location: SiteLocationPreset = {
    id: locId,
    name: locName,
    latitude: lat,
    longitude: lon,
  };

  // 1. Try multi-source server proxy (/api/weather/live)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6500);
    const proxyUrl = `/api/weather/live?lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lon)}&name=${encodeURIComponent(
      locName
    )}&locationId=${encodeURIComponent(locId)}${
      options?.forceRefresh ? '&force=1' : ''
    }`;
    const res = await fetch(proxyUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        reading?: SiteWeatherReading;
      };
      if (json?.ok && json.reading && typeof json.reading.temperatureC === 'number') {
        saveCachedSiteWeather(json.reading, locId);
        return json.reading;
      }
    }
  } catch {
    // Fall through to direct browser Open-Meteo request
  }

  // 2. Fallback to direct browser Open-Meteo forecast (for static hosting / offline dev server)
  try {
    const directReading = await fetchOpenMeteoDirect(location, 6000);
    saveCachedSiteWeather(directReading, locId);
    return directReading;
  } catch {
    // Fall through to location-scoped cache
  }

  // 3. Location-scoped offline cache or deterministic fallback
  const cached = getCachedSiteWeather(locId) ||
    getCachedSiteWeather({ latitude: lat, longitude: lon });
  if (cached) {
    return {
      ...cached,
      source: 'cached_offline',
    };
  }
  return createFallbackWeatherReading(location);
}
