const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

const AQI_LEVELS = [
  { max: 50,  level: "Good" },
  { max: 100, level: "Moderate" },
  { max: 150, level: "Unhealthy for Sensitive Groups" },
  { max: 200, level: "Unhealthy" },
  { max: 300, level: "Very Unhealthy" },
  { max: Infinity, level: "Hazardous" },
];

// Thresholds used to find which pollutant contributes most to poor air quality
const POLLUTANT_THRESHOLDS = {
  pm2_5:             12.0,
  pm10:              54.0,
  nitrogen_dioxide:  53.0,
  ozone:             54.0,
  carbon_monoxide:   4400.0,
};

function getAqiLevel(aqi) {
  return AQI_LEVELS.find((b) => aqi <= b.max)?.level ?? "Hazardous";
}

function getDominantPollutant(current) {
  let dominant = null;
  let highestRatio = -1;

  for (const [pollutant, threshold] of Object.entries(POLLUTANT_THRESHOLDS)) {
    const value = current[pollutant];
    if (value == null) continue;
    const ratio = value / threshold;
    if (ratio > highestRatio) {
      highestRatio = ratio;
      dominant = pollutant;
    }
  }

  return dominant;
}

async function fetchWeather(lat, lon) {
  const url = `${WEATHER_URL}?latitude=${lat}&longitude=${lon}&current_weather=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API failed (status ${res.status})`);
  const data = await res.json();
  const cw = data.current_weather;
  return {
    temperature_c: cw.temperature,
    windspeed_kmh: cw.windspeed,
    weathercode:   cw.weathercode,
  };
}

async function fetchAirQuality(lat, lon) {
  const params = "us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide";
  const url = `${AIR_QUALITY_URL}?latitude=${lat}&longitude=${lon}&current=${params}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Air Quality API failed (status ${res.status})`);
  const data = await res.json();
  const current = data.current;
  const aqi = current.us_aqi;
  return {
    aqi_us:             aqi,
    level:              getAqiLevel(aqi),
    dominant_pollutant: getDominantPollutant(current),
  };
}

export async function fetchWeatherData(lat, lon) {
  const [weather, airQuality] = await Promise.all([
    fetchWeather(lat, lon),
    fetchAirQuality(lat, lon),
  ]);

  return { weather, airQuality };
}
