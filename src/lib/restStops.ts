export interface RestStopInfo {
  name: string;
  category: string;
  distanceKm: number | null;
  lat?: number;
  lng?: number;
  userLat?: number;
  userLng?: number;
  mapsEmbedUrl: string;
  mapsNavUrl: string;
  isLiveGps: boolean;
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getCurrentCoords(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  });
}

export function getFallbackRestStop(): RestStopInfo {
  return {
    name: 'Nearest Highway Rest Area',
    category: 'Rest Stop',
    distanceKm: null,
    mapsEmbedUrl:
      'https://maps.google.com/maps?q=highway+rest+area+near+me&z=13&output=embed',
    mapsNavUrl:
      'https://www.google.com/maps/search/?api=1&query=rest+area+or+fuel+station+near+me',
    isLiveGps: false,
  };
}

export async function findNearestRestStop(): Promise<RestStopInfo> {
  const coords = await getCurrentCoords();
  if (!coords) {
    return getFallbackRestStop();
  }

  const { lat, lng } = coords;
  const defaultWithCoords: RestStopInfo = {
    name: 'Nearby Rest & Fuel Stop',
    category: 'Google Maps',
    distanceKm: null,
    userLat: lat,
    userLng: lng,
    mapsEmbedUrl: `https://maps.google.com/maps?q=rest+area+fuel+near+${lat},${lng}&z=13&output=embed`,
    mapsNavUrl: `https://www.google.com/maps/search/?api=1&query=rest+area+fuel+near+${lat},${lng}`,
    isLiveGps: true,
  };

  try {
    const query = `[out:json][timeout:4];(node["highway"~"rest_area|services"](around:15000,${lat},${lng});node["amenity"~"fuel|cafe|parking"](around:10000,${lat},${lng}););out body 12;`;
    const res = await fetch(
      `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`
    );
    if (!res.ok) return defaultWithCoords;
    const data = (await res.json()) as {
      elements?: Array<{
        lat: number;
        lon: number;
        tags?: { name?: string; amenity?: string; highway?: string };
      }>;
    };

    const elements = data.elements ?? [];
    if (elements.length === 0) return defaultWithCoords;

    let best = elements[0];
    let bestDist = haversineKm(lat, lng, best.lat, best.lon);

    for (const el of elements) {
      const d = haversineKm(lat, lng, el.lat, el.lon);
      // Prefer named stops when distances are close
      const elNamed = Boolean(el.tags?.name);
      const bestNamed = Boolean(best.tags?.name);
      if (d < bestDist - 0.3 || (elNamed && !bestNamed && d < bestDist + 1.0)) {
        best = el;
        bestDist = d;
      }
    }

    const rawCategory =
      best.tags?.highway || best.tags?.amenity || 'Rest Stop';
    const category =
      rawCategory.charAt(0).toUpperCase() +
      rawCategory.slice(1).replace('_', ' ');
    const name = best.tags?.name || `Nearest ${category}`;
    const roundedKm = Math.max(0.1, Number(bestDist.toFixed(1)));

    return {
      name,
      category,
      distanceKm: roundedKm,
      lat: best.lat,
      lng: best.lon,
      userLat: lat,
      userLng: lng,
      mapsEmbedUrl: `https://maps.google.com/maps?q=${best.lat},${best.lon}&z=14&output=embed`,
      mapsNavUrl: `https://www.google.com/maps/dir/?api=1&origin=${lat},${lng}&destination=${best.lat},${best.lon}&travelmode=driving`,
      isLiveGps: true,
    };
  } catch {
    return defaultWithCoords;
  }
}
