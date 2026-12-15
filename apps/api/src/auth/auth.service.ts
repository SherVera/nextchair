import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { KIND_DEFAULTS, subscriptionState } from '../common/util';
import { Db, InjectDb } from '../db/db.module';
import { barbers, memberships, services, tenants, users } from '../db/schema';
import { RegisterDto } from './dto';

@Injectable()
export class AuthService {
  constructor(@InjectDb() private readonly db: Db, private readonly jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const [exists] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (exists) throw new ConflictException('Ya existe una cuenta con ese correo');
    const kind = dto.kind || 'barberia';
    const hash = await bcrypt.hash(dto.password, 10);
    const userId = await this.db.transaction(async (tx) => {
      const [t] = await tx.insert(tenants).values({
        name: dto.businessName.trim(), kind, city: (dto.city || '').trim(), ownerName: dto.ownerName.trim(),
        plan: 'pro', status: 'trial', trialEndsAt: new Date(Date.now() + 14 * 86400000),
        bcvRate: dto.bcvRate || 0, bcvAt: dto.bcvRate ? new Date() : null,
      }).returning();
      const [u] = await tx.insert(users).values({ email, name: dto.ownerName.trim(), passwordHash: hash }).returning();
      await tx.insert(memberships).values({ tenantId: t.id, userId: u.id, role: 'owner' });
      const names = (dto.staff || []).map((s) => s.trim()).filter(Boolean).slice(0, 12);
      if (names.length) await tx.insert(barbers).values(names.map((name, i) => ({ tenantId: t.id, name, sortOrder: i })));
      await tx.insert(services).values(KIND_DEFAULTS[kind].services.map(([name, minutes, priceUsd]) => ({ tenantId: t.id, name, minutes, priceUsd })));
      return u.id;
    });
    return this.session(userId);
  }

  async login(emailRaw: string, password: string) {
    const email = emailRaw.trim().toLowerCase();
    const [u] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!u || !(await bcrypt.compare(password, u.passwordHash))) throw new UnauthorizedException('Correo o contraseña incorrectos');
    return this.session(u.id);
  }

  async session(userId: string) {
    const me = await this.me(userId);
    const token = await this.jwt.signAsync({ sub: userId });
    return { token, ...me };
  }

  async me(userId: string) {
    const [u] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u) throw new UnauthorizedException();
    const rows = await this.db
      .select({ m: memberships, t: tenants })
      .from(memberships)
      .innerJoin(tenants, eq(tenants.id, memberships.tenantId))
      .where(eq(memberships.userId, userId));
    return {
      user: { id: u.id, email: u.email, name: u.name, isPlatformAdmin: u.isPlatformAdmin },
      memberships: rows.map(({ m, t }) => ({
        memberId: m.id, tenantId: t.id, tenantName: t.name, kind: t.kind, role: m.role, barberId: m.barberId,
        subscription: subscriptionState(t),
      })),
    };
  }
}
