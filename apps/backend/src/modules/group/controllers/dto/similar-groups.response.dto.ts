import { Group } from '@/modules/group/domain/group';
import { ApiProperty } from '@nestjs/swagger';
import { GroupResponseDto } from './group.response.dto';

export class SimilarGroupsResponseDto {
  @ApiProperty({ type: [GroupResponseDto] })
  items!: GroupResponseDto[];

  static fromDomain(groups: Group[]): SimilarGroupsResponseDto {
    return { items: groups.map((group) => GroupResponseDto.fromDomain(group)) };
  }
}
