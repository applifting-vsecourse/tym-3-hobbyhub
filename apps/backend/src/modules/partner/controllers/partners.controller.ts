import { PartnerService } from '@/modules/partner/services/partner.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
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
  PartnerDeckQuery,
  SwipePartnerDto,
  UpdatePartnerSettingsDto,
} from './dto/partner.dto';
import {
  PartnerDeckResponseDto,
  PartnerSettingsResponseDto,
  PartnerSwipeResponseDto,
} from './dto/partner.response.dto';
import { partnerValidationPipe } from './partner-validation.pipe';

// #302, ADR-0038: "Najdi parťáka". Who searches and swipes is the session;
// who is in the deck the server decides.
@ApiTags('partners')
@Controller('partners')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(partnerValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class PartnersController {
  constructor(private readonly service: PartnerService) {}

  @Get('settings')
  @ApiOperation({ summary: 'My switches of "Najdi parťáka"' })
  @ApiResponse({ status: 200, type: PartnerSettingsResponseDto })
  async settings(@User() user: Identity): Promise<PartnerSettingsResponseDto> {
    return PartnerSettingsResponseDto.fromDomain(
      await this.service.getSettings(user),
    );
  }

  @Put('settings')
  @ApiOperation({ summary: 'Switch "Najdi parťáka" and showing my gender' })
  @ApiResponse({ status: 200, type: PartnerSettingsResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid body, or no gender in the profile to show',
  })
  async updateSettings(
    @User() user: Identity,
    @Body() body: UpdatePartnerSettingsDto,
  ): Promise<PartnerSettingsResponseDto> {
    return PartnerSettingsResponseDto.fromDomain(
      await this.service.updateSettings(user, body),
    );
  }

  @Get('deck')
  @ApiOperation({
    summary:
      'The next cards of my deck, with my switches and what is left of today',
  })
  @ApiResponse({ status: 200, type: PartnerDeckResponseDto })
  @ApiResponse({
    status: 400,
    description: 'A gender filter without showing my own gender',
  })
  async deck(
    @User() user: Identity,
    @Query() query: PartnerDeckQuery,
  ): Promise<PartnerDeckResponseDto> {
    return PartnerDeckResponseDto.fromDomain(
      await this.service.getDeck(user, { gender: query.gender }),
    );
  }

  @Post(':userId/swipe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      '"Chci hrát spolu" (LIKE) or "Přeskočit" (PASS); a like back makes us friends',
  })
  @ApiResponse({ status: 200, type: PartnerSwipeResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid body, or no like is left today (LIMIT_REACHED)',
  })
  @ApiResponse({ status: 404, description: 'Not in my deck' })
  @ApiResponse({ status: 409, description: '"Najdi parťáka" is off' })
  async swipe(
    @User() user: Identity,
    @Param('userId') userId: string,
    @Body() body: SwipePartnerDto,
  ): Promise<PartnerSwipeResponseDto> {
    return PartnerSwipeResponseDto.fromDomain(
      await this.service.swipe(user, userId, body.direction),
    );
  }
}
