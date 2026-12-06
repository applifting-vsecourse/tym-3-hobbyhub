import { EventPromotionsService } from '@/modules/event-promotion/services/event-promotions.service';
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
  CompletePromotionCheckoutDto,
  CompletePromotionCheckoutResponseDto,
} from './dto/promotion-checkout.dto';
import { PromotionUsageResponseDto } from './dto/promotion-usage.response.dto';
import { eventPromotionsValidationPipe } from './event-promotions-validation.pipe';

// #300: what the signed-in user used of their promotions, for the premium page.
@ApiTags('event-promotion')
@Controller('event-promotions')
@UseGuards(AuthenticatedUserGuard)
@UsePipes(eventPromotionsValidationPipe)
@ApiCookieAuth()
export class MyEventPromotionsController {
  constructor(private readonly service: EventPromotionsService) {}

  @Get('mine')
  @ApiOperation({
    summary:
      "The signed-in user's promotions in the paid month, and how many are left",
  })
  @ApiResponse({ status: 200, type: PromotionUsageResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 403, description: 'The user has no premium' })
  async usage(@User() user: Identity): Promise<PromotionUsageResponseDto> {
    return PromotionUsageResponseDto.fromDomain(
      await this.service.getUsage(user),
    );
  }

  // #334, ADR-0040: the gateway sent the user back to the event after paying
  // for one more promotion.
  @Post('checkout/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Finish paying for a promotion with the result the gateway sent back; the same result twice changes nothing',
  })
  @ApiResponse({ status: 200, type: CompletePromotionCheckoutResponseDto })
  @ApiResponse({ status: 400, description: 'Forged or expired result' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Not my payment for a promotion' })
  async completeCheckout(
    @User() user: Identity,
    @Body() body: CompletePromotionCheckoutDto,
  ): Promise<CompletePromotionCheckoutResponseDto> {
    return CompletePromotionCheckoutResponseDto.fromDomain(
      await this.service.completeCheckout(user, body.result),
    );
  }
}
