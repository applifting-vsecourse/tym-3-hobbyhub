import { EventToppingsService } from '@/modules/event/services/event-toppings.service';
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
import { ToppingOverviewResponseDto } from './dto/event-topping.response.dto';
import {
  CompleteToppingCheckoutDto,
  CompleteToppingCheckoutResponseDto,
} from './dto/topping-checkout.dto';
import { eventsValidationPipe } from './events-validation.pipe';

// #298, ADR-0037: the signed-in user's own toppings; nobody else's.
@ApiTags('events')
@Controller('event-toppings')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(eventsValidationPipe)
export class ToppingsController {
  constructor(private readonly toppings: EventToppingsService) {}

  @Get('mine')
  @ApiOperation({
    summary: 'How many events I may still top this month, and which I top',
  })
  @ApiResponse({ status: 200, type: ToppingOverviewResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async overview(@User() user: Identity): Promise<ToppingOverviewResponseDto> {
    return ToppingOverviewResponseDto.fromDomain(
      await this.toppings.getOverview(user),
    );
  }

  // #299, ADR-0038: the gateway sent the user back to the event after paying
  // for one more topping.
  @Post('checkout/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Finish paying for a topping with the result the gateway sent back; the same result twice changes nothing',
  })
  @ApiResponse({ status: 200, type: CompleteToppingCheckoutResponseDto })
  @ApiResponse({ status: 400, description: 'Forged or expired result' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Not my payment for a topping' })
  completeCheckout(
    @User() user: Identity,
    @Body() body: CompleteToppingCheckoutDto,
  ): Promise<CompleteToppingCheckoutResponseDto> {
    return this.toppings.completeCheckout(user, body.result);
  }
}
