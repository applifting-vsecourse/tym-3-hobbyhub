import { AccountService } from '@/modules/account/services/account.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  StreamableFile,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { accountValidationPipe } from './account-validation.pipe';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { DeletionCheckResponseDto } from './dto/deletion-check.response.dto';

// #307, ADR-0036: the person's own data and the end of their account. Always
// the session's account, never an id from the request.
@ApiTags('account')
@Controller('account')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(accountValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Get('export')
  @Header('Content-Type', 'application/zip')
  @Header('Content-Disposition', 'attachment; filename="hobbyhub-data.zip"')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Download my data: a ZIP with profile.csv, groups.csv, events.csv, texts.csv, ratings.csv and subscription.csv',
  })
  @ApiProduces('application/zip')
  @ApiResponse({ status: 200, description: 'The ZIP' })
  async export(@User() user: Identity): Promise<StreamableFile> {
    return new StreamableFile(await this.accountService.exportZip(user));
  }

  @Get('deletion')
  @ApiOperation({
    summary:
      'How I confirm deleting my account, and what I must hand over or cancel first',
  })
  @ApiResponse({ status: 200, type: DeletionCheckResponseDto })
  async deletionCheck(
    @User() user: Identity,
  ): Promise<DeletionCheckResponseDto> {
    return DeletionCheckResponseDto.fromDomain(
      await this.accountService.deletionCheck(user),
    );
  }

  @Post('deletion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Delete my account at once and for good, with everything of it; it signs me out',
  })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({
    status: 400,
    description:
      'PASSWORD_REQUIRED, WRONG_PASSWORD or CONFIRMATION_WORD_MISMATCH',
  })
  @ApiResponse({
    status: 409,
    description:
      'DELETION_BLOCKED: the only organizer of an event still to come or of a group with members; `details.blockers` lists them',
  })
  @ApiResponse({ status: 429, description: 'Too many wrong passwords' })
  async delete(
    @User() user: Identity,
    @Body() body: DeleteAccountDto,
    @Req() request: Request,
  ): Promise<void> {
    await this.accountService.deleteAccount(user, body, request.headers);
  }
}
