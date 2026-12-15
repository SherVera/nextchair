import * as bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { dayIn, KIND_DEFAULTS, normPhone } from '../common/util';
import * as s from './schema';

/**
 * Boot-time seed, idempotent:
 * - ADMIN_EMAIL + ADMIN_PASSWORD: creates/updates the Nextchair platform admin.
 * - SEED_DEMO=true: creates the demo shop "Barbería La Esquina" with one login per role
 *   (password DEMO_PASSWORD, default demo1234) the first time only.
 */
export async function seed(pool: Pool, log: (m: string) => void = console.log) {
  const db = drizzle(pool, { schema: s });
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (adminEmail && process.env.ADMIN_PASSWORD) {
    const [u] = await db.select().from(s.users).where(eq(s.users.email, adminEmail));
    if (!u) {
      await db.insert(s.users).values({ email: adminEmail, name: 'Equipo Nextchair', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10), isPlatformAdmin: true });
      log(`Admin de plataforma creado: ${adminEmail}`);
    } else if (!u.isPlatformAdmin) {
      await db.update(s.users).set({ isPlatformAdmin: true }).where(eq(s.users.id, u.id));
    }
  }
  if (process.env.SEED_DEMO !== 'true') return;
  const ownerEmail = 'dueno@demo.nextchair.app';
  const [exists] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, ownerEmail));
  if (exists) return;
  const pass = await bcrypt.hash(process.env.DEMO_PASSWORD || 'demo1234', 10);
  await db.transaction(async (tx) => {
    const [t] = await tx.insert(s.tenants).values({
      name: 'Barbería La Esquina', kind: 'barberia', city: 'Caracas', ownerName: 'Germán', plan: 'pro', status: 'trial',
      trialEndsAt: new Date(Date.now() + 14 * 86400000), bcvRate: 935.48, bcvAt: new Date(),
    }).returning();
    const bs = await tx.insert(s.barbers).values(['Luis', 'Andrés', 'Kevin'].map((name, i) => ({ tenantId: t.id, name, sortOrder: i }))).returning();
    const svs = await tx.insert(s.services).values(KIND_DEFAULTS.barberia.services.map(([name, minutes, priceUsd]) => ({ tenantId: t.id, name, minutes, priceUsd }))).returning();
    const people: [string, string, 'owner' | 'recep' | 'barber', string | null][] = [
      ['Germán', ownerEmail, 'owner', null],
      ['Recepción', 'recepcion@demo.nextchair.app', 'recep', null],
      ['Luis', 'luis@demo.nextchair.app', 'barber', bs[0].id],
      ['Andrés', 'andres@demo.nextchair.app', 'barber', bs[1].id],
      ['Kevin', 'kevin@demo.nextchair.app', 'barber', bs[2].id],
    ];
    for (const [name, email, role, barberId] of people) {
      const [u] = await tx.insert(s.users).values({ email, name, passwordHash: pass }).returning();
      await tx.insert(s.memberships).values({ tenantId: t.id, userId: u.id, role, barberId });
    }
    const now = Date.now(), day = dayIn('America/Caracas');
    const cs = await tx.insert(s.clients).values([
      ['Carlos Méndez', '0414-5551234', 14, 3, true, 'Degradado bajo #1, sin máquina en la nuca'],
      ['José Rivas', '0424-5559876', 6, 9, false, 'Barba perfilada con navaja'],
      ['Miguel Ángel Pérez', '0412-5554567', 3, 41, false, ''],
      ['Ricardo Salas', '0424-5557777', 5, 52, false, 'Siempre pide perfilado de cejas'],
      ['Kevin Torres', '0414-5550000', 2, 35, false, ''],
    ].map(([name, phone, visits, ago, vip, notes]) => ({
      tenantId: t.id, name: name as string, phone: phone as string, phoneNorm: normPhone(phone as string), visits: visits as number,
      spentUsd: (visits as number) * 7, lastVisitAt: new Date(now - (ago as number) * 86400000), vip: vip as boolean, notes: notes as string, favBarberId: bs[0].id,
    }))).returning();
    await tx.insert(s.tickets).values([
      { n: 1, c: 1, sv: 2, st: 'chair', b: 1, j: 26, k: 9 },
      { n: 2, c: 2, sv: 0, st: 'wait', b: -1, j: 14, k: 0 },
      { n: 3, c: 3, sv: 4, st: 'wait', b: -1, j: 9, k: 0 },
      { n: 4, c: 4, sv: 0, st: 'wait', b: 1, j: 5, k: 0 },
      { n: 5, c: 0, sv: 1, st: 'wait', b: 0, j: 2, k: 0 },
    ].map((x) => ({
      tenantId: t.id, day, number: x.n, clientId: cs[x.c].id, name: cs[x.c].name, phone: cs[x.c].phone, serviceId: svs[x.sv].id,
      preferredBarberId: x.st === 'wait' && x.b >= 0 ? bs[x.b].id : null, status: x.st, barberId: x.st === 'chair' ? bs[x.b].id : null,
      joinedAt: new Date(now - x.j * 60000), calledAt: x.k ? new Date(now - x.k * 60000) : null,
    })));
  });
  log('Negocio demo creado: dueno@demo.nextchair.app (y recepcion@, luis@, andres@, kevin@) con la contraseña de DEMO_PASSWORD');
}
