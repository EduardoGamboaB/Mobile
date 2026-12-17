import type { Gender, Intent } from './types';

export const MIN_AGE = 18;
export const MAX_BIO = 300;
export const MAX_TAGS = 5;
export const MAX_MESSAGE = 1000;

export interface ProfileDraft {
  name: string;
  birthdate: string;
  gender: Gender | null;
  bio: string;
  intent: Intent;
  tags: string[];
  heightCm: number | null;
}

export function isValidIsoDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function ageFromBirthdate(iso: string, now: Date = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  let age = now.getFullYear() - y;
  const beforeBirthday = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

export type DraftErrors = Partial<Record<keyof ProfileDraft, string>>;

export function validateDraft(d: ProfileDraft, now: Date = new Date()): DraftErrors {
  const e: DraftErrors = {};
  const name = d.name.trim();
  if (name.length < 2 || name.length > 30) e.name = 'Tu nombre debe tener entre 2 y 30 caracteres.';
  if (!isValidIsoDate(d.birthdate)) {
    e.birthdate = 'Escribe una fecha válida.';
  } else {
    const age = ageFromBirthdate(d.birthdate, now);
    if (age < MIN_AGE) e.birthdate = 'Cerca es solo para mayores de 18 años.';
    else if (age > 99) e.birthdate = 'Revisa tu fecha de nacimiento.';
  }
  if (!d.gender) e.gender = 'Elige una opción.';
  if (d.bio.length > MAX_BIO) e.bio = `Máximo ${MAX_BIO} caracteres.`;
  if (d.tags.length > MAX_TAGS) e.tags = `Máximo ${MAX_TAGS} intereses.`;
  if (d.heightCm !== null && (d.heightCm < 120 || d.heightCm > 230)) e.heightCm = 'Entre 120 y 230 cm.';
  return e;
}

export function cleanMessage(text: string): string {
  const t = text.trim();
  if (!t) throw new Error('El mensaje está vacío.');
  if (t.length > MAX_MESSAGE) throw new Error(`Máximo ${MAX_MESSAGE} caracteres.`);
  return t;
}
