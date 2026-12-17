import * as Location from 'expo-location';
import type { LatLng } from '../domain/types';

/** Centro de CDMX: se usa si no hay permiso de ubicación. */
export const FALLBACK_LOCATION: LatLng = { lat: 19.4326, lng: -99.1332 };

export async function getCurrentLocation(): Promise<{ loc: LatLng; approximate: boolean }> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { loc: FALLBACK_LOCATION, approximate: true };
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000)),
    ]);
    return { loc: { lat: pos.coords.latitude, lng: pos.coords.longitude }, approximate: false };
  } catch {
    return { loc: FALLBACK_LOCATION, approximate: true };
  }
}
