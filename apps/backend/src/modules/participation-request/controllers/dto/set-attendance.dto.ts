import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';

// ADR-0051: came, did not come, or null to take the mark back.
export class SetAttendanceDto {
  @ApiProperty({ type: Boolean, nullable: true })
  @ValidateIf((dto: SetAttendanceDto) => dto.attended !== null)
  @IsBoolean()
  attended!: boolean | null;
}
