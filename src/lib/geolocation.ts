// Geolocation utilities: haversine distance + Google Maps link builder

export interface Coords {
  lat: number;
  lng: number;
}

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Distance in kilometers between two coords (Haversine). */
export const haversineKm = (a: Coords, b: Coords): number => {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const formatDistance = (km: number | null | undefined): string => {
  if (km == null || !isFinite(km)) return '— km away';
  if (km < 1) return `${Math.round(km * 1000)}m away`;
  if (km < 10) return `${km.toFixed(1)}km away`;
  return `${Math.round(km)}km away`;
};

/**
 * Build a Google Maps URL.
 * - If user coords available: directions from user to destination.
 * - Otherwise: destination-only search (user can set origin in Maps).
 */
export const buildMapsUrl = (
  destination: { lat?: number | null; lng?: number | null; address?: string | null; name?: string | null },
  origin?: Coords | null
): string => {
  const dest =
    destination.lat != null && destination.lng != null
      ? `${destination.lat},${destination.lng}`
      : encodeURIComponent(destination.address || destination.name || '');
  if (!dest) return 'https://www.google.com/maps';
  if (origin) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${dest}&travelmode=driving`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${dest}`;
};
