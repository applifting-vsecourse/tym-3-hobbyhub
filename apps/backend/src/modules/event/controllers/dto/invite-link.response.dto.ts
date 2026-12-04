import { ApiProperty } from '@nestjs/swagger';

// #301, ADR-0035: for the organizers of a private event only.
export class InviteLinkResponseDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Goes to the event address as ?invite=…, and to the API as X-Event-Invite; null when the link is off',
  })
  token!: string | null;
}
