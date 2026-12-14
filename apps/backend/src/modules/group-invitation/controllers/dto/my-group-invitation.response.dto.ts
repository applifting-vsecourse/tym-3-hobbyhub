import {
  INVITATION_STATES,
  InvitationState,
} from '@/modules/group-invitation/domain/group-invitation';
import { MyInvitation } from '@/modules/group-invitation/services/group-invitations.service';
import { ApiProperty } from '@nestjs/swagger';

// What the invited person sees: never the address, the token or who sent it.
export class MyGroupInvitationResponseDto {
  @ApiProperty({
    enum: INVITATION_STATES,
    description:
      'NONE: nothing to show; VALID: may be accepted; INVALID: used, replaced or expired; NOT_FOR_YOU: for another account; EMAIL_NOT_VERIFIED: verify the e-mail first',
  })
  state!: InvitationState;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Until when it may be accepted; only while it waits',
  })
  expiresAt!: Date | null;

  static fromDomain(invitation: MyInvitation): MyGroupInvitationResponseDto {
    const dto = new MyGroupInvitationResponseDto();
    dto.state = invitation.state;
    dto.expiresAt = invitation.expiresAt;
    return dto;
  }
}
