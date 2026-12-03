import { EventPromotionsService } from '@/modules/event-promotion/services/event-promotions.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PromotionUsageResponseDto } from './dto/promotion-usage.response.dto';

// #300: what the signed-in user used of their promotions, for the premium page.
@ApiTags('event-promotion')
@Controller('event-promotions')
@UseGuards(AuthenticatedUserGuard)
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
}
