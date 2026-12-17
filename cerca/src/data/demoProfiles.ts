import { offsetBy } from '../domain/geo';
import type { Gender, Intent, LatLng, Profile } from '../domain/types';
import { TAG_OPTIONS } from '../domain/types';

/** PRNG determinista (mulberry32) para que el demo sea reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WOMEN = ['Valeria', 'Sofía', 'Camila', 'Fernanda', 'Mariana', 'Daniela', 'Regina', 'Ximena', 'Andrea', 'Paola', 'Lucía', 'Natalia', 'Renata', 'Karla', 'Ana', 'Itzel', 'Jimena', 'Alejandra', 'Gabriela', 'Montserrat'];
const MEN = ['Diego', 'Santiago', 'Mateo', 'Emiliano', 'Sebastián', 'Leonardo', 'Rodrigo', 'Andrés', 'Iván', 'Carlos', 'Javier', 'Luis', 'Pablo', 'Ricardo', 'Óscar', 'Bruno', 'Tomás', 'Joaquín', 'Héctor', 'Arturo'];
const BIOS = [
  'Recién llegué a la ciudad, recomiéndame tu lugar favorito de tacos 🌮',
  'Café por la mañana, música en vivo por la noche.',
  'Me gusta caminar sin rumbo y encontrar lugares nuevos.',
  'Si sabes cocinar ya me caíste bien.',
  'Busco a alguien con quien platicar sin presiones.',
  'Fan de los domingos de playa y las series malas.',
  'Trabajo mucho, pero siempre hay tiempo para un buen plan.',
  'Hablemos de viajes: ¿cuál ha sido tu mejor destino?',
  'Perro > gato. Abierta a debatirlo 🐶',
  'Atleta de fin de semana, chef de lunes a viernes.',
  '',
];
const INTENTS: Intent[] = ['chat', 'dates', 'relationship', 'friends'];
const COLORS = ['#FF6B5A', '#FFB547', '#7C5CFF', '#2EC4B6', '#E85D9A', '#4D96FF', '#F08A4B', '#43AA8B'];

export function generateDemoProfiles(center: LatLng, seed: number, now: number, count = 60): Profile[] {
  const rnd = seededRandom(seed);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const out: Profile[] = [];
  for (let i = 0; i < count; i++) {
    const gender: Gender = i % 2 === 0 ? 'woman' : 'man';
    const age = 18 + Math.floor(rnd() * 27);
    const year = new Date(now).getFullYear() - age - 1;
    const month = 1 + Math.floor(rnd() * 12);
    const day = 1 + Math.floor(rnd() * 28);
    // Más gente cerca que lejos: distribución sesgada hacia 0.
    const dist = 0.2 + rnd() ** 2 * 30;
    const tags = [...TAG_OPTIONS].sort(() => rnd() - 0.5).slice(0, 2 + Math.floor(rnd() * 3));
    const onlineRoll = rnd();
    const lastActive = onlineRoll < 0.35 ? now - rnd() * 5 * 60_000 : now - rnd() * 3 * 86_400_000;
    out.push({
      id: `demo-${i}`,
      name: pick(gender === 'woman' ? WOMEN : MEN),
      birthdate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      gender,
      seeking: gender === 'woman' ? 'man' : 'woman',
      bio: pick(BIOS),
      intent: pick(INTENTS),
      tags,
      heightCm: rnd() < 0.7 ? (gender === 'woman' ? 152 : 165) + Math.floor(rnd() * 25) : null,
      photoUri: null,
      color: pick(COLORS),
      showDistance: rnd() > 0.1,
      lastActive: Math.round(lastActive),
      location: offsetBy(center, dist, rnd() * 360),
    });
  }
  return out;
}

export const DEMO_REPLIES = [
  '¡Hola! ¿Cómo va tu día? 😊',
  'Jaja me encanta, cuéntame más',
  '¿Y tú qué haces por aquí?',
  'Suena bien. ¿Un café esta semana? ☕',
  '¿De qué parte de la ciudad eres?',
  'Me late tu perfil 🙌',
];
