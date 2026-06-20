/*
  WMO Weather Code grouping rationale:
  - Clear / Partly Cloudy: sky-based, no precipitation risk
  - Overcast: clouds only, no immediate hazard
  - Foggy: visibility risk (codes 45, 48 include rime frost)
  - Drizzle: light moisture, tolerable outdoors
  - Freezing Drizzle: ice-on-surface risk, grouped separately from regular drizzle
  - Rainy: steady rain + showers (61-65, 80-82) unified by "wet" impact
  - Freezing Rain: freezing contact, more hazardous than regular rain
  - Snowy: all snow forms (fall + showers + grains) unified by "snow on ground" impact
  - Stormy: thunderstorm family — highest outdoor danger regardless of hail size
*/

const WMO_MAP = {
  0:  { condition: "Clear",           severity: 0 },
  1:  { condition: "Clear",           severity: 0 },
  2:  { condition: "Partly Cloudy",   severity: 1 },
  3:  { condition: "Overcast",        severity: 2 },
  45: { condition: "Foggy",           severity: 3 },
  48: { condition: "Foggy",           severity: 3 },
  51: { condition: "Drizzle",         severity: 3 },
  53: { condition: "Drizzle",         severity: 3 },
  55: { condition: "Drizzle",         severity: 4 },
  56: { condition: "Freezing Drizzle", severity: 4 },
  57: { condition: "Freezing Drizzle", severity: 5 },
  61: { condition: "Rainy",           severity: 4 },
  63: { condition: "Rainy",           severity: 5 },
  65: { condition: "Rainy",           severity: 6 },
  66: { condition: "Freezing Rain",   severity: 6 },
  67: { condition: "Freezing Rain",   severity: 7 },
  71: { condition: "Snowy",           severity: 4 },
  73: { condition: "Snowy",           severity: 5 },
  75: { condition: "Snowy",           severity: 6 },
  77: { condition: "Snowy",           severity: 4 },
  80: { condition: "Rainy",           severity: 4 },
  81: { condition: "Rainy",           severity: 5 },
  82: { condition: "Rainy",           severity: 7 },
  85: { condition: "Snowy",           severity: 4 },
  86: { condition: "Snowy",           severity: 6 },
  95: { condition: "Stormy",          severity: 8 },
  96: { condition: "Stormy",          severity: 9 },
  99: { condition: "Stormy",          severity: 9 },
};

export function mapWeatherCode(code) {
  return WMO_MAP[code] ?? { condition: "Unknown", severity: 5 };
}
