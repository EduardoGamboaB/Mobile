import type { SupabaseClient } from '@supabase/supabase-js';
import type { Conversation, Filters, LatLng, Message, Profile, PublicProfile } from '../domain/types';
import { isOnline } from '../domain/matching';
import { cleanMessage } from '../domain/validation';
import type { Repository } from './repository';

/* Filas tal como las devuelve Postgres (snake_case). */
interface ProfileRow {
  id: string; name: string; birthdate: string; gender: Profile['gender']; seeking: Profile['gender'];
  bio: string; intent: Profile['intent']; tags: string[]; height_cm: number | null; photo_url: string | null;
  color: string; show_distance: boolean; last_active: string;
}
interface PublicRow {
  id: string; name: string; age: number; gender: Profile['gender']; bio: string; intent: Profile['intent'];
  tags: string[]; height_cm: number | null; photo_url: string | null; color: string; last_active: string;
  distance_km: number | null;
}
interface MessageRow {
  id: string; from_id: string; to_id: string; kind: Message['kind']; body: string; sent_at: string; read_at: string | null;
}
interface ConversationRow { other_id: string; last_id: string; last_from: string; last_to: string; last_kind: Message['kind']; last_body: string; last_sent_at: string; unread: number }

const toMessage = (r: MessageRow): Message => ({
  id: r.id, fromId: r.from_id, toId: r.to_id, kind: r.kind, body: r.body,
  sentAt: Date.parse(r.sent_at), readAt: r.read_at ? Date.parse(r.read_at) : null,
});

const toPublic = (r: PublicRow): PublicProfile => {
  const lastActive = Date.parse(r.last_active);
  return {
    id: r.id, name: r.name, age: r.age, gender: r.gender, bio: r.bio, intent: r.intent, tags: r.tags,
    heightCm: r.height_cm, photoUri: r.photo_url, color: r.color, lastActive,
    online: isOnline(lastActive, Date.now()), distanceKm: r.distance_km,
  };
};

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/**
 * Backend real. Las coordenadas de otros usuarios NUNCA llegan al cliente:
 * todo pasa por funciones RPC (ver supabase/migrations) que devuelven distancias redondeadas.
 */
export class SupabaseRepository implements Repository {
  readonly mode = 'supabase' as const;
  private myId: string | null = null;

  constructor(private sb: SupabaseClient) {}

  /** Sesión anónima para el MVP. En producción: OTP por teléfono (supabase.auth.signInWithOtp). */
  private async uid(): Promise<string> {
    if (this.myId) return this.myId;
    const { data } = await this.sb.auth.getSession();
    let id = data.session?.user.id;
    if (!id) {
      const res = await this.sb.auth.signInAnonymously();
      if (res.error || !res.data.user) throw new Error(res.error?.message ?? 'No se pudo iniciar sesión');
      id = res.data.user.id;
    }
    this.myId = id;
    return id;
  }

  async loadMe(): Promise<Profile | null> {
    const id = await this.uid();
    const row = check(await this.sb.from('profiles').select('*').eq('id', id).maybeSingle()) as ProfileRow | null;
    if (!row) return null;
    return {
      id: row.id, name: row.name, birthdate: row.birthdate, gender: row.gender, seeking: row.seeking, bio: row.bio,
      intent: row.intent, tags: row.tags, heightCm: row.height_cm, photoUri: row.photo_url, color: row.color,
      showDistance: row.show_distance, lastActive: Date.parse(row.last_active),
    };
  }

  async saveMe(p: Profile): Promise<Profile> {
    const id = await this.uid();
    // TODO: subir la foto a Storage (bucket "avatars") y guardar la URL pública moderada.
    check(
      await this.sb.from('profiles').upsert({
        id, name: p.name.trim(), birthdate: p.birthdate, gender: p.gender, seeking: p.seeking, bio: p.bio,
        intent: p.intent, tags: p.tags, height_cm: p.heightCm, color: p.color, show_distance: p.showDistance,
      }),
    );
    return { ...p, id };
  }

  async updateLocation(loc: LatLng) {
    check(await this.sb.rpc('update_my_location', { lat: loc.lat, lng: loc.lng }));
  }

  async nearby(f: Filters) {
    const rows = check(
      await this.sb.rpc('nearby_profiles', {
        max_km: f.maxKm, min_age: f.minAge, max_age: f.maxAge, online_only: f.onlineOnly, want_intent: f.intent,
      }),
    ) as PublicRow[];
    return rows.map(toPublic);
  }

  async getProfile(id: string) {
    const rows = check(await this.sb.rpc('nearby_profiles', { only_id: id })) as PublicRow[];
    return rows[0] ? toPublic(rows[0]) : null;
  }

  private async insertMessage(toId: string, kind: Message['kind'], body: string) {
    const row = check(
      await this.sb.from('messages').insert({ to_id: toId, kind, body }).select().single(),
    ) as MessageRow;
    return toMessage(row);
  }

  sendWink(toId: string) {
    return this.insertMessage(toId, 'wink', '👋');
  }

  sendMessage(toId: string, text: string) {
    return this.insertMessage(toId, 'text', cleanMessage(text));
  }

  async getMessages(otherId: string) {
    const me = await this.uid();
    const rows = check(
      await this.sb
        .from('messages')
        .select('*')
        .or(`and(from_id.eq.${me},to_id.eq.${otherId}),and(from_id.eq.${otherId},to_id.eq.${me})`)
        .order('sent_at', { ascending: true })
        .limit(500),
    ) as MessageRow[];
    return rows.map(toMessage);
  }

  async markRead(otherId: string) {
    const me = await this.uid();
    check(
      await this.sb.from('messages').update({ read_at: new Date().toISOString() })
        .eq('from_id', otherId).eq('to_id', me).is('read_at', null),
    );
  }

  async listConversations(): Promise<Conversation[]> {
    const rows = check(await this.sb.rpc('my_conversations')) as ConversationRow[];
    const out = await Promise.all(
      rows.map(async (r) => {
        const other = await this.getProfile(r.other_id);
        if (!other) return null;
        const last = toMessage({
          id: r.last_id, from_id: r.last_from, to_id: r.last_to, kind: r.last_kind, body: r.last_body,
          sent_at: r.last_sent_at, read_at: null,
        });
        return { other, last, unread: Number(r.unread) } as Conversation;
      }),
    );
    return out.filter((c): c is Conversation => c !== null);
  }

  subscribe(listener: (m: Message) => void) {
    let cancelled = false;
    let channel: ReturnType<SupabaseClient['channel']> | null = null;
    this.uid().then((me) => {
      if (cancelled) return;
      channel = this.sb
        .channel(`inbox-${me}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `to_id=eq.${me}` },
          (payload) => listener(toMessage(payload.new as MessageRow)))
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) this.sb.removeChannel(channel);
    };
  }

  async block(id: string) {
    const me = await this.uid();
    check(await this.sb.from('blocks').upsert({ blocker: me, blocked: id }));
  }

  async report(id: string, reason: string) {
    check(await this.sb.from('reports').insert({ reported: id, reason }));
    await this.block(id);
  }

  async signOut() {
    await this.sb.auth.signOut();
    this.myId = null;
  }
}
