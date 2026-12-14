import { GroupInvitationsService } from '@/modules/group-invitation/services/group-invitations.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import { apiError } from '@/shared/http/api-error';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
import { InviteToGroupDto } from './dto/invite-to-group.dto';
import { MyGroupInvitationResponseDto } from './dto/my-group-invitation.response.dto';
import { groupInvitationsValidationPipe } from './group-invitations-validation.pipe';
import { ApiGroupInvite, GroupInvite } from './group-invite.decorator';

// #296, ADR-0048: an admin of a group (ADR-0007) invites one person by
// e-mail; the invited person accepts or declines on the group's page.
@ApiTags('group-invitations')
@Controller('groups/:groupId/invitations')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(groupInvitationsValidationPipe)
@ApiResponse({ status: 401, description: 'Not signed in' })
export class GroupInvitationsController {
  constructor(private readonly service: GroupInvitationsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Invite a person found in the search, or an address (admins only); replaces a waiting invitation to the same address',
  })
  @ApiResponse({
    status: 204,
    description:
      'Invitation sent; also for a typed e-mail of a member or of a blocked person, who gets nothing (ADR-0048)',
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid body, or the person cannot be invited; `violations` says why: GROUP_CANCELLED, DAILY_LIMIT, and for a `userId` also IS_MEMBER, BLOCKED',
  })
  @ApiResponse({
    status: 404,
    description:
      'Group not found, the user does not manage it, or no such person',
  })
  @ApiResponse({
    status: 409,
    description: 'Another invitation was sent just now',
  })
  async invite(
    @User() user: Identity,
    @Param('groupId') groupId: string,
    @Body() body: InviteToGroupDto,
  ): Promise<void> {
    if (body.userId !== undefined && body.email !== undefined) {
      throw apiError(HttpStatus.BAD_REQUEST, ['USER_ID_OR_EMAIL'], {
        message: 'Give either userId or email, not both',
      });
    }
    await this.service.invite(
      user,
      groupId,
      body.userId !== undefined
        ? { userId: body.userId }
        : { email: body.email as string },
    );
  }

  @Get('mine')
  @ApiGroupInvite()
  @ApiOperation({
    summary: "The signed-in user's invitation to the group and what it allows",
  })
  @ApiResponse({ status: 200, type: MyGroupInvitationResponseDto })
  @ApiResponse({ status: 404, description: 'Group not found or not public' })
  async mine(
    @User() user: Identity,
    @Param('groupId') groupId: string,
    @GroupInvite() token?: string,
  ): Promise<MyGroupInvitationResponseDto> {
    return MyGroupInvitationResponseDto.fromDomain(
      await this.service.getMyInvitation(user, groupId, token),
    );
  }

  @Post('mine/accept')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiGroupInvite()
  @ApiOperation({
    summary:
      'Accept the invitation: a member at once, whatever the approval mode',
  })
  @ApiResponse({ status: 204, description: 'Joined' })
  @ApiResponse({
    status: 400,
    description:
      '`violations` says why not: NONE, INVALID, NOT_FOR_YOU, EMAIL_NOT_VERIFIED, IS_MEMBER',
  })
  @ApiResponse({ status: 404, description: 'Group not found or not public' })
  async accept(
    @User() user: Identity,
    @Param('groupId') groupId: string,
    @GroupInvite() token?: string,
  ): Promise<void> {
    await this.service.accept(user, groupId, token);
  }

  @Post('mine/decline')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiGroupInvite()
  @ApiOperation({ summary: 'Decline the invitation; its link stops working' })
  @ApiResponse({ status: 204, description: 'Declined' })
  @ApiResponse({
    status: 400,
    description: '`violations` says why not: NONE, INVALID, NOT_FOR_YOU',
  })
  @ApiResponse({ status: 404, description: 'Group not found or not public' })
  async decline(
    @User() user: Identity,
    @Param('groupId') groupId: string,
    @GroupInvite() token?: string,
  ): Promise<void> {
    await this.service.decline(user, groupId, token);
  }
}
