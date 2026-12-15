import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import { PAYMENT_METHODS } from '../common/util';

export class TenantPatchDto {
  @IsOptional() @IsString() @Length(2, 60) name?: string;
  @IsOptional() @IsString() @Length(0, 40) city?: string;
  @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/) color?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(1e9) bcvRate?: number;
}
export class PlanDto { @IsIn(['basico', 'pro']) plan: 'basico' | 'pro' }

export class BarberCreateDto { @IsString() @Length(1, 40) name: string }
export class BarberPatchDto {
  @IsOptional() @IsString() @Length(1, 40) name?: string;
  @IsOptional() @IsBoolean() paused?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(999) sortOrder?: number;
}
export class ServiceDto {
  @IsString() @Length(1, 60) name: string;
  @Type(() => Number) @IsInt() @Min(5) @Max(600) minutes: number;
  @Type(() => Number) @IsNumber() @Min(0) @Max(100000) priceUsd: number;
}
export class ServicePatchDto {
  @IsOptional() @IsString() @Length(1, 60) name?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) @Max(600) minutes?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100000) priceUsd?: number;
}

export class TicketCreateDto {
  @IsString() @Length(1, 60) name: string;
  @IsOptional() @IsString() @Length(0, 30) phone?: string;
  @IsOptional() @IsUUID() clientId?: string;
  @IsUUID() serviceId: string;
  @IsOptional() @IsUUID() preferredBarberId?: string;
}
export class SeatDto { @IsUUID() barberId: string }
export class FinishDto {
  @IsOptional() @IsUUID() serviceId?: string;
  @Type(() => Number) @IsNumber() @Min(0) @Max(100000) priceUsd: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100000) tipUsd?: number;
  @IsIn(PAYMENT_METHODS as unknown as string[]) method: string;
  @IsOptional() @IsString() @Length(0, 20) ref?: string;
  @IsOptional() @IsString() @Length(0, 300) note?: string;
}

export class ClientDto {
  @IsString() @Length(1, 60) name: string;
  @IsOptional() @IsString() @Length(0, 30) phone?: string;
  @IsOptional() @IsString() @Length(0, 300) notes?: string;
  @IsOptional() @IsBoolean() vip?: boolean;
  @IsOptional() @Matches(/^(\d{4}-\d{2}-\d{2})?$/) birthday?: string;
}
export class ClientPatchDto {
  @IsOptional() @IsString() @Length(1, 60) name?: string;
  @IsOptional() @IsString() @Length(0, 30) phone?: string;
  @IsOptional() @IsString() @Length(0, 300) notes?: string;
  @IsOptional() @IsBoolean() vip?: boolean;
  @IsOptional() @Matches(/^(\d{4}-\d{2}-\d{2})?$/) birthday?: string;
}

export class MessageDto {
  @IsString() to: string; // 'all' or a memberId
  @IsIn(['text', 'aviso', 'pago']) kind: 'text' | 'aviso' | 'pago';
  @IsOptional() @IsString() @Length(0, 1000) text?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100000) amountUsd?: number;
  @IsOptional() @IsIn(PAYMENT_METHODS as unknown as string[]) method?: string;
  @IsOptional() @IsString() @Length(0, 20) ref?: string;
  @IsOptional() @IsString() @Length(0, 60) clientName?: string;
}

export class StaffDto {
  @IsString() @Length(2, 60) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @Length(6, 72) password?: string;
  @IsIn(['recep', 'barber']) role: 'recep' | 'barber';
  @IsOptional() @IsUUID() barberId?: string;
}

export class PaymentDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) months?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) amountUsd?: number;
  @IsOptional() @IsString() @Length(0, 30) method?: string;
  @IsOptional() @IsString() @Length(0, 30) ref?: string;
}
