import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { and, eq } from 'drizzle-orm';
import { Db, InjectDb } from '../db/db.module';
import { memberships, tenants, users } from '../db/schema';

export type Role = 'owner' | 'recep' | 'barber';
export interface AuthUser { id: string; email: string; name: string; isPlatformAdmin: boolean }
export interface Member { id: string; tenantId: string; role: Role; barberId: string | null; userId: string; name: string }
export interface TenantCtx { id: string; name: string; kind: string; timezone: string; plan: string; status: string; trialEndsAt: Date | null; paidUntil: Date | null; bcvRate: number }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: unknown) => typeof s === 'string' && UUID.test(s);

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, @InjectDb() private readonly db: Db) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const h = String(req.headers.authorization || '');
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token) throw new UnauthorizedException('Falta el token');
    let sub: string;
    try {
      sub = (await this.jwt.verifyAsync<{ sub: string }>(token)).sub;
    } catch {
      throw new UnauthorizedException('Sesión vencida, entra de nuevo');
    }
    const [u] = await this.db.select().from(users).where(eq(users.id, sub)).limit(1);
    if (!u) throw new UnauthorizedException('Usuario no encontrado');
    req.user = { id: u.id, email: u.email, name: u.name, isPlatformAdmin: u.isPlatformAdmin } as AuthUser;
    return true;
  }
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/**
 * Resolves :tid from the route, checks the caller belongs to that tenant and
 * (optionally) has one of the @Roles. Sets req.member and req.tenant.
 * Every tenant-scoped service call must use req.tenant.id, never a client value.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @InjectDb() private readonly db: Db) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const user: AuthUser = req.user;
    const tid = req.params.tid;
    if (!isUuid(tid)) throw new NotFoundException('Negocio no encontrado');
    const [row] = await this.db
      .select({ m: memberships, t: tenants, name: users.name })
      .from(memberships)
      .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.tenantId, tid), eq(memberships.userId, user.id)))
      .limit(1);
    if (!row) throw new ForbiddenException('No tienes acceso a este negocio');
    const need = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (need && need.length && !need.includes(row.m.role as Role)) throw new ForbiddenException('Tu rol no permite esta acción');
    req.member = { id: row.m.id, tenantId: tid, role: row.m.role, barberId: row.m.barberId, userId: user.id, name: row.name } as Member;
    req.tenant = row.t as TenantCtx;
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const u: AuthUser = ctx.switchToHttp().getRequest().user;
    if (!u?.isPlatformAdmin) throw new ForbiddenException('Solo para el equipo de Nextchair');
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user as AuthUser);
export const CurrentMember = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().member as Member);
export const CurrentTenant = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().tenant as TenantCtx);
