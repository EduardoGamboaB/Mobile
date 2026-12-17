import { DEMO_REPLIES, generateDemoProfiles } from '../data/demoProfiles';
import { snapToGrid } from '../domain/geo';
import { isCompatible, rankNearby, toPublicProfile } from '../domain/matching';
import type { Conversation, Filters, LatLng, Message, Profile, PublicProfile } from '../domain/types';
import { cleanMessage } from '../domain/validation';
import type { KeyValueStore, Repository } from './repository';

const ME_KEY = 'cerca.me.v1';

interface DemoOptions {
  now?: () => number;
  /** ms antes de la respuesta automática; null la desactiva (tests). */
  replyDelayMs?: number | null;
  seed?: number;
}

/**
 * Backend simulado en memoria: genera ~60 perfiles alrededor de tu ubicación,
 * responde mensajes automáticamente y respeta bloqueos. Tu perfil se guarda en el dispositivo.
 */
export class DemoRepository implements Repository {
  readonly mode = 'demo' as const;
  private me: Profile | null = null;
  private people: Profile[] = [];
  private seededFor: string | null = null;
  private messages: Message[] = [];
  private blocked = new Set<string>();
  readonly reports: { id: string; reason: string }[] = [];
  private listeners = new Set<(m: Message) => void>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private seq = 0;

  constructor(private store: KeyValueStore, private opts: DemoOptions = {}) {}

  private now() {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private requireMe(): Profile {
    if (!this.me) throw new Error('Primero crea tu perfil.');
    return this.me;
  }

  private async persist() {
    if (this.me) await this.store.setItem(ME_KEY, JSON.stringify(this.me));
  }

  async loadMe() {
    const raw = await this.store.getItem(ME_KEY);
    this.me = raw ? (JSON.parse(raw) as Profile) : null;
    return this.me;
  }

  async saveMe(profile: Profile) {
    this.me = { ...profile, lastActive: this.now(), location: profile.location ?? this.me?.location };
    await this.persist();
    return this.me;
  }

  async updateLocation(loc: LatLng) {
    const me = this.requireMe();
    me.location = snapToGrid(loc);
    me.lastActive = this.now();
    await this.persist();
    this.ensurePeople();
  }

  private ensurePeople() {
    const me = this.requireMe();
    if (!me.location) return;
    const key = `${me.location.lat.toFixed(2)},${me.location.lng.toFixed(2)}`;
    if (this.seededFor === key) return;
    this.people = generateDemoProfiles(me.location, this.opts.seed ?? 7, this.now());
    this.seededFor = key;
    this.seedInbox();
  }

  /** Para que la bandeja no esté vacía en el demo: un saludo y un mensaje entrantes. */
  private seedInbox() {
    if (this.messages.length) return;
    const me = this.requireMe();
    const fans = rankNearby(me, this.people, { minAge: 18, maxAge: 99, maxKm: 30, onlineOnly: false, intent: null }, this.now()).slice(1, 3);
    const t = this.now();
    if (fans[0]) this.push({ fromId: fans[0].id, toId: me.id, kind: 'wink', body: '👋' }, t - 4 * 60_000);
    if (fans[1]) {
      const tag = fans[1].tags[0]?.toLowerCase() ?? 'salir';
      this.push({ fromId: fans[1].id, toId: me.id, kind: 'text', body: `¡Hola! Vi que también te gusta ${tag}. ¿Qué tal tu día?` }, t - 60_000);
    }
  }

  private push(m: Omit<Message, 'id' | 'sentAt' | 'readAt'>, sentAt = this.now()): Message {
    const msg: Message = { ...m, id: `m${++this.seq}`, sentAt, readAt: null };
    this.messages.push(msg);
    return msg;
  }

  private emit(m: Message) {
    this.listeners.forEach((l) => l(m));
  }

  private assertCanContact(id: string): Profile {
    const me = this.requireMe();
    const other = this.people.find((p) => p.id === id);
    if (!other || this.blocked.has(id) || !isCompatible(me, other)) throw new Error('No puedes contactar a este perfil.');
    return other;
  }

  async nearby(filters: Filters): Promise<PublicProfile[]> {
    const me = this.requireMe();
    this.ensurePeople();
    return rankNearby(me, this.people, filters, this.now(), this.blocked);
  }

  async getProfile(id: string) {
    const me = this.requireMe();
    const p = this.people.find((x) => x.id === id);
    if (!p || this.blocked.has(id) || !isCompatible(me, p)) return null;
    return toPublicProfile(me, p, this.now());
  }

  async sendWink(toId: string) {
    this.assertCanContact(toId);
    const msg = this.push({ fromId: this.requireMe().id, toId, kind: 'wink', body: '👋' });
    this.scheduleReply(toId, '👋', 'wink');
    return msg;
  }

  async sendMessage(toId: string, text: string) {
    this.assertCanContact(toId);
    const msg = this.push({ fromId: this.requireMe().id, toId, kind: 'text', body: cleanMessage(text) });
    this.scheduleReply(toId);
    return msg;
  }

  private scheduleReply(fromId: string, body?: string, kind: Message['kind'] = 'text') {
    const delay = this.opts.replyDelayMs === undefined ? 1800 : this.opts.replyDelayMs;
    if (delay === null) return;
    const timer = setTimeout(() => {
      if (!this.me || this.blocked.has(fromId)) return;
      const other = this.people.find((p) => p.id === fromId);
      if (other) other.lastActive = this.now();
      const text = body ?? DEMO_REPLIES[Math.floor(Math.random() * DEMO_REPLIES.length)];
      this.emit(this.push({ fromId, toId: this.me.id, kind, body: text }));
    }, delay);
    this.timers.push(timer);
  }

  async getMessages(otherId: string) {
    const meId = this.requireMe().id;
    return this.messages
      .filter((m) => (m.fromId === meId && m.toId === otherId) || (m.fromId === otherId && m.toId === meId))
      .sort((a, b) => a.sentAt - b.sentAt);
  }

  async markRead(otherId: string) {
    const meId = this.requireMe().id;
    const t = this.now();
    this.messages.forEach((m) => {
      if (m.fromId === otherId && m.toId === meId && m.readAt === null) m.readAt = t;
    });
  }

  async listConversations(): Promise<Conversation[]> {
    const me = this.requireMe();
    const byOther = new Map<string, Message[]>();
    for (const m of this.messages) {
      const other = m.fromId === me.id ? m.toId : m.toId === me.id ? m.fromId : null;
      if (!other || this.blocked.has(other)) continue;
      byOther.set(other, [...(byOther.get(other) ?? []), m]);
    }
    const out: Conversation[] = [];
    byOther.forEach((msgs, otherId) => {
      const p = this.people.find((x) => x.id === otherId);
      if (!p) return;
      const sorted = msgs.sort((a, b) => a.sentAt - b.sentAt);
      out.push({
        other: toPublicProfile(me, p, this.now()),
        last: sorted[sorted.length - 1],
        unread: msgs.filter((m) => m.toId === me.id && m.readAt === null).length,
      });
    });
    return out.sort((a, b) => b.last.sentAt - a.last.sentAt);
  }

  subscribe(listener: (m: Message) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async block(id: string) {
    this.blocked.add(id);
  }

  async report(id: string, reason: string) {
    this.reports.push({ id, reason });
    this.blocked.add(id); // Reportar también bloquea.
  }

  async signOut() {
    this.dispose();
    this.me = null;
    this.messages = [];
    this.blocked.clear();
    this.seededFor = null;
    await this.store.removeItem(ME_KEY);
  }

  dispose() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
