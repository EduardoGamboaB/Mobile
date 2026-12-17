import type { Conversation, Filters, LatLng, Message, Profile, PublicProfile } from '../domain/types';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const REPORT_REASONS = [
  'Perfil falso o suplantación',
  'Parece menor de edad',
  'Acoso o mensajes ofensivos',
  'Spam, estafa o venta',
  'Fotos inapropiadas',
] as const;

/** Contrato que cumplen el modo demo y el backend Supabase. */
export interface Repository {
  readonly mode: 'demo' | 'supabase';
  loadMe(): Promise<Profile | null>;
  saveMe(profile: Profile): Promise<Profile>;
  updateLocation(loc: LatLng): Promise<void>;
  nearby(filters: Filters): Promise<PublicProfile[]>;
  getProfile(id: string): Promise<PublicProfile | null>;
  sendWink(toId: string): Promise<Message>;
  sendMessage(toId: string, text: string): Promise<Message>;
  getMessages(otherId: string): Promise<Message[]>;
  markRead(otherId: string): Promise<void>;
  listConversations(): Promise<Conversation[]>;
  /** Mensajes entrantes en tiempo real. Devuelve la función para cancelar. */
  subscribe(listener: (m: Message) => void): () => void;
  block(id: string): Promise<void>;
  report(id: string, reason: string): Promise<void>;
  signOut(): Promise<void>;
}
