import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsEmail, IsIn, IsNumber, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class RegisterDto {
  @IsString() @Length(2, 60) businessName: string;
  @IsOptional() @IsIn(['barberia', 'peluqueria']) kind?: string;
  @IsOptional() @IsString() @Length(0, 40) city?: string;
  @IsString() @Length(2, 60) ownerName: string;
  @IsEmail() email: string;
  @IsString() @Length(6, 72) password: string;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) staff?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(1e9) bcvRate?: number;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @Length(1, 72) password: string;
}
