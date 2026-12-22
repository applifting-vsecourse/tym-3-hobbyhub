import { LandingService } from '@/modules/landing/services/landing.service';
import { OptionalUser } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { OptionalUserGuard } from '@/shared/auth/guards/optional-user.guard';
import { Controller, Get, Query, UseGuards, UsePipes } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { LandingQuery } from './dto/landing.query';
import { LandingResponseDto } from './dto/landing.response.dto';
import { landingValidationPipe } from './landing-validation.pipe';

// The whole landing page in one go. Open to visitors; a signed-in person gets
// "near" around their home and their own state on the cards.
@ApiTags('landing')
@Controller('landing')
@UsePipes(landingValidationPipe)
export class LandingController {
  constructor(private readonly landingService: LandingService) {}

  @Get()
  @UseGuards(OptionalUserGuard)
  @ApiOperation({
    summary:
      'The events of the landing page: the week day by day, the top ones and the ones nearby',
  })
  @ApiResponse({ status: 200, type: LandingResponseDto })
  @ApiResponse({ status: 400, description: 'City too long' })
  async get(
    @OptionalUser() user: Identity | undefined,
    @Query() query: LandingQuery,
  ): Promise<LandingResponseDto> {
    const landing = await this.landingService.getLanding(user, {
      city: query.city,
    });
    return LandingResponseDto.fromDomain(landing);
  }
}
