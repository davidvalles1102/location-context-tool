/*
  Scoring model: penalty-based, starting from 10.
  Each factor deducts independently. Final score clamped to [1, 10].

  Temperature  → ideal 18-25°C; penalties grow toward extremes (cold hurts more than heat)
  Wind         → calm is neutral; strong wind degrades comfort and safety
  Condition    → uses the severity (0-9) already computed by weatherMapper
  AQI          → EPA breakpoints; air quality above "Moderate" has direct health impact
*/

function tempPenalty(temp) {
  if (temp < -10) return 4;
  if (temp <   0) return 3;
  if (temp <  10) return 2;
  if (temp <  18) return 1;
  if (temp <= 25) return 0;   // ideal band
  if (temp <= 32) return 1;
  if (temp <= 38) return 2;
  return 3;
}

function windPenalty(windspeed) {
  if (windspeed <= 15) return 0;
  if (windspeed <= 30) return 1;
  if (windspeed <= 50) return 2;
  if (windspeed <= 70) return 3;
  return 4;
}

function conditionPenalty(severity) {
  // severity 0-1 → no penalty; 2 → light; 8-9 → extreme
  const penalties = [0, 0, 1, 2, 3, 4, 5, 6, 8, 8];
  return penalties[severity] ?? 4;
}

function aqiPenalty(aqi) {
  if (aqi <=  50) return 0;
  if (aqi <= 100) return 1;
  if (aqi <= 150) return 2;
  if (aqi <= 200) return 3;
  if (aqi <= 300) return 4;
  return 5;
}

export function calcOutdoorScore({ temperature_c, windspeed_kmh, conditionSeverity, aqi }) {
  const penalty =
    tempPenalty(temperature_c) +
    windPenalty(windspeed_kmh) +
    conditionPenalty(conditionSeverity) +
    aqiPenalty(aqi);

  return Math.max(1, Math.min(10, 10 - penalty));
}
