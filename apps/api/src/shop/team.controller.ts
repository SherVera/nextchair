import { BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { and, asc, count, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { CurrentMember, CurrentTenant, JwtGuard, Member, Roles, TenantCtx, TenantGuard } from '../auth/guards';
import { dayIn, PLANS, PlanKey, round2 } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { barbers, memberships, messages, tickets, users, visits } from '../db/schema';
import { MessageDto, StaffDto } from './dto';

@Controller('t/:tid')
@UseGuards(JwtGuard, TenantGuard)
export class TeamController {
  constructor(@InjectDb() private readonly db: Db) {}

  /* ---------- staff ---------- */
  @Get('staff')
  async staff(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member) {
    const rows = await this.db.select({ memberId: memberships.id, role: memberships.role, barberId: memberships.barberId, name: users.name, email: users.email })
      .from(memberships).innerJoin(users, eq(users.id, memberships.userId)).where(eq(memberships.tenantId, t.id)).orderBy(asc(memberships.createdAt));
    return rows.map((r) => (me.role === 'owner' ? r : { ...r, email: undefined }));
  }

  @Post('staff')
  @Roles('owner')
  async addStaff(@CurrentTenant() t: TenantCtx, @Body() dto: StaffDto) {
    const email = dto.email.trim().toLowerCase();
    let barberId: string | null = null;
    if (dto.role === 'barber') {
      if (dto.barberId) {
        const [b] = await this.db.select({ id: barbers.id }).from(barbers).where(and(eq(barbers.id, dto.barberId), eq(barbers.tenantId, t.id), eq(barbers.active, true)));
        if (!b) throw new BadRequestException('Profesional no válido');
        barberId = b.id;
      } else {
        const [{ n }] = await this.db.select({ n: count() }).from(barbers).where(and(eq(barbers.tenantId, t.id), eq(barbers.active, true)));
        const plan = PLANS[(t.plan as PlanKey) in PLANS ? (t.plan as PlanKey) : 'basico'];
        if (n >= plan.maxBarbers) throw new BadRequestException(`Tu plan ${plan.name} permite ${plan.maxBarbers}. Pásate a Pro para agregar más.`);
        const [b] = await this.db.insert(barbers).values({ tenantId: t.id, name: dto.name.trim(), sortOrder: n }).returning();
        barberId = b.id;
      }
    }
    let [u] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!u) {
      if (!dto.password) throw new BadRequestException('Ponle una contraseña de al menos 6 caracteres');
      [u] = await this.db.insert(users).values({ email, name: dto.name.trim(), passwordHash: await bcrypt.hash(dto.password, 10) }).returning();
    }
    const [already] = await this.db.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.tenantId, t.id), eq(memberships.userId, u.id)));
    if (already) throw new ConflictException('Esa persona ya está en tu equipo');
    const [m] = await this.db.insert(memberships).values({ tenantId: t.id, userId: u.id, role: dto.role, barberId }).returning();
    return { memberId: m.id, role: m.role, barberId, name: u.name, email: u.email };
  }

  @Delete('staff/:mid')
  @Roles('owner')
  async removeStaff(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member, @Param('mid', ParseUUIDPipe) mid: string) {
    if (mid === me.id) throw new BadRequestException('No puedes quitarte a ti mismo');
    await this.db.delete(memberships).where(and(eq(memberships.id, mid), eq(memberships.tenantId, t.id)));
    return { ok: true };
  }

  /* ---------- messages ---------- */
  @Get('messages')
  list(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member) {
    return this.db.select().from(messages)
      .where(and(eq(messages.tenantId, t.id), or(isNull(messages.toMemberId), eq(messages.toMemberId, me.id), eq(messages.fromMemberId, me.id))))
      .orderBy(desc(messages.createdAt)).limit(200);
  }

  @Post('messages')
  async send(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member, @Body() dto: MessageDto) {
    let to: string | null = null;
    if (dto.to !== 'all') {
      const [m] = await this.db.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.id, dto.to), eq(memberships.tenantId, t.id)));
      if (!m) throw new BadRequestException('Destinatario no válido');
      to = m.id;
    }
    const text = (dto.text || '').trim();
    if (dto.kind === 'pago') {
      if (!dto.amountUsd) throw new BadRequestException('Indica el monto del pago');
    } else if (!text) throw new BadRequestException('El mensaje está vacío');
    const [row] = await this.db.insert(messages).values({
      tenantId: t.id, fromMemberId: me.id, toMemberId: to, kind: dto.kind, text,
      ...(dto.kind === 'pago' && {
        amountUsd: round2(dto.amountUsd || 0), method: dto.method || 'Pago Móvil', ref: String(dto.ref || '').replace(/\D/g, '').slice(-12),
        clientName: (dto.clientName || '').trim(), status: 'pendiente', bcvRate: t.bcvRate || 0,
      }),
    }).returning();
    return row;
  }

  @Post('messages/:id/confirm')
  @HttpCode(200)
  @Roles('owner')
  async confirm(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member, @Param('id', ParseUUIDPipe) id: string) {
    const [row] = await this.db.update(messages).set({ status: 'confirmado', confirmedAt: new Date(), confirmedBy: me.id })
      .where(and(eq(messages.id, id), eq(messages.tenantId, t.id), eq(messages.kind, 'pago'))).returning();
    if (!row) throw new NotFoundException('Pago no encontrado');
    return row;
  }

  /* ---------- cash of the day ---------- */
  @Get('cash')
  async cash(@CurrentTenant() t: TenantCtx, @CurrentMember() me: Member, @Query('day') dayQ?: string) {
    if (me.role === 'barber') throw new ForbiddenException('La caja la ve el dueño o recepción');
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(dayQ || '')) ? String(dayQ) : dayIn(t.timezone);
    const [vs, tq, bs, pays] = await Promise.all([
      this.db.select().from(visits).where(and(eq(visits.tenantId, t.id), eq(visits.day, day))).orderBy(desc(visits.at)),
      this.db.select({ status: tickets.status, joinedAt: tickets.joinedAt }).from(tickets).where(and(eq(tickets.tenantId, t.id), eq(tickets.day, day))),
      this.db.select().from(barbers).where(and(eq(barbers.tenantId, t.id), eq(barbers.active, true))).orderBy(asc(barbers.sortOrder)),
      this.db.select().from(messages).where(and(eq(messages.tenantId, t.id), eq(messages.kind, 'pago'), sql`(${messages.createdAt} at time zone ${t.timezone})::date = ${day}::date`)),
    ]);
    const sum = (a: { priceUsd: number; tipUsd: number }[], k: 'priceUsd' | 'tipUsd') => round2(a.reduce((s, v) => s + (v[k] || 0), 0));
    const byMethod: Record<string, number> = {};
    for (const v of vs) byMethod[v.method] = round2((byMethod[v.method] || 0) + v.priceUsd + v.tipUsd);
    const hourFmt = new Intl.DateTimeFormat('en-US', { timeZone: t.timezone, hour: 'numeric', hourCycle: 'h23' });
    const byHour: Record<number, number> = {};
    for (const x of tq) { const h = Number(hourFmt.format(x.joinedAt)); byHour[h] = (byHour[h] || 0) + 1; }
    const bsRate = (v: { bcvRate: number }) => v.bcvRate || t.bcvRate || 0;
    return {
      day,
      bcvRate: t.bcvRate,
      revenueUsd: sum(vs, 'priceUsd'),
      tipsUsd: sum(vs, 'tipUsd'),
      totalBs: round2(vs.reduce((s, v) => s + (v.priceUsd + v.tipUsd) * bsRate(v), 0)),
      services: vs.length,
      avgWaitMin: vs.length ? Math.round(vs.reduce((s, v) => s + v.waitMin, 0) / vs.length) : 0,
      noShows: tq.filter((x) => x.status === 'noshow').length,
      byMethod,
      pagoMovil: { count: vs.filter((v) => v.method === 'Pago Móvil').length, withRef: vs.filter((v) => v.method === 'Pago Móvil' && v.ref).length },
      byBarber: bs.map((b) => {
        const bv = vs.filter((v) => v.barberId === b.id);
        return { barberId: b.id, name: b.name, services: bv.length, revenueUsd: sum(bv, 'priceUsd'), avgDurMin: bv.length ? Math.round(bv.reduce((s, v) => s + v.durMin, 0) / bv.length) : null };
      }),
      byHour,
      last: vs.slice(0, 10),
      reportedPayments: { count: pays.length, amountUsd: round2(pays.reduce((s, m) => s + (m.amountUsd || 0), 0)), pending: pays.filter((m) => m.status !== 'confirmado').length },
    };
  }
}
