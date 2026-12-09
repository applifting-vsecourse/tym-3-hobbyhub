import { GroupRole, MyGroup } from '@/modules/group/domain/group';
import { GroupResponseDto } from '@/shared/dto/group.response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class MyGroupResponseDto extends GroupResponseDto {
  @ApiProperty({ enum: ['OWNER', 'ADMIN', 'MEMBER'] })
  myRole!: GroupRole;

  static fromDomain(group: MyGroup): MyGroupResponseDto {
    return { ...GroupResponseDto.fromDomain(group), myRole: group.myRole };
  }
}
