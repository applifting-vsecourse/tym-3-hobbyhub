import { EventPromotionsService } from '@/modules/event-promotion/services/event-promotions.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { EventPromotionStateResponseDto } from './dto/event-promotion.response.dto';
import { PromotionCheckoutResponseDto } from './dto/promotion-checkout.dto';

// #300, ADR-0034: the main organizer with premium promotes their event. Who
// promotes is the session; who it reaches the server picks, never the request.
@ApiTags('event-promotion')
@Controller('events/:eventId/promotion')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@ApiResponse({ status: 401, description: 'Not signed in' })
@ApiResponse({
  status: 403,
  description: 'A co-organizer, or the organizer without premium',
})
@ApiResponse({
  status: 404,
  description: 'No such event, or the user does not organize it',
})
export class EventPromotionsController {
  constructor(private readonly service: EventPromotionsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Whether the event can be promoted, how many people it would reach and how many promotions are left',
  })
  @ApiResponse({ status: 200, type: EventPromotionStateResponseDto })
  async state(
    @User() user: Identity,
    @Param('eventId') eventId: string,
  ): Promise<EventPromotionStateResponseDto> {
    return EventPromotionStateResponseDto.fromDomain(
      await this.service.getState(user, eventId),
    );
  }

  @Post()
  @ApiOperation({
    summary:
      'Promote the event, once: invites people who like its activity and live within reach',
  })
  @ApiResponse({ status: 201, type: EventPromotionStateResponseDto })
  @ApiResponse({
    status: 400,
    description: 'It cannot be promoted now; `violations` says why',
  })
  @ApiResponse({ status: 409, description: 'The event changed meanwhile' })
  async promote(
    @User() user: Identity,
    @Param('eventId') eventId: string,
  ): Promise<EventPromotionStateResponseDto> {
    return EventPromotionStateResponseDto.fromDomain(
      await this.service.promote(user, eventId),
    );
  }

  // #334, ADR-0043: once the month's are used, one more is paid at the gateway.
  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Start paying for one more promotion once the month's are used; send the user to the gateway's page next",
  })
  @ApiResponse({ status: 200, type: PromotionCheckoutResponseDto })
  @ApiResponse({
    status: 400,
    description:
      'None can be bought now (`violations` says why), or the account is closed',
  })
  startCheckout(
    @User() user: Identity,
    @Param('eventId') eventId: string,
  ): Promise<PromotionCheckoutResponseDto> {
    return this.service.startCheckout(user, eventId);
  }
}
