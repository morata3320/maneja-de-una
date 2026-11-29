import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = () => Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value);

export class FindCustomerDto {
  @IsOptional() @IsEmail() @MaxLength(254) @trim() email?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(64) @trim() identificacion?: string;
}

export class CreateCustomerDto {
  @IsString() @MinLength(2) @MaxLength(200) @trim() nombre!: string;
  @IsEmail() @MaxLength(254) @trim() email!: string;
  @IsString() @MinLength(3) @MaxLength(64) @trim() identificacion!: string;
  @IsString() @MinLength(7) @MaxLength(32) @trim() telefono!: string;
  @IsString() @MinLength(3) @MaxLength(64) @trim() licencia!: string;
}
