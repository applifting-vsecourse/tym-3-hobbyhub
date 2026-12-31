import { SubscriptionsService } from '@/modules/subscription/services/subscriptions.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CheckoutResponseDto,
  CompleteCheckoutDto,
  CompleteCheckoutResponseDto,
} from './dto/checkout.dto';
import { IntroSeenDto } from './dto/intro-seen.dto';
import { PaymentResponseDto } from './dto/payment.response.dto';
import { SubscriptionResponseDto } from './dto/subscription.response.dto';
import { subscriptionsValidationPipe } from './subscriptions-validation.pipe';

// ADR-0032: the signed-in user's own HobbyHub Premium. Always the
// session's user; nobody else's subscription or payments are reachable.
@ApiTags('subscription')
@Controller('subscription')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(subscriptionsValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'My premium: whether I have it, and until when' })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  async get(@User() user: Identity): Promise<SubscriptionResponseDto> {
    return SubscriptionResponseDto.fromDomain(
      await this.subscriptions.getMine(user),
    );
  }

  @Get('payments')
  @ApiOperation({ summary: 'My paid and failed payments, newest first' })
  @ApiResponse({ status: 200, type: [PaymentResponseDto] })
  async payments(@User() user: Identity): Promise<PaymentResponseDto[]> {
    const payments = await this.subscriptions.listMyPayments(user);
    return payments.map((payment) => PaymentResponseDto.fromDomain(payment));
  }

  @Post('checkout')
  @ApiOperation({
    summary: "Start paying for premium; go to the gateway's page next",
  })
  @ApiResponse({ status: 201, type: CheckoutResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Premium runs already, or the account is blocked',
  })
  checkout(@User() user: Identity): Promise<CheckoutResponseDto> {
    return this.subscriptions.startCheckout(user);
  }

  @Post('checkout/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Finish a payment with the result the gateway sent back; the same result twice changes nothing',
  })
  @ApiResponse({ status: 200, type: CompleteCheckoutResponseDto })
  @ApiResponse({ status: 400, description: 'Forged or expired result' })
  @ApiResponse({ status: 404, description: 'Not my payment' })
  async complete(
    @User() user: Identity,
    @Body() body: CompleteCheckoutDto,
  ): Promise<CompleteCheckoutResponseDto> {
    const { outcome, purpose, ...view } =
      await this.subscriptions.completeCheckout(user, body.result);
    return {
      outcome,
      purpose,
      subscription: SubscriptionResponseDto.fromDomain(view),
    };
  }

  @Post('card')
  @ApiOperation({
    summary:
      "Change the card the renewals are charged to: 1 Kč is charged at the gateway to verify the new card and refunded at once; go to the gateway's page next",
  })
  @ApiResponse({ status: 201, type: CheckoutResponseDto })
  @ApiResponse({
    status: 400,
    description: 'No subscription that renews or still runs',
  })
  changeCard(@User() user: Identity): Promise<CheckoutResponseDto> {
    return this.subscriptions.startCardChange(user);
  }

  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cancel: no refund, premium runs to the end of the paid period and does not renew',
  })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  @ApiResponse({ status: 400, description: 'Nothing to cancel' })
  async cancel(@User() user: Identity): Promise<SubscriptionResponseDto> {
    return SubscriptionResponseDto.fromDomain(
      await this.subscriptions.cancel(user),
    );
  }

  @Post('teaser/dismiss')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Close the card that offers premium: it stays hidden for 7 days, on every device',
  })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  async dismissTeaser(
    @User() user: Identity,
  ): Promise<SubscriptionResponseDto> {
    return SubscriptionResponseDto.fromDomain(
      await this.subscriptions.dismissTeaser(user),
    );
  }

  @Post('intros/seen')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Close the introduction of a premium feature: it never shows again, on any device',
  })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  @ApiResponse({ status: 400, description: 'Unknown introduction' })
  async markIntroSeen(
    @User() user: Identity,
    @Body() body: IntroSeenDto,
  ): Promise<SubscriptionResponseDto> {
    return SubscriptionResponseDto.fromDomain(
      await this.subscriptions.markIntroSeen(user, body.intro),
    );
  }

  @Post('resume')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Take the cancellation back while the paid period runs',
  })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  @ApiResponse({ status: 400, description: 'Not cancelled, or run out' })
  async resume(@User() user: Identity): Promise<SubscriptionResponseDto> {
    return SubscriptionResponseDto.fromDomain(
      await this.subscriptions.resume(user),
    );
  }
}
