export interface WeatherForecastResult {
  available: boolean;
  provider: string;
  retrievedAt: string;
  locationResolved?: string;
  eventDate: string;
  isHistoricalBaseline?: boolean;
  baselineDate?: string;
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

function getPreviousYearDate(dateOnly: string): string | null {
  const match = dateOnly.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]) - 1;
  const month = match[2];
  const day = month === '02' && match[3] === '29' ? '28' : match[3];
  return `${year}-${month}-${day}`;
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
      if (wxRes.status === 400) {
        const baselineDate = getPreviousYearDate(dateOnly);
        if (baselineDate) {
          const archiveUrl =
            `https://archive-api.open-meteo.com/v1/archive?latitude=${place.latitude}&longitude=${place.longitude}` +
            `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max` +
            `&timezone=auto&start_date=${baselineDate}&end_date=${baselineDate}`;
          const archRes = await fetch(archiveUrl, { signal: AbortSignal.timeout(8000) }).catch(
            () => null
          );
          if (archRes && archRes.ok) {
            const arch = (await archRes.json()) as {
              daily?: {
                weathercode?: number[];
                temperature_2m_max?: number[];
                temperature_2m_min?: number[];
                precipitation_sum?: number[];
                windspeed_10m_max?: number[];
              };
            };
            const archCode = arch.daily?.weathercode?.[0];
            if (archCode !== undefined) {
              const tMax = arch.daily?.temperature_2m_max?.[0] ?? 0;
              const tMin = arch.daily?.temperature_2m_min?.[0] ?? 0;
              const rainMm = arch.daily?.precipitation_sum?.[0] ?? 0;
              const wind = arch.daily?.windspeed_10m_max?.[0] ?? 0;
              const risks: string[] = [];
              const recommendations: string[] = [];
              if (rainMm >= 2) {
                risks.push(`Historical rainfall on ${baselineDate} (${rainMm}mm recorded).`);
                recommendations.push(
                  'Reserve waterproof canopies/tents or confirm an indoor backup hall 72 hours prior.'
                );
              }
              if (wind >= 30) {
                risks.push(`Historical wind gusts up to ${wind} km/h on ${baselineDate}.`);
                recommendations.push(
                  'Plan weighted ballasts for temporary trusses, banners, and stage backdrops.'
                );
              }
              if (tMax >= 35) {
                risks.push(`High historical temperature (${tMax}°C max on ${baselineDate}).`);
                recommendations.push('Plan shaded hydration stations for guests and crew.');
              }
              if (recommendations.length === 0) {
                recommendations.push(
                  'Historical conditions appear mild; re-check the live 16-day forecast 72 hours before the event.'
                );
              }
              return {
                available: true,
                provider: 'Open-Meteo Archive',
                retrievedAt,
                locationResolved: `${place.name}${place.country ? `, ${place.country}` : ''}`,
                eventDate: dateOnly,
                isHistoricalBaseline: true,
                baselineDate,
                summary: interpretWeatherCode(archCode),
                temperatureMaxC: tMax,
                temperatureMinC: tMin,
                precipitationMm: rainMm,
                windSpeedMaxKmh: wind,
                weatherCode: archCode,
                risks,
                recommendations,
              };
            }
          }
        }
      }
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
