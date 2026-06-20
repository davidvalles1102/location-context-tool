const ZIPPOPOTAM_URL = "https://api.zippopotam.us/us";
const IP_API_URL = "http://ip-api.com/json";

async function resolveByZip(zip) {
  const res = await fetch(`${ZIPPOPOTAM_URL}/${zip}`);
  if (!res.ok) throw new Error(`ZIP not found: ${zip} (status ${res.status})`);

  const data = await res.json();
  const place = data.places[0];

  return {
    source: "zip",
    city: place["place name"],
    state: place["state"],
    country: data["country abbreviation"],
    lat: parseFloat(place["latitude"]),
    lon: parseFloat(place["longitude"]),
  };
}

async function resolveByIp() {
  const res = await fetch(IP_API_URL);
  if (!res.ok) throw new Error(`IP API failed (status ${res.status})`);

  const data = await res.json();
  if (data.status === "fail") throw new Error(`IP API error: ${data.message}`);

  return {
    source: "ip_fallback",
    city: data.city,
    state: data.regionName,
    country: data.countryCode,
    lat: data.lat,
    lon: data.lon,
  };
}

export async function resolveLocation(zip) {
  if (zip) {
    try {
      return await resolveByZip(zip);
    } catch (zipError) {
      console.warn(`[location] ZIP lookup failed (${zipError.message}), trying IP fallback...`);
      try {
        return await resolveByIp();
      } catch (ipError) {
        return {
          error: true,
          message: "Both location sources failed",
          details: {
            zip_error: zipError.message,
            ip_error: ipError.message,
          },
        };
      }
    }
  }

  try {
    return await resolveByIp();
  } catch (ipError) {
    return {
      error: true,
      message: "IP location failed and no ZIP was provided",
      details: { ip_error: ipError.message },
    };
  }
}
