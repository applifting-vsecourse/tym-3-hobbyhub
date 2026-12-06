import { DeletionBlocker } from '@/modules/account/domain/account';
import { DeletionCheck } from '@/modules/account/services/account.service';
import { ApiProperty } from '@nestjs/swagger';

// #307: something the person must hand over or cancel before the deletion.
export class DeletionBlockerResponseDto {
  @ApiProperty({ enum: ['EVENT', 'GROUP', 'PAYMENT'] })
  kind!: 'EVENT' | 'GROUP' | 'PAYMENT';

  @ApiProperty()
  id!: string;

  @ApiProperty({
    description:
      'The title of the event, the group name, or `Premium` for a payment not settled',
  })
  name!: string;

  @ApiProperty({ type: Date, nullable: true, description: 'Events only' })
  startAt!: Date | null;

  static fromDomain(blocker: DeletionBlocker): DeletionBlockerResponseDto {
    return {
      kind: blocker.kind,
      id: blocker.id,
      name: blocker.name,
      startAt: blocker.startAt,
    };
  }
}

export class DeletionCheckResponseDto {
  @ApiProperty({
    enum: ['PASSWORD', 'CONFIRMATION_WORD'],
    description:
      'PASSWORD: the account has one. CONFIRMATION_WORD: it signs in only with Google',
  })
  method!: 'PASSWORD' | 'CONFIRMATION_WORD';

  @ApiProperty({ type: [DeletionBlockerResponseDto] })
  blockers!: DeletionBlockerResponseDto[];

  static fromDomain(check: DeletionCheck): DeletionCheckResponseDto {
    return {
      method: check.method,
      blockers: check.blockers.map((blocker) =>
        DeletionBlockerResponseDto.fromDomain(blocker),
      ),
    };
  }
}
