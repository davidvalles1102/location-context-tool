# Location Context Tool

A Node.js tool that receives a US ZIP code and returns an enriched JSON with location, weather, air quality, and outdoor conditions — ready to be consumed by an AI agent or bot.

## Requirements

- Node.js >= 18 (uses native `fetch` — no external dependencies)

## Installation

```bash
npm install
```

> No external packages are required. `npm install` is a no-op on a clean clone.

## Usage

### CLI

```bash
node index.js <ZIP>
```

```bash
# Single ZIP
node index.js 80203

# Auto-detect location by IP (no ZIP)
node index.js
```

### HTTP Server

```bash
node server.js
```

Server starts on `http://localhost:3000` (override with `PORT` env var).

| Endpoint | Description |
|---|---|
| `GET /context?zip=80203` | Single ZIP context |
| `GET /context?zip=80203,10001,90210` | Multiple ZIPs — returns array |
| `GET /health` | Server status + cache stats |

```bash
# Examples with curl
curl "http://localhost:3000/context?zip=80203"
curl "http://localhost:3000/context?zip=80203,10001,90210"
```

## Output Structure

```json
{
  "input": {
    "zip": "80203",
    "source": "zip"
  },
  "location": {
    "city": "Denver",
    "state": "Colorado",
    "country": "US",
    "lat": 39.7313,
    "lon": -104.9811
  },
  "weather": {
    "temperature_c": 19.5,
    "windspeed_kmh": 4.4,
    "condition": "Clear"
  },
  "air_quality": {
    "aqi_us": 32,
    "level": "Good",
    "dominant_pollutant": "ozone"
  },
  "outdoor_score": 10,
  "agent_context": {
    "summary": "You are in Denver, Colorado (US). Current temperature is 19.5°C (comfortable) with clear skies and wind at 4.4 km/h. Air quality is Good (AQI 32). Outdoor conditions score: 10/10 — excellent.",
    "recommendation": "Great time to go outside.",
    "alerts": []
  }
}
```

`source` is `"zip"` when the ZIP resolved successfully, or `"ip_fallback"` when the ZIP failed and location was detected by IP. If both sources fail, a structured error object is returned — the process never crashes.

## APIs Used

| API | Purpose |
|---|---|
| [zippopotam.us](https://api.zippopotam.us) | ZIP → city, state, country, coordinates |
| [Open-Meteo](https://open-meteo.com) | Current weather + air quality (parallel) |
| [ip-api.com](http://ip-api.com) | Fallback location detection by IP |

All APIs are free and require no API key.

## Caching (server mode only)

Responses are cached in memory per ZIP with a 5-minute TTL. Cached responses include `"_cache": "HIT"`. Cache stats are visible at `GET /health`.

---

## outdoor_score Logic

`outdoor_score` is an integer from **1** (worst) to **10** (best) representing how suitable current conditions are for outdoor activity.

The model uses **independent penalty deductions** from a starting score of 10. Each factor penalizes separately — a perfect AQI does not compensate for a storm.

### Temperature penalty (ideal band: 18–25°C)

| Range | Penalty |
|---|---|
| < −10°C | −4 |
| −10 to 0°C | −3 |
| 0 to 10°C | −2 |
| 10 to 18°C | −1 |
| 18 to 25°C | 0 *(ideal)* |
| 25 to 32°C | −1 |
| 32 to 38°C | −2 |
| > 38°C | −3 |

Cold is penalized more steeply than heat because there is less physiological margin of safety below freezing.

### Wind penalty

| Speed (km/h) | Penalty |
|---|---|
| ≤ 15 | 0 |
| 15–30 | −1 |
| 30–50 | −2 |
| 50–70 | −3 |
| > 70 | −4 |

### Weather condition penalty

Derived from the WMO `severity` assigned to each condition group (see below).

| Severity | Conditions | Penalty |
|---|---|---|
| 0–1 | Clear, Partly Cloudy | 0 |
| 2 | Overcast | −1 |
| 3 | Foggy, Light Drizzle | −2 |
| 4 | Drizzle, Light Snow | −3 |
| 5 | Moderate Rain/Snow | −4 |
| 6 | Heavy Rain/Freezing | −5 |
| 7 | Violent Rain/Heavy Freezing | −6 |
| 8–9 | Stormy | −8 |

### AQI penalty (US EPA breakpoints)

| AQI | Level | Penalty |
|---|---|---|
| 0–50 | Good | 0 |
| 51–100 | Moderate | −1 |
| 101–150 | Unhealthy for Sensitive Groups | −2 |
| 151–200 | Unhealthy | −3 |
| 201–300 | Very Unhealthy | −4 |
| > 300 | Hazardous | −5 |

Final score: `Math.max(1, Math.min(10, 10 − total_penalty))`

---

## WMO Weathercode Grouping

Open-Meteo returns a `weathercode` integer per the WMO standard. The 28 defined codes are grouped into **10 conditions**:

| Condition | WMO Codes | Rationale |
|---|---|---|
| Clear | 0, 1 | No cloud impact on outdoor activity |
| Partly Cloudy | 2 | Partial cloud cover — minor comfort reduction |
| Overcast | 3 | Full cloud cover, no precipitation |
| Foggy | 45, 48 | Visibility risk; 48 adds rime frost hazard |
| Drizzle | 51, 53, 55 | Light moisture — tolerable outdoors |
| Freezing Drizzle | 56, 57 | Ice-on-surface risk — qualitatively different from regular drizzle |
| Rainy | 61, 63, 65, 80, 81, 82 | Steady rain and showers unified by wet-surface impact |
| Freezing Rain | 66, 67 | Rain that freezes on contact — more hazardous than regular rain |
| Snowy | 71, 73, 75, 77, 85, 86 | All snow forms unified by snow-on-ground impact |
| Stormy | 95, 96, 99 | Thunderstorm family — lightning risk overrides all other factors |

**Design decision:** Drizzle and Freezing Drizzle are intentionally separate groups because ice formation on surfaces is a qualitatively different hazard, not just a colder version of drizzle. Similarly, all thunderstorm variants (with or without hail) share the same group because the lightning risk is the dominant factor regardless of hail intensity.

---

## Project Structure

```
location-context-tool/
├── index.js              # Orchestration + CLI entry point
├── server.js             # HTTP server (optional, plus feature)
├── src/
│   ├── locationResolver.js   # zippopotam.us + ip-api.com fallback
│   ├── weatherService.js     # Open-Meteo weather + air quality (Promise.all)
│   ├── weatherMapper.js      # WMO code → condition + severity
│   ├── outdoorScore.js       # outdoor_score calculation (1–10)
│   └── cache.js              # In-memory cache with TTL (server mode)
└── package.json
```
