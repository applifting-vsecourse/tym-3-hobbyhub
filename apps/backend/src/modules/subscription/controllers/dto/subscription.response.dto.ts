import {
  PREMIUM_CURRENCY,
  PREMIUM_MONTHLY_PRICE,
} from '@/modules/subscription/domain/subscription';
import { SubscriptionView } from '@/modules/subscription/services/subscriptions.service';
import { ApiProperty } from '@nestjs/swagger';

export const SUBSCRIPTION_STATES = ['NONE', 'ACTIVE', 'EXPIRED'] as const;
export type SubscriptionState = (typeof SUBSCRIPTION_STATES)[number];

export class PremiumPriceResponseDto {
  @ApiProperty({ description: 'A month of premium, in haléře', example: 9900 })
  amount!: number;

  @ApiProperty({ example: 'CZK' })
  currency!: string;
}

// #297, ADR-0032: the signed-in user's own premium (visibility matrix:
// "Předplatné premium", only the owner). The saved card never leaves the
// backend.
export class SubscriptionResponseDto {
  @ApiProperty({
    description:
      'Whether the user has premium now: the paid period has not ended',
  })
  isPremium!: boolean;

  @ApiProperty({
    enum: SUBSCRIPTION_STATES,
    description:
      'NONE: never subscribed. ACTIVE: renews unless cancelled. EXPIRED: will not renew (cancelled and run out, or a failed renewal); premium may still run to currentPeriodEnd',
  })
  status!: SubscriptionState;

  @ApiProperty({ type: Date, nullable: true })
  currentPeriodStart!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  currentPeriodEnd!: Date | null;

  @ApiProperty({
    description: 'Cancelled: runs to currentPeriodEnd, then stops',
  })
  cancelAtPeriodEnd!: boolean;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The last four digits of the card the renewals are charged to',
    example: '4242',
  })
  cardLast4!: string | null;

  @ApiProperty({ type: PremiumPriceResponseDto })
  price!: PremiumPriceResponseDto;

  @ApiProperty({
    type: Date,
    nullable: true,
    description:
      '#303: the user closed the offer of premium; it stays hidden until then. Null: it may show',
  })
  teaserHiddenUntil!: Date | null;

  static fromDomain(view: SubscriptionView): SubscriptionResponseDto {
    const { subscription } = view;
    return {
      isPremium: view.isPremium,
      status: subscription?.status ?? 'NONE',
      currentPeriodStart: subscription?.currentPeriodStart ?? null,
      currentPeriodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
      cardLast4: subscription?.paymentMethodLast4 ?? null,
      price: { amount: PREMIUM_MONTHLY_PRICE, currency: PREMIUM_CURRENCY },
      teaserHiddenUntil: view.teaserHiddenUntil,
    };
  }
}
