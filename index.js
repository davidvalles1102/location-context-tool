import { resolveLocation } from "./src/locationResolver.js";
import { fetchWeatherData } from "./src/weatherService.js";
import { mapWeatherCode } from "./src/weatherMapper.js";
import { calcOutdoorScore } from "./src/outdoorScore.js";

function buildAgentContext({ location, weather, condition, airQuality, outdoor_score }) {
  const tempLabel =
    weather.temperature_c < 0  ? "freezing" :
    weather.temperature_c < 10 ? "cold" :
    weather.temperature_c < 18 ? "cool" :
    weather.temperature_c < 26 ? "comfortable" :
    weather.temperature_c < 33 ? "warm" : "hot";

  const scoreLabel =
    outdoor_score >= 8 ? "excellent" :
    outdoor_score >= 6 ? "good" :
    outdoor_score >= 4 ? "fair" :
    outdoor_score >= 2 ? "poor" : "unsafe";

  const alerts = [];
  if (weather.windspeed_kmh > 50) alerts.push("Strong winds advisory");
  if (airQuality.aqi_us > 100)    alerts.push(`Air quality is ${airQuality.level} — limit outdoor exposure`);
  if (weather.temperature_c > 38) alerts.push("Extreme heat — stay hydrated");
  if (weather.temperature_c < 0)  alerts.push("Below freezing — risk of ice");
  if (["Stormy", "Freezing Rain"].includes(condition)) alerts.push("Hazardous weather — avoid going outside");

  const summary =
    `You are in ${location.city}, ${location.state} (${location.country}). ` +
    `Current temperature is ${weather.temperature_c}°C (${tempLabel}) with ${condition.toLowerCase()} skies ` +
    `and wind at ${weather.windspeed_kmh} km/h. ` +
    `Air quality is ${airQuality.level} (AQI ${airQuality.aqi_us}). ` +
    `Outdoor conditions score: ${outdoor_score}/10 — ${scoreLabel}.`;

  return {
    summary,
    recommendation:
      outdoor_score >= 7 ? "Great time to go outside." :
      outdoor_score >= 5 ? "Outdoor activity is possible; dress appropriately." :
      outdoor_score >= 3 ? "Consider limiting outdoor time." :
                           "Stay indoors if possible.",
    alerts,
  };
}

export async function getLocationContext(zip) {
  const location = await resolveLocation(zip ?? null);

  if (location.error) {
    return {
      error: true,
      message: location.message,
      details: location.details ?? null,
    };
  }

  let weatherData;
  try {
    weatherData = await fetchWeatherData(location.lat, location.lon);
  } catch (err) {
    return {
      error: true,
      message: "Weather data unavailable",
      details: { weather_error: err.message },
      location: {
        city: location.city,
        state: location.state,
        country: location.country,
        lat: location.lat,
        lon: location.lon,
      },
    };
  }

  const { weather, airQuality } = weatherData;
  const { condition, severity } = mapWeatherCode(weather.weathercode);

  const outdoor_score = calcOutdoorScore({
    temperature_c:     weather.temperature_c,
    windspeed_kmh:     weather.windspeed_kmh,
    conditionSeverity: severity,
    aqi:               airQuality.aqi_us,
  });

  const agent_context = buildAgentContext({
    location,
    weather,
    condition,
    airQuality,
    outdoor_score,
  });

  return {
    input: {
      zip:    zip ?? "auto-detected",
      source: location.source,
    },
    location: {
      city:    location.city,
      state:   location.state,
      country: location.country,
      lat:     location.lat,
      lon:     location.lon,
    },
    weather: {
      temperature_c: weather.temperature_c,
      windspeed_kmh: weather.windspeed_kmh,
      condition,
    },
    air_quality: {
      aqi_us:             airQuality.aqi_us,
      level:              airQuality.level,
      dominant_pollutant: airQuality.dominant_pollutant,
    },
    outdoor_score,
    agent_context,
  };
}

// CLI entry point
const isCLI = process.argv[1]?.endsWith("index.js") &&
              !process.argv.includes("--server");

if (isCLI) {
  const zip = process.argv[2] ?? null;

  if (!zip) {
    console.warn("[info] No ZIP provided — auto-detecting location by IP.");
  }

  getLocationContext(zip)
    .then((result) => console.log(JSON.stringify(result, null, 2)))
    .catch((err)   => {
      console.error(JSON.stringify({ error: true, message: err.message }, null, 2));
      process.exit(1);
    });
}
