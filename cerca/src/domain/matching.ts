import { distanceKm, roundDistanceKm } from './geo';
import type { Filters, Profile, PublicProfile } from './types';
import { ageFromBirthdate } from './validation';

export const ONLINE_WINDOW_MS = 10 * 60_000;

export function isOnline(lastActive: number, now: number): boolean {
  return now - lastActive < ONLINE_WINDOW_MS;
}

/** Hetero y mutuo: yo busco su género y esa persona busca el mío. */
export function isCompatible(me: Profile, other: Profile): boolean {
  return me.id !== other.id && other.gender === me.seeking && other.seeking === me.gender;
}

export function toPublicProfile(me: Profile, other: Profile, now: number): PublicProfile {
  const raw = me.location && other.location ? distanceKm(me.location, other.location) : null;
  return {
    id: other.id,
    name: other.name,
    age: ageFromBirthdate(other.birthdate, new Date(now)),
    gender: other.gender,
    bio: other.bio,
    intent: other.intent,
    tags: other.tags,
    heightCm: other.heightCm,
    photoUri: other.photoUri,
    color: other.color,
    lastActive: other.lastActive,
    online: isOnline(other.lastActive, now),
    distanceKm: raw === null || !other.showDistance ? null : roundDistanceKm(raw),
  };
}

/**
 * La cuadrícula: perfiles compatibles, filtrados y ordenados del más cercano al más lejano.
 * La distancia real se usa para ordenar y filtrar, pero solo se expone redondeada.
 */
export function rankNearby(
  me: Profile,
  candidates: Profile[],
  filters: Filters,
  now: number,
  blocked: ReadonlySet<string> = new Set(),
): PublicProfile[] {
  if (!me.location) return [];
  const here = me.location;
  return candidates
    .filter((c) => c.location && isCompatible(me, c) && !blocked.has(c.id))
    .map((c) => ({ c, d: distanceKm(here, c.location!), pub: toPublicProfile(me, c, now) }))
    .filter(({ d, pub }) => {
      if (d > filters.maxKm) return false;
      if (pub.age < Math.max(filters.minAge, 18) || pub.age > filters.maxAge) return false;
      if (filters.onlineOnly && !pub.online) return false;
      if (filters.intent && pub.intent !== filters.intent) return false;
      return true;
    })
    .sort((a, b) => a.d - b.d || b.c.lastActive - a.c.lastActive)
    .map(({ pub }) => pub);
}

export function formatLastSeen(lastActive: number, now: number): string {
  if (isOnline(lastActive, now)) return 'En línea';
  const min = Math.floor((now - lastActive) / 60_000);
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.floor(h / 24)} d`;
}

/** Tiempo corto para listas: "ahora", "5 min", "3 h", "2 d". */
export function formatAgo(ts: number, now: number): string {
  const min = Math.floor((now - ts) / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
}
