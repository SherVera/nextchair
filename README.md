# Nextchair

SaaS de cola y CRM liviano para barberías y peluquerías. Monorepo:

- `apps/api`: backend NestJS + Drizzle + PostgreSQL (multi-tenant, JWT, roles dueño / recepción / barbero, admin de plataforma).
- `apps/mobile`: app Expo / React Native (Android), con Expo Router.

## 1. Backend en Render

1. En Render: **New → Blueprint** y elige este repo. Render lee `render.yaml` y crea el servicio `nextchair-api` y la base `nextchair-db`.
2. Cuando te pida las variables, llena `ADMIN_EMAIL` y `ADMIN_PASSWORD`: es tu usuario de operador de plataforma.
3. Al arrancar, el servicio corre las migraciones solo. Con `SEED_DEMO=true` también crea una barbería demo.
4. Para probarlo, abre `https://<tu-servicio>.onrender.com/health`. Debe responder con `"ok": true`.

En el plan free, el servicio se duerme después de 15 min sin uso y la primera petición tarda unos 30–50 s. La base free de Render vence a los 30 días. Para producción, sube ambos a un plan pago.

## 2. APK

El workflow `Android APK` (`.github/workflows/android.yml`) compila el APK en cada push a `main` que toque `apps/mobile`. También se puede lanzar a mano desde **Actions → Android APK → Run workflow**.

- El APK sale en **Releases** (`apk-N`) y como artifact del run.
- URL del backend: si tu servicio no quedó en `https://nextchair-api.onrender.com`, crea la variable de repo `API_URL` (**Settings → Secrets and variables → Actions → Variables**) o pásala al lanzar el workflow.
- Igual se puede cambiar dentro de la app: en el login, toca **Servidor**.
- El APK está firmado con la debug key y es solo para pruebas. Para Play Store hace falta un keystore propio o EAS Build.

En el teléfono, descarga el `.apk` desde Releases y permite "instalar apps desconocidas".

## 3. Usuarios demo

Contraseña: `demo1234`. Se cambia con `DEMO_PASSWORD`.

| Rol | Correo |
|---|---|
| Dueño | dueno@demo.nextchair.app |
| Recepción | recepcion@demo.nextchair.app |
| Barbero | luis@demo.nextchair.app, andres@demo.nextchair.app, kevin@demo.nextchair.app |

También puedes registrar una barbería nueva desde la app. Arranca con 14 días de prueba del plan Pro.

## Desarrollo local

```bash
# API (necesita Postgres)
cd apps/api && npm ci
DATABASE_URL=postgres://postgres@localhost:5432/nextchair SEED_DEMO=true npm run start:dev
npm run test:e2e   # pruebas contra una base real

# App
cd apps/mobile && npm ci
EXPO_PUBLIC_API_URL=http://<tu-ip>:3000 npx expo start
```

## Qué incluye este MVP

- **Cola en vivo**: turnos con número del día, tiempo estimado, "Siguiente", pasar con un barbero, devolver, no vino, pausa.
- **Cobro**: método (Pago Móvil con referencia, Zelle, Binance, punto, efectivo $ o Bs), propina, monto en Bs a tasa BCV.
- **Clientes**: historial, VIP, notas, segmentos (frecuentes, por reactivar, nuevos, cumpleaños), WhatsApp con mensaje libre.
- **Caja del día**: por método, por barbero y por hora.
- **Mensajes internos**: chat de equipo y directo, avisos, y reportes de pago que el dueño confirma.
- **Equipo**: accesos por correo y rol. Planes Básico ($15, hasta 2 barberos) y Pro ($29).
- **Consola de plataforma**: lista de negocios, MRR, registro de pagos.

Fuera de este MVP:

- La actualización en vivo usa polling cada 5–8 s. Push notifications vendrá después.
- No hay WhatsApp Business API. Los mensajes abren WhatsApp con el texto listo.
- Faltan la pantalla TV y la consola web.
