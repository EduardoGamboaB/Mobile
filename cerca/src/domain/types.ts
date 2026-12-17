export type Gender = 'man' | 'woman';
export type Intent = 'chat' | 'dates' | 'relationship' | 'friends';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Perfil completo. Solo el dueño ve birthdate y location. */
export interface Profile {
  id: string;
  name: string;
  /** YYYY-MM-DD */
  birthdate: string;
  gender: Gender;
  /** En Cerca siempre es el género opuesto a `gender`. */
  seeking: Gender;
  bio: string;
  intent: Intent;
  tags: string[];
  heightCm: number | null;
  photoUri: string | null;
  /** Color de respaldo cuando no hay foto. */
  color: string;
  showDistance: boolean;
  /** epoch ms */
  lastActive: number;
  location?: LatLng;
}

/** Lo que otros usuarios pueden ver: sin fecha de nacimiento ni coordenadas. */
export interface PublicProfile {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  bio: string;
  intent: Intent;
  tags: string[];
  heightCm: number | null;
  photoUri: string | null;
  color: string;
  lastActive: number;
  online: boolean;
  /** Redondeada; null si la persona ocultó su distancia. */
  distanceKm: number | null;
}

export interface Filters {
  minAge: number;
  maxAge: number;
  maxKm: number;
  onlineOnly: boolean;
  intent: Intent | null;
}

export const DEFAULT_FILTERS: Filters = {
  minAge: 18,
  maxAge: 99,
  maxKm: 50,
  onlineOnly: false,
  intent: null,
};

export type MessageKind = 'text' | 'wink';

export interface Message {
  id: string;
  fromId: string;
  toId: string;
  kind: MessageKind;
  body: string;
  sentAt: number;
  readAt: number | null;
}

export interface Conversation {
  other: PublicProfile;
  last: Message;
  unread: number;
}

export const INTENT_LABELS: Record<Intent, string> = {
  chat: 'Platicar',
  dates: 'Citas',
  relationship: 'Relación seria',
  friends: 'Amistad',
};

export const GENDER_LABELS: Record<Gender, string> = { man: 'Hombre', woman: 'Mujer' };
export const SEEKING_LABELS: Record<Gender, string> = { man: 'Hombres', woman: 'Mujeres' };

export const TAG_OPTIONS = [
  'Café', 'Viajes', 'Gym', 'Música', 'Cine', 'Fútbol', 'Senderismo', 'Cocina',
  'Mascotas', 'Arte', 'Lectura', 'Baile', 'Videojuegos', 'Playa', 'Fotografía', 'Tacos',
];

export function oppositeGender(g: Gender): Gender {
  return g === 'man' ? 'woman' : 'man';
}
