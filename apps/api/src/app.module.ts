import { Controller, Get, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin/admin.controller';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AdminGuard, JwtGuard, TenantGuard } from './auth/guards';
import { DbModule } from './db/db.module';
import { ClientsController } from './shop/clients.controller';
import { QueueController } from './shop/queue.controller';
import { SettingsController } from './shop/settings.controller';
import { TeamController } from './shop/team.controller';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { ok: true, service: 'nextchair-api', time: new Date().toISOString() };
  }
}

@Module({
  imports: [
    DbModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
      signOptions: { expiresIn: '30d' },
    }),
  ],
  controllers: [HealthController, AuthController, SettingsController, QueueController, ClientsController, TeamController, AdminController],
  providers: [AuthService, JwtGuard, TenantGuard, AdminGuard],
})
export class AppModule {}
