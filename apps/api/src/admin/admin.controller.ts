import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { desc, eq, sql } from 'drizzle-orm';
import { AdminGuard, AuthUser, CurrentUser, JwtGuard } from '../auth/guards';
import { dayIn, PLANS, PlanKey, subscriptionState } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { clients, subscriptionPayments, tenants, tickets } from '../db/schema';
import { PaymentDto } from '../shop/dto';

/** Console for the Nextchair operator (users with is_platform_admin). */
@Controller('admin')
@UseGuards(JwtGuard, AdminGuard)
export class AdminController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get('tenants')
  async tenants() {
    const today = dayIn('America/Caracas');
    const rows = await this.db.select({
      t: tenants,
      clients: sql<number>`(select count(*)::int from ${clients} c where c.tenant_id = ${tenants.id})`,
      ticketsToday: sql<number>`(select count(*)::int from ${tickets} k where k.tenant_id = ${tenants.id} and k.day = ${today})`,
    }).from(tenants).orderBy(desc(tenants.createdAt));
    const list = rows.map(({ t, clients: c, ticketsToday }) => {
      const plan = PLANS[(t.plan as PlanKey) in PLANS ? (t.plan as PlanKey) : 'basico'];
      return { ...t, planName: plan.name, priceUsd: plan.priceUsd, subscription: subscriptionState(t), clients: c, ticketsToday };
    });
    const paying = list.filter((x) => x.subscription.state === 'active');
    return {
      summary: {
        tenants: list.length,
        trial: list.filter((x) => x.subscription.state === 'trial').length,
        paying: paying.length,
        due: list.filter((x) => x.subscription.state === 'due').length,
        mrrUsd: paying.reduce((s, x) => s + x.priceUsd, 0),
        ticketsToday: list.reduce((s, x) => s + x.ticketsToday, 0),
      },
      tenants: list,
    };
  }

  @Post('tenants/:id/payments')
  async pay(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PaymentDto) {
    const [t] = await this.db.select().from(tenants).where(eq(tenants.id, id));
    if (!t) throw new NotFoundException('Negocio no encontrado');
    const months = dto.months || 1;
    const base = Math.max(Date.now(), t.paidUntil ? t.paidUntil.getTime() : 0);
    const plan = PLANS[(t.plan as PlanKey) in PLANS ? (t.plan as PlanKey) : 'basico'];
    await this.db.insert(subscriptionPayments).values({ tenantId: id, amountUsd: dto.amountUsd ?? plan.priceUsd * months, method: dto.method || '', ref: dto.ref || '', months, createdBy: u.id });
    const [row] = await this.db.update(tenants).set({ status: 'active', paidUntil: new Date(base + months * 30 * 86400000) }).where(eq(tenants.id, id)).returning();
    return { ...row, subscription: subscriptionState(row) };
  }
}
