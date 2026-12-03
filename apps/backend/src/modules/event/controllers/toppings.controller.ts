import { EventToppingsService } from '@/modules/event/services/event-toppings.service';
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
import { ToppingOverviewResponseDto } from './dto/event-topping.response.dto';

// #298, ADR-0036: the signed-in user's own toppings; nobody else's.
@ApiTags('events')
@Controller('event-toppings')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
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
}
