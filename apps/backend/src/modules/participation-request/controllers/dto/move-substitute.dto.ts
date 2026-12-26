import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

// A sanity cap: the list holds at most 99 when it is limited, and the
// repository moves anyone past the last place to the last.
const SUBSTITUTE_POSITION_MAX = 10_000;

// ADR-0051: the place an organizer moves a substitute to.
export class MoveSubstituteDto {
  @ApiProperty({
    minimum: 1,
    description:
      'The new place among the substitutes, from 1; past the last means the last',
  })
  @IsInt()
  @Min(1)
  @Max(SUBSTITUTE_POSITION_MAX)
  position!: number;
}
