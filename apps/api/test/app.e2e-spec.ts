import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { Pool } from 'pg';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres@127.0.0.1:5433/nextchair_test';
process.env.ADMIN_EMAIL = 'admin@nextchair.app';
process.env.ADMIN_PASSWORD = 'admin12345';
process.env.SEED_DEMO = 'true';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { createApp } = require('../src/main');

describe('Nextchair API (e2e)', () => {
  let app: INestApplication;
  let http: any;
  let owner: string, tid: string, ownerMember: string;

  beforeAll(async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    await pool.query('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
    await pool.end();
    app = await createApp();
    await app.init();
    http = app.getHttpServer();
  });
  afterAll(async () => app && (await app.close()));

  const auth = (tok: string) => ({ Authorization: `Bearer ${tok}` });

  it('health', async () => {
    await request(http).get('/health').expect(200);
  });

  it('registers a business and logs in', async () => {
    const r = await request(http).post('/auth/register').send({ businessName: 'Barbería Test', kind: 'barberia', ownerName: 'Ana', email: 'Ana@Test.com', password: 'secret123', staff: ['Luis', 'Pedro'], bcvRate: 935.48 }).expect(201);
    owner = r.body.token;
    tid = r.body.memberships[0].tenantId;
    ownerMember = r.body.memberships[0].memberId;
    expect(r.body.memberships[0].role).toBe('owner');
    expect(r.body.memberships[0].subscription.state).toBe('trial');
    await request(http).post('/auth/register').send({ businessName: 'Otra Barbería', ownerName: 'Ana', email: 'ana@test.com', password: 'secret123' }).expect(409);
    const l = await request(http).post('/auth/login').send({ email: 'ana@test.com', password: 'secret123' }).expect(200);
    expect(l.body.token).toBeTruthy();
    await request(http).post('/auth/login').send({ email: 'ana@test.com', password: 'nope' }).expect(401);
  });

  it('runs the queue: create, seat, finish with Bs rate', async () => {
    const svcs = (await request(http).get(`/t/${tid}/services`).set(auth(owner)).expect(200)).body;
    const bs = (await request(http).get(`/t/${tid}/barbers`).set(auth(owner)).expect(200)).body;
    expect(svcs.length).toBe(5); expect(bs.length).toBe(2);
    const t1 = (await request(http).post(`/t/${tid}/queue`).set(auth(owner)).send({ name: 'Carlos', phone: '0414-1112233', serviceId: svcs[1].id }).expect(201)).body;
    const t2 = (await request(http).post(`/t/${tid}/queue`).set(auth(owner)).send({ name: 'José', serviceId: svcs[0].id, preferredBarberId: bs[1].id }).expect(201)).body;
    expect([t1.number, t2.number]).toEqual([1, 2]);
    // same phone again -> duplicate
    await request(http).post(`/t/${tid}/queue`).set(auth(owner)).send({ name: 'Carlos', phone: '04141112233', serviceId: svcs[1].id }).expect(409);
    let q = (await request(http).get(`/t/${tid}/queue`).set(auth(owner)).expect(200)).body;
    expect(q.tickets.filter((x: any) => x.status === 'wait').length).toBe(2);
    expect(q.tickets[0].etaMin).toBe(0);
    await request(http).post(`/t/${tid}/queue/${t1.id}/seat`).set(auth(owner)).send({ barberId: bs[0].id }).expect(200);
    await request(http).post(`/t/${tid}/queue/${t2.id}/seat`).set(auth(owner)).send({ barberId: bs[0].id }).expect(409); // busy
    const fin = (await request(http).post(`/t/${tid}/queue/${t1.id}/finish`).set(auth(owner)).send({ priceUsd: 8, tipUsd: 1, method: 'Pago Móvil', ref: 'ref 4821', note: 'Degradado bajo' }).expect(200)).body;
    expect(fin.visit.ref).toBe('4821');
    expect(fin.visit.bcvRate).toBe(935.48);
    const c = (await request(http).get(`/t/${tid}/clients/${t1.clientId}`).set(auth(owner)).expect(200)).body;
    expect(c.visits).toBe(1); expect(c.spentUsd).toBe(8); expect(c.notes).toBe('Degradado bajo'); expect(c.history.length).toBe(1);
    const cash = (await request(http).get(`/t/${tid}/cash`).set(auth(owner)).expect(200)).body;
    expect(cash.revenueUsd).toBe(8); expect(cash.tipsUsd).toBe(1); expect(cash.totalBs).toBeCloseTo(9 * 935.48, 2);
    await request(http).post(`/t/${tid}/queue/${t2.id}/noshow`).set(auth(owner)).expect(200);
  });

  it('staff roles, messages and payment confirmation', async () => {
    const bs = (await request(http).get(`/t/${tid}/barbers`).set(auth(owner))).body;
    const st = (await request(http).post(`/t/${tid}/staff`).set(auth(owner)).send({ name: 'Luis', email: 'luis@test.com', password: 'luis1234', role: 'barber', barberId: bs[0].id }).expect(201)).body;
    const luis = (await request(http).post('/auth/login').send({ email: 'luis@test.com', password: 'luis1234' }).expect(200)).body.token;
    await request(http).get(`/t/${tid}/cash`).set(auth(luis)).expect(403);
    await request(http).post(`/t/${tid}/barbers`).set(auth(luis)).send({ name: 'Z' }).expect(403);
    const svcs = (await request(http).get(`/t/${tid}/services`).set(auth(luis))).body;
    const tk = (await request(http).post(`/t/${tid}/queue`).set(auth(luis)).send({ name: 'Mario', serviceId: svcs[0].id }).expect(201)).body;
    await request(http).post(`/t/${tid}/queue/${tk.id}/seat`).set(auth(luis)).send({ barberId: bs[1].id }).expect(403);
    await request(http).post(`/t/${tid}/queue/${tk.id}/seat`).set(auth(luis)).send({ barberId: bs[0].id }).expect(200);
    const pago = (await request(http).post(`/t/${tid}/messages`).set(auth(luis)).send({ to: ownerMember, kind: 'pago', amountUsd: 10, method: 'Pago Móvil', ref: '5521', clientName: 'Mario', text: 'A mi cuenta' }).expect(201)).body;
    await request(http).post(`/t/${tid}/messages`).set(auth(owner)).send({ to: 'all', kind: 'aviso', text: 'Hoy cerramos a las 7' }).expect(201);
    await request(http).post(`/t/${tid}/messages/${pago.id}/confirm`).set(auth(luis)).expect(403);
    const conf = (await request(http).post(`/t/${tid}/messages/${pago.id}/confirm`).set(auth(owner)).expect(200)).body;
    expect(conf.status).toBe('confirmado');
    const lm = (await request(http).get(`/t/${tid}/messages`).set(auth(luis)).expect(200)).body;
    expect(lm.length).toBe(2);
    const staff = (await request(http).get(`/t/${tid}/staff`).set(auth(luis)).expect(200)).body;
    expect(staff.find((x: any) => x.memberId === st.memberId).email).toBeUndefined();
  });

  it('isolates tenants', async () => {
    const other = (await request(http).post('/auth/register').send({ businessName: 'Otra', ownerName: 'Bea', email: 'bea@test.com', password: 'secret123' }).expect(201)).body.token;
    await request(http).get(`/t/${tid}/queue`).set(auth(other)).expect(403);
    await request(http).get(`/t/${tid}/clients`).set(auth(other)).expect(403);
    await request(http).get('/admin/tenants').set(auth(other)).expect(403);
  });

  it('plan limits and platform admin payments', async () => {
    await request(http).post(`/t/${tid}/plan`).set(auth(owner)).send({ plan: 'basico' }).expect(201);
    await request(http).post(`/t/${tid}/barbers`).set(auth(owner)).send({ name: 'Tercero' }).expect(400);
    const admin = (await request(http).post('/auth/login').send({ email: 'admin@nextchair.app', password: 'admin12345' }).expect(200)).body.token;
    const list = (await request(http).get('/admin/tenants').set(auth(admin)).expect(200)).body;
    expect(list.summary.tenants).toBe(3); // demo + test + otra
    const paid = (await request(http).post(`/admin/tenants/${tid}/payments`).set(auth(admin)).send({ months: 1, method: 'Zelle' }).expect(201)).body;
    expect(paid.subscription.state).toBe('active');
  });

  it('seeded demo logins work', async () => {
    const r = (await request(http).post('/auth/login').send({ email: 'luis@demo.nextchair.app', password: 'demo1234' }).expect(200)).body;
    expect(r.memberships[0].role).toBe('barber');
    const q = (await request(http).get(`/t/${r.memberships[0].tenantId}/queue`).set(auth(r.token)).expect(200)).body;
    expect(q.tickets.length).toBe(5);
  });
});
