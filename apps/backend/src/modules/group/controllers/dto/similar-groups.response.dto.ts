import { Group } from '@/modules/group/domain/group';
import { GroupResponseDto } from '@/shared/dto/group.response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class SimilarGroupsResponseDto {
  @ApiProperty({ type: [GroupResponseDto] })
  items!: GroupResponseDto[];

  static fromDomain(groups: Group[]): SimilarGroupsResponseDto {
    return { items: groups.map((group) => GroupResponseDto.fromDomain(group)) };
  }
}
