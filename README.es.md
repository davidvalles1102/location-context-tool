# Location Context Tool

Herramienta en Node.js que recibe un código ZIP de EE.UU. y devuelve un JSON enriquecido con información de ubicación, clima, calidad del aire y condiciones para actividades al aire libre — listo para ser consumido por un agente o bot de IA.

## Requisitos

- Node.js >= 18 (usa `fetch` nativo — sin dependencias externas)

## Instalación

```bash
npm install
```

> No se requieren paquetes externos. `npm install` no instala nada en un clon limpio.

## Uso

### CLI

```bash
node index.js <ZIP>
```

```bash
# ZIP individual
node index.js 80203

# Detectar ubicación automáticamente por IP (sin ZIP)
node index.js
```

### Servidor HTTP

```bash
node server.js
```

El servidor inicia en `http://localhost:3000` (se puede cambiar con la variable de entorno `PORT`).

| Endpoint | Descripción |
|---|---|
| `GET /context?zip=80203` | Contexto para un ZIP individual |
| `GET /context?zip=80203,10001,90210` | Múltiples ZIPs — devuelve un array |
| `GET /health` | Estado del servidor y estadísticas de caché |

```bash
# Ejemplos con curl
curl "http://localhost:3000/context?zip=80203"
curl "http://localhost:3000/context?zip=80203,10001,90210"
```

## Estructura del JSON de salida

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

El campo `source` es `"zip"` cuando el ZIP se resolvió correctamente, o `"ip_fallback"` cuando el ZIP falló y la ubicación fue detectada por IP. Si ambas fuentes fallan, se devuelve un objeto de error estructurado — el proceso nunca se interrumpe abruptamente.

## APIs utilizadas

| API | Uso |
|---|---|
| [zippopotam.us](https://api.zippopotam.us) | ZIP → ciudad, estado, país, coordenadas |
| [Open-Meteo](https://open-meteo.com) | Clima actual + calidad del aire (en paralelo) |
| [ip-api.com](http://ip-api.com) | Detección de ubicación por IP como fallback |

Todas las APIs son gratuitas y no requieren API key.

## Caché (solo en modo servidor)

Las respuestas se almacenan en memoria por ZIP con un TTL de 5 minutos. Las respuestas cacheadas incluyen `"_cache": "HIT"`. Las estadísticas de caché están disponibles en `GET /health`.

---

## Lógica del outdoor_score

`outdoor_score` es un entero del **1** (peor) al **10** (mejor) que representa qué tan aptas son las condiciones actuales para estar al aire libre.

El modelo usa **penalizaciones independientes** que se descuentan desde un puntaje inicial de 10. Cada factor penaliza de forma separada — un AQI perfecto no compensa una tormenta.

### Penalización por temperatura (banda ideal: 18–25°C)

| Rango | Penalización |
|---|---|
| < −10°C | −4 |
| −10 a 0°C | −3 |
| 0 a 10°C | −2 |
| 10 a 18°C | −1 |
| 18 a 25°C | 0 *(ideal)* |
| 25 a 32°C | −1 |
| 32 a 38°C | −2 |
| > 38°C | −3 |

El frío se penaliza más severamente que el calor porque hay menos margen fisiológico de seguridad por debajo del punto de congelación.

### Penalización por viento

| Velocidad (km/h) | Penalización |
|---|---|
| ≤ 15 | 0 |
| 15–30 | −1 |
| 30–50 | −2 |
| 50–70 | −3 |
| > 70 | −4 |

### Penalización por condición climática

Derivada del valor de `severity` (0–9) asignado a cada grupo de condición WMO (ver tabla abajo).

| Severity | Condiciones | Penalización |
|---|---|---|
| 0–1 | Clear, Partly Cloudy | 0 |
| 2 | Overcast | −1 |
| 3 | Foggy, Drizzle leve | −2 |
| 4 | Drizzle, Nieve leve | −3 |
| 5 | Lluvia/Nieve moderada | −4 |
| 6 | Lluvia fuerte / Hielo | −5 |
| 7 | Lluvia violenta / Hielo severo | −6 |
| 8–9 | Tormenta eléctrica | −8 |

### Penalización por AQI (puntos de corte EPA de EE.UU.)

| AQI | Nivel | Penalización |
|---|---|---|
| 0–50 | Good | 0 |
| 51–100 | Moderate | −1 |
| 101–150 | Unhealthy for Sensitive Groups | −2 |
| 151–200 | Unhealthy | −3 |
| 201–300 | Very Unhealthy | −4 |
| > 300 | Hazardous | −5 |

Puntaje final: `Math.max(1, Math.min(10, 10 − penalización_total))`

---

## Agrupación de códigos WMO

Open-Meteo devuelve un entero `weathercode` según el estándar WMO. Los 28 códigos definidos se agrupan en **10 condiciones**:

| Condición | Códigos WMO | Razonamiento |
|---|---|---|
| Clear | 0, 1 | Sin impacto de nubes en la actividad al aire libre |
| Partly Cloudy | 2 | Cobertura parcial — reducción mínima del confort |
| Overcast | 3 | Cobertura total de nubes, sin precipitación |
| Foggy | 45, 48 | Riesgo de visibilidad; el 48 agrega escarcha |
| Drizzle | 51, 53, 55 | Humedad leve — tolerable al aire libre |
| Freezing Drizzle | 56, 57 | Riesgo de hielo en superficies — cualitativamente diferente de la llovizna regular |
| Rainy | 61, 63, 65, 80, 81, 82 | Lluvia continua y chubascos unificados por impacto de superficie mojada |
| Freezing Rain | 66, 67 | Lluvia que se congela al contacto — más peligrosa que la lluvia regular |
| Snowy | 71, 73, 75, 77, 85, 86 | Todas las formas de nieve unificadas por impacto de nieve en suelo |
| Stormy | 95, 96, 99 | Familia de tormentas eléctricas — el riesgo de rayo supera todos los demás factores |

**Decisión de diseño:** Drizzle y Freezing Drizzle son grupos separados intencionalmente porque la formación de hielo en superficies es un riesgo cualitativamente diferente, no solo una versión más fría de la llovizna. De igual forma, todas las variantes de tormenta (con o sin granizo) comparten el mismo grupo porque el riesgo de rayo es el factor dominante sin importar la intensidad del granizo.

---

## Estructura del proyecto

```
location-context-tool/
├── index.js              # Orquestación + entrada CLI
├── server.js             # Servidor HTTP (opcional, funcionalidad plus)
├── src/
│   ├── locationResolver.js   # zippopotam.us + fallback ip-api.com
│   ├── weatherService.js     # Clima + calidad del aire de Open-Meteo (Promise.all)
│   ├── weatherMapper.js      # Código WMO → condición + severity
│   ├── outdoorScore.js       # Cálculo de outdoor_score (1–10)
│   └── cache.js              # Caché en memoria con TTL (modo servidor)
└── package.json
```
