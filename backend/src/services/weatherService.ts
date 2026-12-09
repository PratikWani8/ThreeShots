export interface WeatherForecastResult {
  available: boolean;
  provider: string;
  retrievedAt: string;
  locationResolved?: string;
  eventDate: string;
  summary?: string;
  temperatureMaxC?: number;
  temperatureMinC?: number;
  precipitationProbability?: number;
  precipitationMm?: number;
  windSpeedMaxKmh?: number;
  weatherCode?: number;
  risks: string[];
  recommendations: string[];
  unavailableReason?: string;
}

function interpretWeatherCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code <= 48) return 'Fog or low visibility';
  if (code <= 67) return 'Rain / Drizzle';
  if (code <= 77) return 'Snowfall';
  if (code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

export async function getWeatherForecast(
  location: string,
  eventDateIso: string
): Promise<WeatherForecastResult> {
  const retrievedAt = new Date().toISOString();
  const dateOnly = eventDateIso.split('T')[0];

  try {
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!geoRes.ok) {
      return {
        available: false,
        provider: 'Open-Meteo',
        retrievedAt,
        eventDate: dateOnly,
        risks: [],
        recommendations: [],
        unavailableReason: `Geocoding provider returned HTTP ${geoRes.status}.`,
      };
    }

    const geoData = (await geoRes.json()) as {
      results?: Array<{ latitude: number; longitude: number; name: string; country?: string }>;
    };

    const place = geoData.results?.[0];
    if (!place) {
      return {
        available: false,
        provider: 'Open-Meteo',
        retrievedAt,
        eventDate: dateOnly,
        risks: [],
        recommendations: [],
        unavailableReason: `Could not geocode location "${location}". Try specifying a city name.`,
      };
    }

    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,windspeed_10m_max` +
      `&timezone=auto&start_date=${dateOnly}&end_date=${dateOnly}`;

    const wxRes = await fetch(forecastUrl, { signal: AbortSignal.timeout(8000) });
    if (!wxRes.ok) {
      return {
        available: false,
        provider: 'Open-Meteo',
        retrievedAt,
        locationResolved: `${place.name}${place.country ? `, ${place.country}` : ''}`,
        eventDate: dateOnly,
        risks: [],
        recommendations: [],
        unavailableReason:
          wxRes.status === 400
            ? `Forecast horizon unavailable for ${dateOnly} (Open-Meteo supports up to 16 days ahead).`
            : `Weather forecast API returned HTTP ${wxRes.status}.`,
      };
    }

    const wx = (await wxRes.json()) as {
      daily?: {
        weathercode?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        precipitation_sum?: number[];
        precipitation_probability_max?: number[];
        windspeed_10m_max?: number[];
      };
    };

    const code = wx.daily?.weathercode?.[0];
    if (code === undefined) {
      return {
        available: false,
        provider: 'Open-Meteo',
        retrievedAt,
        locationResolved: `${place.name}${place.country ? `, ${place.country}` : ''}`,
        eventDate: dateOnly,
        risks: [],
        recommendations: [],
        unavailableReason: 'No forecast data returned for the selected event date.',
      };
    }

    const tMax = wx.daily?.temperature_2m_max?.[0] ?? 0;
    const tMin = wx.daily?.temperature_2m_min?.[0] ?? 0;
    const rainProb = wx.daily?.precipitation_probability_max?.[0] ?? 0;
    const rainMm = wx.daily?.precipitation_sum?.[0] ?? 0;
    const wind = wx.daily?.windspeed_10m_max?.[0] ?? 0;

    const risks: string[] = [];
    const recommendations: string[] = [];

    if (rainProb >= 40 || rainMm >= 2) {
      risks.push(`Elevated precipitation risk (${rainProb}% chance, ${rainMm}mm expected).`);
      recommendations.push(
        'Reserve waterproof canopies/tents or confirm an indoor backup hall 48 hours prior.'
      );
      recommendations.push(
        'Protect outdoor audio, lighting, and electrical distribution with IP-rated covers.'
      );
    }
    if (wind >= 30) {
      risks.push(`High wind gusts forecasted up to ${wind} km/h.`);
      recommendations.push(
        'Use weighted ballasts on temporary trusses, banners, and stage backdrops.'
      );
    }
    if (tMax >= 35) {
      risks.push(`High ambient temperature (${tMax}°C max).`);
      recommendations.push('Add shaded hydration stations and misting fans for guests and crew.');
    }
    if (risks.length === 0) {
      recommendations.push(
        'Weather conditions appear favorable; maintain standard contingency canopy standby.'
      );
    }

    return {
      available: true,
      provider: 'Open-Meteo',
      retrievedAt,
      locationResolved: `${place.name}${place.country ? `, ${place.country}` : ''}`,
      eventDate: dateOnly,
      summary: interpretWeatherCode(code),
      temperatureMaxC: tMax,
      temperatureMinC: tMin,
      precipitationProbability: rainProb,
      precipitationMm: rainMm,
      windSpeedMaxKmh: wind,
      weatherCode: code,
      risks,
      recommendations,
    };
  } catch (err) {
    return {
      available: false,
      provider: 'Open-Meteo',
      retrievedAt,
      eventDate: dateOnly,
      risks: [],
      recommendations: [],
      unavailableReason: err instanceof Error ? err.message : 'Weather provider unreachable.',
    };
  }
}
