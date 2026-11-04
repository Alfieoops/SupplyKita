export interface LatLng { lat: number; lng: number }

// Great-circle (haversine) distance in kilometres.
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  // Degrees to radians.
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Distance as text: "850 m" under 1 km, otherwise e.g. "12.4 km".
export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
