import { distanceKm, formatDistance, offsetBy, roundDistanceKm, snapToGrid } from '../src/domain/geo';
import { formatAgo, isCompatible, rankNearby } from '../src/domain/matching';
import { DEFAULT_FILTERS, type Profile } from '../src/domain/types';
import { ageFromBirthdate, cleanMessage, isValidIsoDate, validateDraft } from '../src/domain/validation';

const NOW = new Date('2026-12-17T12:00:00Z').getTime();
const CENTER = { lat: 19.4326, lng: -99.1332 };

const person = (over: Partial<Profile>): Profile => ({
  id: 'x', name: 'Ana', birthdate: '1996-05-10', gender: 'woman', seeking: 'man', bio: '', intent: 'chat',
  tags: [], heightCm: null, photoUri: null, color: '#FF6B5A', showDistance: true, lastActive: NOW, location: CENTER, ...over,
});

describe('geo', () => {
  it('haversine CDMX → Guadalajara ≈ 460 km', () => {
    expect(distanceKm(CENTER, { lat: 20.6597, lng: -103.3496 })).toBeGreaterThan(455);
    expect(distanceKm(CENTER, { lat: 20.6597, lng: -103.3496 })).toBeLessThan(470);
  });
  it('offsetBy respeta la distancia pedida', () => {
    expect(distanceKm(CENTER, offsetBy(CENTER, 3, 45))).toBeCloseTo(3, 5);
  });
  it('snapToGrid mueve como máximo ~180 m (media diagonal de 250 m)', () => {
    const p = { lat: 19.43311, lng: -99.13377 };
    expect(distanceKm(p, snapToGrid(p)) * 1000).toBeLessThanOrEqual(180);
    // Dos puntos dentro de la misma celda producen la misma posición guardada.
    const cell = snapToGrid(p);
    const again = snapToGrid({ lat: cell.lat + 0.0005, lng: cell.lng - 0.0005 });
    expect(again.lat).toBeCloseTo(cell.lat, 9);
    expect(again.lng).toBeCloseTo(cell.lng, 9);
  });
  it('redondea y formatea distancias sin revelar precisión', () => {
    expect(roundDistanceKm(0.05)).toBe(0.5);
    expect(roundDistanceKm(1.2)).toBe(1.5);
    expect(roundDistanceKm(12.4)).toBe(12);
    expect(formatDistance(0.5)).toBe('A menos de 500 m');
    expect(formatDistance(1.5)).toBe('1.5 km');
    expect(formatDistance(null)).toBe('Distancia oculta');
  });
});

describe('matching', () => {
  const me = person({ id: 'me', name: 'Diego', gender: 'man', seeking: 'woman' });

  it('solo es compatible hetero y mutuo', () => {
    expect(isCompatible(me, person({ id: 'a' }))).toBe(true);
    expect(isCompatible(me, person({ id: 'b', gender: 'man', seeking: 'woman' }))).toBe(false);
    expect(isCompatible(me, me)).toBe(false);
  });

  it('ordena por distancia, aplica filtros, bloqueos y oculta distancia si se pide', () => {
    const near = person({ id: 'near', location: offsetBy(CENTER, 0.3, 10) });
    const mid = person({ id: 'mid', location: offsetBy(CENTER, 4, 90), showDistance: false });
    const far = person({ id: 'far', location: offsetBy(CENTER, 80, 0) });
    const young = person({ id: 'young', birthdate: '2009-06-01', location: offsetBy(CENTER, 1, 0) });
    const man = person({ id: 'man', gender: 'man', seeking: 'woman', location: CENTER });
    const blocked = person({ id: 'blocked', location: CENTER });
    const out = rankNearby(me, [far, mid, near, young, man, blocked], DEFAULT_FILTERS, NOW, new Set(['blocked']));
    expect(out.map((p) => p.id)).toEqual(['near', 'mid']);
    expect(out[0].distanceKm).toBe(0.5);
    expect(out[1].distanceKm).toBeNull();
    expect(out[0]).not.toHaveProperty('birthdate');
    expect(out[0]).not.toHaveProperty('location');
  });

  it('filtro "solo en línea"', () => {
    const on = person({ id: 'on', lastActive: NOW - 60_000 });
    const off = person({ id: 'off', lastActive: NOW - 3_600_000 });
    expect(rankNearby(me, [on, off], { ...DEFAULT_FILTERS, onlineOnly: true }, NOW).map((p) => p.id)).toEqual(['on']);
  });

  it('formatAgo', () => {
    expect(formatAgo(NOW - 5_000, NOW)).toBe('ahora');
    expect(formatAgo(NOW - 5 * 60_000, NOW)).toBe('5 min');
    expect(formatAgo(NOW - 3 * 3_600_000, NOW)).toBe('3 h');
  });
});

describe('validation', () => {
  const now = new Date('2026-12-17T12:00:00');
  const ok = { name: 'Diego', birthdate: '1995-02-01', gender: 'man' as const, bio: '', intent: 'chat' as const, tags: [], heightCm: null };

  it('fechas válidas', () => {
    expect(isValidIsoDate('2000-02-29')).toBe(true);
    expect(isValidIsoDate('2001-02-29')).toBe(false);
    expect(isValidIsoDate('2001-13-01')).toBe(false);
  });
  it('edad exacta alrededor del cumpleaños', () => {
    expect(ageFromBirthdate('2008-12-17', now)).toBe(18);
    expect(ageFromBirthdate('2008-12-18', now)).toBe(17);
  });
  it('rechaza menores de 18', () => {
    expect(validateDraft(ok, now)).toEqual({});
    expect(validateDraft({ ...ok, birthdate: '2008-12-18' }, now).birthdate).toMatch(/18/);
  });
  it('valida nombre, género y estatura', () => {
    const e = validateDraft({ ...ok, name: ' ', gender: null, heightCm: 300 }, now);
    expect(Object.keys(e).sort()).toEqual(['gender', 'heightCm', 'name']);
  });
  it('limpia mensajes', () => {
    expect(cleanMessage('  hola ')).toBe('hola');
    expect(() => cleanMessage('   ')).toThrow();
    expect(() => cleanMessage('a'.repeat(1001))).toThrow();
  });
});
