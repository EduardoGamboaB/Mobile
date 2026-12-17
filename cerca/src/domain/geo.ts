import type { LatLng } from './types';

const EARTH_RADIUS_KM = 6371;
const METERS_PER_DEG_LAT = 111_320;
const rad = (d: number) => (d * Math.PI) / 180;

/** Distancia ortodrómica (haversine) en km. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Ajusta la posición a una cuadrícula (250 m por defecto) ANTES de guardarla.
 * Así nadie puede triangular la ubicación exacta de otra persona
 * moviéndose y comparando distancias.
 */
export function snapToGrid(p: LatLng, meters = 250): LatLng {
  const latStep = meters / METERS_PER_DEG_LAT;
  const lat = Math.round(p.lat / latStep) * latStep;
  // El paso de longitud se calcula con la latitud YA ajustada para que la cuadrícula sea estable.
  const lngStep = meters / (METERS_PER_DEG_LAT * Math.max(Math.cos(rad(lat)), 0.01));
  return { lat, lng: Math.round(p.lng / lngStep) * lngStep };
}

/** Redondea la distancia mostrada: nunca menos de 0.5 km, pasos de 0.5 hasta 10 km. */
export function roundDistanceKm(km: number): number {
  if (km < 0.5) return 0.5;
  if (km < 10) return Math.ceil(km * 2) / 2;
  return Math.round(km);
}

export function formatDistance(km: number | null): string {
  if (km === null) return 'Distancia oculta';
  if (km <= 0.5) return 'A menos de 500 m';
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Punto a `dKm` en dirección `bearingDeg` (usado para generar datos demo). */
export function offsetBy(p: LatLng, dKm: number, bearingDeg: number): LatLng {
  const δ = dKm / EARTH_RADIUS_KM;
  const θ = rad(bearingDeg);
  const φ1 = rad(p.lat);
  const λ1 = rad(p.lng);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 =
    λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: (φ2 * 180) / Math.PI, lng: (λ2 * 180) / Math.PI };
}
