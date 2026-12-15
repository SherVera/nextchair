import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { and, asc, count, eq } from 'drizzle-orm';
import { CurrentMember, CurrentTenant, JwtGuard, Member, Roles, TenantCtx, TenantGuard } from '../auth/guards';
import { PLANS, PlanKey, subscriptionState } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { barbers, services, tenants } from '../db/schema';
import { BarberCreateDto, BarberPatchDto, PlanDto, ServiceDto, ServicePatchDto, TenantPatchDto } from './dto';

const activeBarbers = (db: Db, tid: string) =>
  db.select({ n: count() }).from(barbers).where(and(eq(barbers.tenantId, tid), eq(barbers.active, true)));

@Controller('t/:tid')
@UseGuards(JwtGuard, TenantGuard)
export class SettingsController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get()
  async get(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member) {
    const [full] = await this.db.select().from(tenants).where(eq(tenants.id, t.id));
    const plan = PLANS[(full.plan as PlanKey) in PLANS ? (full.plan as PlanKey) : 'basico'];
    return { tenant: full, plan: { key: full.plan, ...plan }, subscription: subscriptionState(full), me: m };
  }

  @Patch()
  @Roles('owner')
  async patch(@CurrentTenant() t: TenantCtx, @Body() dto: TenantPatchDto) {
    const set: Partial<typeof tenants.$inferInsert> = {};
    if (dto.name !== undefined) set.name = dto.name.trim();
    if (dto.city !== undefined) set.city = dto.city.trim();
    if (dto.color !== undefined) set.color = dto.color;
    if (dto.bcvRate !== undefined) { set.bcvRate = dto.bcvRate; set.bcvAt = dto.bcvRate ? new Date() : null; }
    const [row] = await this.db.update(tenants).set(set).where(eq(tenants.id, t.id)).returning();
    return row;
  }

  @Post('plan')
  @Roles('owner')
  async plan(@CurrentTenant() t: TenantCtx, @Body() dto: PlanDto) {
    if (dto.plan === 'basico') {
      const [{ n }] = await activeBarbers(this.db, t.id);
      if (n > PLANS.basico.maxBarbers) throw new BadRequestException(`El plan Básico permite ${PLANS.basico.maxBarbers}; quita ${n - PLANS.basico.maxBarbers} primero`);
    }
    const [row] = await this.db.update(tenants).set({ plan: dto.plan }).where(eq(tenants.id, t.id)).returning();
    return row;
  }

  /* ---------- barbers ---------- */
  @Get('barbers')
  listBarbers(@CurrentTenant() t: TenantCtx) {
    return this.db.select().from(barbers).where(and(eq(barbers.tenantId, t.id), eq(barbers.active, true))).orderBy(asc(barbers.sortOrder), asc(barbers.createdAt));
  }

  @Post('barbers')
  @Roles('owner')
  async addBarber(@CurrentTenant() t: TenantCtx, @Body() dto: BarberCreateDto) {
    const [{ n }] = await activeBarbers(this.db, t.id);
    const plan = PLANS[(t.plan as PlanKey) in PLANS ? (t.plan as PlanKey) : 'basico'];
    if (n >= plan.maxBarbers) throw new BadRequestException(`Tu plan ${plan.name} permite ${plan.maxBarbers}. Pásate a Pro para agregar más.`);
    const [row] = await this.db.insert(barbers).values({ tenantId: t.id, name: dto.name.trim(), sortOrder: n }).returning();
    return row;
  }

  @Patch('barbers/:id')
  async patchBarber(@CurrentTenant() t: TenantCtx, @CurrentMember() m: Member, @Param('id', ParseUUIDPipe) id: string, @Body() dto: BarberPatchDto) {
    const onlyPause = dto.name === undefined && dto.sortOrder === undefined;
    const allowed = m.role === 'owner' || (onlyPause && (m.role === 'recep' || m.barberId === id));
    if (!allowed) throw new BadRequestException('Tu rol no permite este cambio');
    const [row] = await this.db.update(barbers).set({ ...(dto.name !== undefined && { name: dto.name.trim() }), ...(dto.paused !== undefined && { paused: dto.paused }), ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }) })
      .where(and(eq(barbers.id, id), eq(barbers.tenantId, t.id))).returning();
    if (!row) throw new BadRequestException('No existe');
    return row;
  }

  @Delete('barbers/:id')
  @Roles('owner')
  async delBarber(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.update(barbers).set({ active: false }).where(and(eq(barbers.id, id), eq(barbers.tenantId, t.id)));
    return { ok: true };
  }

  /* ---------- services ---------- */
  @Get('services')
  listServices(@CurrentTenant() t: TenantCtx) {
    return this.db.select().from(services).where(and(eq(services.tenantId, t.id), eq(services.active, true))).orderBy(asc(services.createdAt));
  }

  @Post('services')
  @Roles('owner')
  async addService(@CurrentTenant() t: TenantCtx, @Body() dto: ServiceDto) {
    const [row] = await this.db.insert(services).values({ tenantId: t.id, name: dto.name.trim(), minutes: dto.minutes, priceUsd: dto.priceUsd }).returning();
    return row;
  }

  @Patch('services/:id')
  @Roles('owner')
  async patchService(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ServicePatchDto) {
    const [row] = await this.db.update(services).set({ ...(dto.name !== undefined && { name: dto.name.trim() }), ...(dto.minutes !== undefined && { minutes: dto.minutes }), ...(dto.priceUsd !== undefined && { priceUsd: dto.priceUsd }) })
      .where(and(eq(services.id, id), eq(services.tenantId, t.id))).returning();
    if (!row) throw new BadRequestException('No existe');
    return row;
  }

  @Delete('services/:id')
  @Roles('owner')
  async delService(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.update(services).set({ active: false }).where(and(eq(services.id, id), eq(services.tenantId, t.id)));
    return { ok: true };
  }
}
