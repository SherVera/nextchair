import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { and, desc, eq, gte, ilike, lt, or, sql } from 'drizzle-orm';
import { CurrentTenant, JwtGuard, Roles, TenantCtx, TenantGuard } from '../auth/guards';
import { normPhone } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { clients, visits } from '../db/schema';
import { ClientDto, ClientPatchDto } from './dto';

@Controller('t/:tid/clients')
@UseGuards(JwtGuard, TenantGuard)
export class ClientsController {
  constructor(@InjectDb() private readonly db: Db) {}

  @Get()
  async list(@CurrentTenant() t: TenantCtx, @Query('q') q?: string, @Query('segment') segment?: string) {
    const conds = [eq(clients.tenantId, t.id)];
    const term = String(q || '').trim().slice(0, 60);
    if (term) {
      const like = `%${term.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
      const digits = term.replace(/\D/g, '');
      conds.push(or(ilike(clients.name, like), ilike(clients.notes, like), ...(digits.length >= 3 ? [ilike(clients.phoneNorm, `%${digits.replace(/^0/, '')}%`)] : []))!);
    }
    const month = new Date().getMonth() + 1;
    const cutoff = new Date(Date.now() - 30 * 86400000);
    if (segment === 'frec') conds.push(gte(clients.visits, 5));
    if (segment === 'vip') conds.push(eq(clients.vip, true));
    if (segment === 'react') conds.push(and(gte(clients.visits, 1), lt(clients.lastVisitAt, cutoff))!);
    if (segment === 'nuevos') conds.push(lt(clients.visits, 2));
    if (segment === 'cumple') conds.push(sql`${clients.birthday} <> '' and substring(${clients.birthday} from 6 for 2)::int = ${month}`);
    const order = segment === 'react' ? [sql`${clients.lastVisitAt} asc nulls last`] : [sql`coalesce(${clients.lastVisitAt}, ${clients.createdAt}) desc`];
    return this.db.select().from(clients).where(and(...conds)).orderBy(...order).limit(300);
  }

  @Get('counts')
  async counts(@CurrentTenant() t: TenantCtx) {
    const month = new Date().getMonth() + 1;
    const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
    const [r] = await this.db.select({
      todos: sql<number>`count(*)::int`,
      frec: sql<number>`count(*) filter (where ${clients.visits} >= 5)::int`,
      vip: sql<number>`count(*) filter (where ${clients.vip})::int`,
      react: sql<number>`count(*) filter (where ${clients.visits} >= 1 and ${clients.lastVisitAt} < ${cutoff}::timestamptz)::int`,
      cumple: sql<number>`count(*) filter (where ${clients.birthday} <> '' and substring(${clients.birthday} from 6 for 2)::int = ${month})::int`,
      nuevos: sql<number>`count(*) filter (where ${clients.visits} < 2)::int`,
    }).from(clients).where(eq(clients.tenantId, t.id));
    return r;
  }

  @Get(':id')
  async one(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string) {
    const [c] = await this.db.select().from(clients).where(and(eq(clients.id, id), eq(clients.tenantId, t.id)));
    if (!c) throw new NotFoundException('Cliente no encontrado');
    const history = await this.db.select().from(visits).where(and(eq(visits.tenantId, t.id), eq(visits.clientId, id))).orderBy(desc(visits.at)).limit(50);
    return { ...c, history };
  }

  @Post()
  async create(@CurrentTenant() t: TenantCtx, @Body() dto: ClientDto) {
    const pn = normPhone(dto.phone);
    if (pn) {
      const [dup] = await this.db.select({ id: clients.id, name: clients.name }).from(clients).where(and(eq(clients.tenantId, t.id), eq(clients.phoneNorm, pn))).limit(1);
      if (dup) throw new ConflictException(`Ese teléfono ya es de ${dup.name}`);
    }
    const [row] = await this.db.insert(clients).values({
      tenantId: t.id, name: dto.name.trim(), phone: (dto.phone || '').trim(), phoneNorm: pn, notes: (dto.notes || '').trim(), vip: !!dto.vip, birthday: dto.birthday || '',
    }).returning();
    return row;
  }

  @Patch(':id')
  async patch(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ClientPatchDto) {
    const set: Partial<typeof clients.$inferInsert> = {};
    if (dto.name !== undefined) set.name = dto.name.trim();
    if (dto.phone !== undefined) { set.phone = dto.phone.trim(); set.phoneNorm = normPhone(dto.phone); }
    if (dto.notes !== undefined) set.notes = dto.notes.trim();
    if (dto.vip !== undefined) set.vip = dto.vip;
    if (dto.birthday !== undefined) set.birthday = dto.birthday;
    const [row] = await this.db.update(clients).set(set).where(and(eq(clients.id, id), eq(clients.tenantId, t.id))).returning();
    if (!row) throw new NotFoundException('Cliente no encontrado');
    return row;
  }

  @Delete(':id')
  @Roles('owner')
  async remove(@CurrentTenant() t: TenantCtx, @Param('id', ParseUUIDPipe) id: string) {
    await this.db.delete(clients).where(and(eq(clients.id, id), eq(clients.tenantId, t.id)));
    return { ok: true };
  }
}
