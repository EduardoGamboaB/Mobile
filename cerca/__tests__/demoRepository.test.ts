import { DemoRepository } from '../src/services/demoRepository';
import type { KeyValueStore } from '../src/services/repository';
import { DEFAULT_FILTERS, type Profile } from '../src/domain/types';

const NOW = new Date('2026-12-17T12:00:00Z').getTime();

class MemoryStore implements KeyValueStore {
  data = new Map<string, string>();
  async getItem(k: string) { return this.data.get(k) ?? null; }
  async setItem(k: string, v: string) { this.data.set(k, v); }
  async removeItem(k: string) { this.data.delete(k); }
}

const me: Profile = {
  id: 'me', name: 'Diego', birthdate: '1994-03-03', gender: 'man', seeking: 'woman', bio: '', intent: 'dates',
  tags: ['Café'], heightCm: null, photoUri: null, color: '#FF6B5A', showDistance: true, lastActive: NOW,
};

async function setup() {
  const store = new MemoryStore();
  const repo = new DemoRepository(store, { now: () => NOW, replyDelayMs: null, seed: 42 });
  await repo.saveMe(me);
  await repo.updateLocation({ lat: 19.4326, lng: -99.1332 });
  return { repo, store };
}

describe('DemoRepository', () => {
  it('persiste el perfil y lo recarga', async () => {
    const { store } = await setup();
    const again = new DemoRepository(store, { now: () => NOW });
    expect((await again.loadMe())?.name).toBe('Diego');
  });

  it('la cuadrícula solo muestra mujeres que buscan hombres, ordenadas por distancia', async () => {
    const { repo } = await setup();
    const grid = await repo.nearby(DEFAULT_FILTERS);
    expect(grid.length).toBeGreaterThan(10);
    expect(grid.every((p) => p.gender === 'woman')).toBe(true);
    const d = grid.map((p) => p.distanceKm).filter((x): x is number => x !== null);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
  });

  it('la bandeja inicia con un saludo y un mensaje', async () => {
    const { repo } = await setup();
    const convs = await repo.listConversations();
    expect(convs).toHaveLength(2);
    expect(convs.reduce((n, c) => n + c.unread, 0)).toBe(2);
  });

  it('enviar mensajes, marcar leídos y no poder escribir a perfiles incompatibles', async () => {
    const { repo } = await setup();
    const [first] = await repo.nearby(DEFAULT_FILTERS);
    await repo.sendMessage(first.id, ' Hola ');
    const msgs = await repo.getMessages(first.id);
    expect(msgs[msgs.length - 1].body).toBe('Hola');
    await expect(repo.sendMessage('demo-1', 'hola')).rejects.toThrow(); // demo-1 es hombre
    const [conv] = (await repo.listConversations()).filter((c) => c.unread > 0);
    await repo.markRead(conv.other.id);
    expect((await repo.listConversations()).find((c) => c.other.id === conv.other.id)?.unread).toBe(0);
  });

  it('bloquear y reportar sacan al perfil de la cuadrícula, del chat y de la bandeja', async () => {
    const { repo } = await setup();
    const convs = await repo.listConversations();
    const target = convs[0].other.id;
    await repo.report(target, 'Spam, estafa o venta');
    expect((await repo.nearby(DEFAULT_FILTERS)).some((p) => p.id === target)).toBe(false);
    expect(await repo.getProfile(target)).toBeNull();
    expect((await repo.listConversations()).some((c) => c.other.id === target)).toBe(false);
    await expect(repo.sendWink(target)).rejects.toThrow();
    expect(repo.reports).toEqual([{ id: target, reason: 'Spam, estafa o venta' }]);
  });

  it('responde automáticamente y notifica a los suscriptores', async () => {
    jest.useFakeTimers();
    const store = new MemoryStore();
    const repo = new DemoRepository(store, { now: () => NOW, replyDelayMs: 1000, seed: 42 });
    await repo.saveMe(me);
    await repo.updateLocation({ lat: 19.4326, lng: -99.1332 });
    const [first] = await repo.nearby(DEFAULT_FILTERS);
    const got: string[] = [];
    const off = repo.subscribe((m) => got.push(m.fromId));
    await repo.sendMessage(first.id, 'hola');
    jest.advanceTimersByTime(1000);
    expect(got).toEqual([first.id]);
    off();
    repo.dispose();
    jest.useRealTimers();
  });
});
