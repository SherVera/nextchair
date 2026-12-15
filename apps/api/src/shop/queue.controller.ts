import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { and, asc, desc, eq, inArray, max, sql } from 'drizzle-orm';
import { CurrentMember, CurrentTenant, JwtGuard, Member, TenantCtx, TenantGuard } from '../auth/guards';
import { dayIn, normPhone, round2 } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { barbers, clients, services, tickets, visits } from '../db/schema';
import { FinishDto, SeatDto, TicketCreateDto } from './dto';

type Ticket = typeof tickets.$inferSelect;
const MIN = 60000;

/** Same estimate the prototype used: each waiting ticket goes to the first barber who frees up (or the one they asked for). */
export function estimate(list: Ticket[], bs: { id: string; paused: boolean }[], svcMin: Map<string, number>, now = Date.now()) {
  const free = new Map<string, number>();
  for (const b of bs) {
    if (b.paused) continue;
    const c = list.find((t) => t.status === 'chair' && t.barberId === b.id);
    free.set(b.id, c ? Math.max(now, (c.calledAt?.getTime() || now) + (svcMin.get(c.serviceId || '') || 30) * MIN) : now);
  }
  const eta = new Map<string, { at: number; barberId: string } | null>();
  const waiting = list.filter((t) => t.status === 'wait').sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());
  for (const t of waiting) {
    let bid = t.preferredBarberId && free.has(t.preferredBarberId) ? t.preferredBarberId : null;
    if (!bid) for (const [k, v] of free) if (bid === null || v < (free.get(bid) as number)) bid = k;
    if (!bid) { eta.set(t.id, null); continue; }
    eta.set(t.id, { at: free.get(bid) as number, barberId: bid });
    free.set(bid, (free.get(bid) as number) + (svcMin.get(t.serviceId || '') || 30) * MIN);
  }
  const vals = [...free.values()];
  return { eta, newAt: vals.length ? Math.min(...vals) : null, waiting };
}

@Controller('t/:tid/queue')
@UseGuards(JwtGuard, TenantGuard)
export class QueueController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get()
  async today(@CurrentTenant() t: TenantCtx) {
    const day = dayIn(t.timezone);
    const [list, bs, svcs] = await Promise.all([
      this.db.select().from(tickets).where(and(eq(tickets.tenantId, t.id), eq(tickets.day, day))).orderBy(asc(tickets.joinedAt)),
      this.db.select().from(barbers).where(and(eq(barbers.tenantId, t.id), eq(barbers.active, true))).orderBy(asc(barbers.sortOrder), asc(barbers.createdAt)),
      this.db.select().from(services).where(eq(services.tenantId, t.id)),
    ]);
    const svcMin = new Map(svcs.map((s) => [s.id, s.minutes]));
    const now = Date.now();
    const { eta, newAt, waiting } = estimate(list, bs, svcMin, now);
    const clientIds = [...new Set(list.map((x) => x.clientId).filter(Boolean))] as string[];
    const cl = clientIds.length ? await this.db.select({ id: clients.id, vip: clients.vip, notes: clients.notes, visits: clients.visits }).from(clients).where(and(eq(clients.tenantId, t.id), inArray(clients.id, clientIds))) : [];
    const cmap = new Map(cl.map((c) => [c.id, c]));
    const pos = new Map(waiting.map((w, i) => [w.id, i]));
    return {
      day,
      serverTime: now,
      newEtaMin: newAt === null ? null : Math.max(0, Math.round((newAt - now) / MIN)),
      barbers: bs.map((b) => ({ ...b, ticket: list.find((x) => x.status === 'chair' && x.barberId === b.id) || null })),
      tickets: list.map((x) => {
        const e = eta.get(x.id);
        const c = x.clientId ? cmap.get(x.clientId) : undefined;
        return { ...x, position: pos.has(x.id) ? pos.get(x.id) : null, etaMin: e ? Math.max(0, Math.round((e.at - now) / MIN)) : null, etaBarberId: e ? e.barberId : null, client: c || null };
      }),
    };
  }

  @Post()
  async create(@CurrentTenant() t: TenantCtx, @Body() dto: TicketCreateDto) {
    const day = dayIn(t.timezone);
    const [svc] = await this.db.select().from(services).where(and(eq(services.id, dto.serviceId), eq(services.tenantId, t.id)));
    if (!svc) throw new BadRequestException('Servicio no válido');
    if (dto.preferredBarberId) {
      const [b] = await this.db.select({ id: barbers.id }).from(barbers).where(and(eq(barbers.id, dto.preferredBarberId), eq(barbers.tenantId, t.id), eq(barbers.active, true)));
      if (!b) throw new BadRequestException('Profesional no válido');
    }
    const phone = (dto.phone || '').trim();
    const pn = normPhone(phone);
    let clientId: string | null = null;
    if (dto.clientId) {
      const [c] = await this.db.select({ id: clients.id }).from(clients).where(and(eq(clients.id, dto.clientId), eq(clients.tenantId, t.id)));
      if (c) clientId = c.id;
    }
    if (!clientId && pn) {
      const [c] = await this.db.select({ id: clients.id }).from(clients).where(and(eq(clients.tenantId, t.id), eq(clients.phoneNorm, pn))).limit(1);
      if (c) clientId = c.id;
    }
    if (clientId) {
      const [dup] = await this.db.select({ n: tickets.number }).from(tickets)
        .where(and(eq(tickets.tenantId, t.id), eq(tickets.day, day), eq(tickets.clientId, clientId), inArray(tickets.status, ['wait', 'chair'])));
      if (dup) throw new ConflictException(`Ya está en la cola con el turno #${dup.n}`);
      if (phone) await this.db.update(clients).set({ phone, phoneNorm: pn }).where(and(eq(clients.id, clientId), eq(clients.tenantId, t.id), eq(clients.phoneNorm, '')));
    } else {
      const [c] = await this.db.insert(clients).values({ tenantId: t.id, name: dto.name.trim(), phone, phoneNorm: pn }).returning({ id: clients.id });
      clientId = c.id;
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const [{ m }] = await this.db.select({ m: max(tickets.number) }).from(tickets).where(and(eq(tickets.tenantId, t.id), eq(tickets.day, day)));
        const [row] = await this.db.insert(tickets).values({
          tenantId: t.id, day, number: (m || 0) + 1, clientId, name: dto.name.trim(), phone, serviceId: svc.id, preferredBarberId: dto.preferredBarberId || null,
        }).returning();
        return row;
      } catch (e: any) {
        if (e?.code !== '23505') throw e; // unique violation: someone took the number, retry
      }
    }
    throw new ConflictException('Intenta de nuevo');
  }

  private async load(t: TenantCtx, id: string) {
    const [row] = await this.db.select().from(tickets).where(and(eq(tickets.id, id), eq(tickets.tenantId, t.id)));
    if (!row) throw new NotFoundException('Turno no encontrado');
    return row;
  }

  @Post(':id/seat')
  @HttpCode(200)
  async seat(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SeatDto) {
    if (m.role === 'barber' && m.barberId !== dto.barberId) throw new ForbiddenException('Solo puedes atender en tu puesto');
    const tk = await this.load(t, id);
    if (tk.status !== 'wait') throw new ConflictException('Ese turno ya no está en espera');
    const [b] = await this.db.select().from(barbers).where(and(eq(barbers.id, dto.barberId), eq(barbers.tenantId, t.id), eq(barbers.active, true)));
    if (!b) throw new BadRequestException('Profesional no válido');
    if (b.paused) throw new ConflictException(`${b.name} está en pausa`);
    const [busy] = await this.db.select({ id: tickets.id }).from(tickets).where(and(eq(tickets.tenantId, t.id), eq(tickets.day, tk.day), eq(tickets.status, 'chair'), eq(tickets.barberId, b.id)));
    if (busy) throw new ConflictException(`${b.name} ya está atendiendo a alguien`);
    const [row] = await this.db.update(tickets).set({ status: 'chair', barberId: b.id, calledAt: new Date() })
      .where(and(eq(tickets.id, id), eq(tickets.tenantId, t.id), eq(tickets.status, 'wait'))).returning();
    if (!row) throw new ConflictException('Ese turno ya no está en espera');
    return row;
  }

  @Post(':id/back')
  @HttpCode(200)
  async back(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member, @Param('id', ParseUUIDPipe) id: string) {
    const tk = await this.load(t, id);
    if (m.role === 'barber' && tk.barberId !== m.barberId) throw new ForbiddenException('No es tu cliente');
    if (tk.status !== 'chair') throw new ConflictException('Ese turno no está siendo atendido');
    const [row] = await this.db.update(tickets).set({ status: 'wait', barberId: null, calledAt: null }).where(and(eq(tickets.id, id), eq(tickets.tenantId, t.id))).returning();
    return row;
  }

  @Post(':id/noshow')
  @HttpCode(200)
  async noshow(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member, @Param('id', ParseUUIDPipe) id: string) {
    if (m.role === 'barber') throw new ForbiddenException('Lo marca recepción o el dueño');
    const tk = await this.load(t, id);
    if (tk.status !== 'wait') throw new ConflictException('Ese turno ya no está en espera');
    const [row] = await this.db.update(tickets).set({ status: 'noshow', doneAt: new Date() }).where(and(eq(tickets.id, id), eq(tickets.tenantId, t.id))).returning();
    if (tk.clientId) await this.db.update(clients).set({ noShows: sql`${clients.noShows} + 1` }).where(and(eq(clients.id, tk.clientId), eq(clients.tenantId, t.id)));
    return row;
  }

  @Post(':id/finish')
  @HttpCode(200)
  async finish(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member, @Param('id', ParseUUIDPipe) id: string, @Body() dto: FinishDto) {
    const tk = await this.load(t, id);
    if (m.role === 'barber' && tk.barberId !== m.barberId) throw new ForbiddenException('No es tu cliente');
    if (tk.status !== 'chair') throw new ConflictException('Ese turno no está siendo atendido');
    const sid = dto.serviceId || tk.serviceId;
    const [svc] = sid ? await this.db.select().from(services).where(and(eq(services.id, sid), eq(services.tenantId, t.id))) : [];
    const now = new Date();
    const price = round2(dto.priceUsd), tip = round2(dto.tipUsd || 0);
    const ref = dto.method === 'Pago Móvil' ? String(dto.ref || '').replace(/\D/g, '').slice(-12) : '';
    return this.db.transaction(async (tx) => {
      const [done] = await tx.update(tickets).set({ status: 'done', doneAt: now, serviceId: svc?.id || tk.serviceId })
        .where(and(eq(tickets.id, id), eq(tickets.tenantId, t.id), eq(tickets.status, 'chair'))).returning();
      if (!done) throw new ConflictException('Ese turno ya se cerró');
      const [visit] = await tx.insert(visits).values({
        tenantId: t.id, ticketId: tk.id, clientId: tk.clientId, clientName: tk.name, barberId: tk.barberId, serviceId: svc?.id || null,
        serviceName: svc?.name || 'Servicio', priceUsd: price, tipUsd: tip, method: dto.method, ref, bcvRate: t.bcvRate || 0,
        waitMin: tk.calledAt ? Math.max(0, Math.round((tk.calledAt.getTime() - tk.joinedAt.getTime()) / MIN)) : 0,
        durMin: tk.calledAt ? Math.max(0, Math.round((now.getTime() - tk.calledAt.getTime()) / MIN)) : 0,
        day: tk.day, at: now,
      }).returning();
      if (tk.clientId) {
        const fav = await tx.select({ b: visits.barberId, n: sql<number>`count(*)::int` }).from(visits)
          .where(and(eq(visits.tenantId, t.id), eq(visits.clientId, tk.clientId))).groupBy(visits.barberId).orderBy(desc(sql`count(*)`)).limit(1);
        await tx.update(clients).set({
          visits: sql`${clients.visits} + 1`, spentUsd: sql`round((${clients.spentUsd} + ${price})::numeric, 2)::float8`, lastVisitAt: now,
          favBarberId: fav[0]?.b || tk.barberId, ...(dto.note !== undefined && { notes: dto.note.trim() }),
        }).where(and(eq(clients.id, tk.clientId), eq(clients.tenantId, t.id)));
      }
      return { ticket: done, visit };
    });
  }
}
