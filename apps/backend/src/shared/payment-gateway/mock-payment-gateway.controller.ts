import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Query,
  UsePipes,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  MockCheckoutResponseDto,
  MockCheckoutSessionDto,
  MockPayDto,
  MockRedirectResponseDto,
} from './dto/mock-checkout.dto';
import { MOCK_TEST_CARDS, MockPaymentGateway } from './mock-payment-gateway';
import { mockPaymentGatewayValidationPipe } from './mock-payment-gateway-validation.pipe';

const checkoutNotFound = (): NotFoundException =>
  new NotFoundException('Checkout not found or expired');

// #297, ADR-0032: what a real gateway serves on its own domain, here so the
// mock has a page to send the user to. No sign-in: the signed session is the
// proof, and nothing here touches our data; the shop decides the payment
// only from the signed result the user brings back.
@ApiTags('mock-payment-gateway')
@Controller('mock-gateway/checkout')
@UsePipes(mockPaymentGatewayValidationPipe)
export class MockPaymentGatewayController {
  constructor(private readonly gateway: MockPaymentGateway) {}

  @Get()
  @ApiOperation({ summary: 'What the mock gateway page shows for a checkout' })
  @ApiResponse({ status: 200, type: MockCheckoutResponseDto })
  @ApiResponse({ status: 404, description: 'Forged or expired checkout' })
  show(@Query() query: MockCheckoutSessionDto): MockCheckoutResponseDto {
    const view = this.gateway.describeCheckout(query.session);
    if (!view) throw checkoutNotFound();
    return {
      ...view,
      testCards: MOCK_TEST_CARDS.map((card) => ({ ...card })),
    };
  }

  @Post('pay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Pay with a test card filled in on the page; a declined test card still goes back, failed',
  })
  @ApiResponse({ status: 200, type: MockRedirectResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'The card is not valid (number, expiry, CVC) or is no test card; nothing is sent back',
  })
  @ApiResponse({ status: 404, description: 'Forged or expired checkout' })
  pay(@Body() body: MockPayDto): MockRedirectResponseDto {
    const result = this.gateway.pay(body.session, {
      number: body.cardNumber,
      expiry: body.expiry,
      cvc: body.cvc,
    });
    if (!result) throw checkoutNotFound();
    if ('violations' in result) {
      throw new BadRequestException({
        statusCode: 400,
        error: 'Bad Request',
        message: result.violations,
        violations: result.violations,
      });
    }
    return result;
  }

  @Post('cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Give up the payment and go back to the shop' })
  @ApiResponse({ status: 200, type: MockRedirectResponseDto })
  @ApiResponse({ status: 404, description: 'Forged or expired checkout' })
  cancel(@Body() body: MockCheckoutSessionDto): MockRedirectResponseDto {
    const result = this.gateway.cancel(body.session);
    if (!result) throw checkoutNotFound();
    return result;
  }
}
