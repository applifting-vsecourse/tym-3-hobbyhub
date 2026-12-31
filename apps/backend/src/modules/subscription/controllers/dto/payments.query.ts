import {
  PAYMENT_KINDS,
  PaymentKind,
  PAYMENTS_DEFAULT_LIMIT,
  PAYMENTS_FIRST_YEAR,
  PAYMENTS_LAST_YEAR,
  PAYMENTS_MAX_LIMIT,
} from '@/modules/subscription/domain/payment-history';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaymentsQuery {
  @ApiPropertyOptional({ enum: PAYMENT_KINDS })
  @IsOptional()
  @IsIn(PAYMENT_KINDS)
  kind?: PaymentKind;

  @ApiPropertyOptional({ example: 2026, description: 'In Europe/Prague' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(PAYMENTS_FIRST_YEAR)
  @Max(PAYMENTS_LAST_YEAR)
  year?: number;

  @ApiPropertyOptional({
    default: PAYMENTS_DEFAULT_LIMIT,
    minimum: 1,
    maximum: PAYMENTS_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PAYMENTS_MAX_LIMIT)
  limit: number = PAYMENTS_DEFAULT_LIMIT;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}
