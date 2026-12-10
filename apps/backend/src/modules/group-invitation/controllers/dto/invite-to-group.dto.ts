import { CharLength } from '@/core/validation/char-length.decorator';
import { GROUP_INVITATION_EMAIL_MAX_LENGTH } from '@/modules/group-invitation/domain/group-invitation';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// #296: exactly one of the two. A person picked in the search goes by id, so
// the admin never learns their address; anyone else by the address typed in.
export class InviteToGroupDto {
  @ApiPropertyOptional({
    description: 'A person found in the search; required without `email`',
  })
  @ValidateIf((dto: InviteToGroupDto) => dto.email === undefined)
  @IsString()
  @IsNotEmpty()
  userId?: string;

  @ApiPropertyOptional({
    description: 'An address to invite; required without `userId`',
    example: 'petr@example.com',
    maxLength: GROUP_INVITATION_EMAIL_MAX_LENGTH,
  })
  @Transform(trim)
  @ValidateIf((dto: InviteToGroupDto) => dto.userId === undefined)
  @IsEmail()
  @CharLength(3, GROUP_INVITATION_EMAIL_MAX_LENGTH)
  email?: string;
}
