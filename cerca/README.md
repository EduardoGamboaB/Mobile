# Cerca — citas por cercanía para heterosexuales

App móvil (iOS / Android / web) al estilo "cuadrícula por distancia": abres la app y ves a las
personas solteras más cercanas a ti, ordenadas de la más cerca a la más lejos. Sin swipes:
tocas un perfil, saludas (👋) o escribes directo.

| Bienvenida | Cuadrícula | Perfil | Chat | Mensajes |
|---|---|---|---|---|
| ![](docs/screenshots/1-bienvenida.png) | ![](docs/screenshots/2-cuadricula.png) | ![](docs/screenshots/3-perfil.png) | ![](docs/screenshots/4-chat.png) | ![](docs/screenshots/5-mensajes.png) |

## Funciones

- **Cuadrícula por distancia** de perfiles compatibles, con indicador "en línea" (activo en los últimos 10 min).
- **Emparejamiento hetero y mutuo**: un hombre ve mujeres que buscan hombres y viceversa (validado también en la base de datos).
- **Perfil**: foto, nombre, edad (nunca la fecha), qué busca (platicar, citas, relación seria, amistad), intereses, bio, estatura.
- **Saludo 👋 y chat** en tiempo real, con no leídos en la bandeja.
- **Filtros**: edad, distancia máxima, solo en línea, intención.
- **Seguridad**: confirmación 18+, bloqueo, reporte con motivos (reportar también bloquea), consejos de cita segura.
- **Privacidad de ubicación**:
  - La posición se ajusta a una cuadrícula de 250 m *antes* de guardarse (evita triangulación).
  - Las distancias se muestran redondeadas (mínimo "a menos de 500 m").
  - Opción de ocultar la distancia.
  - Con Supabase, las coordenadas de otros usuarios nunca llegan al teléfono: la tabla no tiene políticas de lectura y solo funciones RPC devuelven distancias ya redondeadas.

## Correr la app

```bash
cd cerca
npm install
npm run web        # en el navegador
npm start          # QR para Expo Go en tu teléfono
npm test           # 19 pruebas de dominio y repositorio
npm run typecheck
```

Sin configuración arranca en **modo demo**: genera ~60 perfiles simulados alrededor de tu ubicación,
y responden tus mensajes automáticamente. Tu perfil se guarda en el dispositivo.

## Conectar el backend real (Supabase)

1. Crea un proyecto en Supabase y aplica `supabase/migrations/0001_cerca_init.sql`
   (activa PostGIS, tablas, RLS, RPCs y Realtime para `messages`).
2. Activa *Anonymous sign-ins* en Auth (para el MVP) o cambia a OTP por teléfono.
3. Copia `.env.example` a `.env` y llena `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## Estructura

```
cerca/
├── App.tsx
├── src/
│   ├── domain/        lógica pura y probada: geo, matching, validación, tipos
│   ├── data/          generador de perfiles demo (determinista)
│   ├── services/      Repository (contrato) · DemoRepository · SupabaseRepository · ubicación
│   ├── stores/        estado global (zustand)
│   ├── screens/       Bienvenida, Perfil (alta/edición), Cuadrícula, Detalle, Chat, Mensajes, Filtros, Mi perfil
│   ├── navigation/
│   └── components/
├── supabase/migrations/0001_cerca_init.sql
└── __tests__/
```

## Pendiente antes de publicar en tiendas

- Login real (OTP por teléfono) y verificación de identidad/selfie.
- Subida de fotos a Supabase Storage con moderación automática (desnudos, menores, texto).
- Notificaciones push (Expo Notifications) para mensajes y saludos.
- Panel de moderación para revisar `reports`.
- Términos, aviso de privacidad (LFPDPPP) y normas de la comunidad reales.
- Monetización (p. ej. plan premium: más perfiles en la cuadrícula, modo incógnito, ver quién te vio).
- Íconos, splash y nombre comercial definitivos (verificar disponibilidad de marca).
- Nota: el orden de la cuadrícula aún revela proximidad relativa de quien oculta su distancia;
  para mitigarlo, mezclar a esas personas dentro de su franja de distancia.
