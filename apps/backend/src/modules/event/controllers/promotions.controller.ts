import { EventPromotionsService } from '@/modules/event/services/event-promotions.service';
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
import { PromotionOverviewResponseDto } from './dto/event-promotion.response.dto';

// #298, ADR-0034: the signed-in user's own promotions; nobody else's.
@ApiTags('events')
@Controller('promotions')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
export class PromotionsController {
  constructor(private readonly promotions: EventPromotionsService) {}

  @Get()
  @ApiOperation({
    summary: 'How many events I may still top this month, and which I top',
  })
  @ApiResponse({ status: 200, type: PromotionOverviewResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async overview(
    @User() user: Identity,
  ): Promise<PromotionOverviewResponseDto> {
    return PromotionOverviewResponseDto.fromDomain(
      await this.promotions.getOverview(user),
    );
  }
}
