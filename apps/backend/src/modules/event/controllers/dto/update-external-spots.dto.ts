import {
  ExternalGroupDto,
  ExternalGroupsField,
} from '@/modules/event/controllers/dto/external-group.dto';
import { EVENT_PARTICIPANTS_LIMIT } from '@/modules/event/domain/event';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';

// F-05.6: the seats of people outside the app, changed on their own; #320:
// and who those people are. At least one of the two comes along.
export class UpdateExternalSpotsDto {
  @ApiPropertyOptional({
    example: 3,
    minimum: 0,
    maximum: EVENT_PARTICIPANTS_LIMIT,
    description:
      'Seats taken by people outside the app; with the approved participants at most maxParticipants. Left out: the seats stay as they are when the groups are written. Required without externalGroups.',
  })
  // Checked when sent, and when nothing else is: an empty body is refused.
  @ValidateIf(
    (dto: UpdateExternalSpotsDto) =>
      dto.externalOccupiedSpots !== undefined ||
      dto.externalGroups === undefined,
  )
  @IsInt()
  @Min(0)
  @Max(EVENT_PARTICIPANTS_LIMIT)
  externalOccupiedSpots?: number;

  @ExternalGroupsField(
    'Left out: the event keeps its own, which then have to fit into the new number. Sent alone: checked against the seats the event has at the moment of the write.',
  )
  externalGroups?: ExternalGroupDto[];
}
