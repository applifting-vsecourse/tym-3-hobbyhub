import {
  EXTERNAL_GROUP_AGE_MAX,
  EXTERNAL_GROUP_AGE_MIN,
  EXTERNAL_GROUP_COUNT_MAX,
  EXTERNAL_GROUP_COUNT_MIN,
  EXTERNAL_GROUPS_MAX,
  ExternalGroup,
  Gender,
} from '@/modules/event/domain/event';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const GENDERS = ['MALE', 'FEMALE'] as const satisfies readonly Gender[];

// #320, ADR-0039: a group of people outside the app, such as "3× muž, 25 let".
export class ExternalGroupDto {
  @ApiProperty({ enum: GENDERS })
  @IsIn(GENDERS)
  gender!: Gender;

  @ApiProperty({
    example: 25,
    minimum: EXTERNAL_GROUP_AGE_MIN,
    maximum: EXTERNAL_GROUP_AGE_MAX,
    description: 'Age at the event, as the organizer guesses it',
  })
  @IsInt()
  @Min(EXTERNAL_GROUP_AGE_MIN)
  @Max(EXTERNAL_GROUP_AGE_MAX)
  age!: number;

  @ApiProperty({
    example: 3,
    minimum: EXTERNAL_GROUP_COUNT_MIN,
    maximum: EXTERNAL_GROUP_COUNT_MAX,
    description: 'How many such people',
  })
  @IsInt()
  @Min(EXTERNAL_GROUP_COUNT_MIN)
  @Max(EXTERNAL_GROUP_COUNT_MAX)
  count!: number;

  static fromDomain(group: ExternalGroup): ExternalGroupDto {
    return { gender: group.gender, age: group.age, count: group.count };
  }
}

/**
 * The optional `externalGroups` field of every request that sets the seats
 * outside the app. Sent, it replaces the whole composition; how a missing one
 * is read is the endpoint's to say in `description`.
 */
export const ExternalGroupsField = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({
      type: [ExternalGroupDto],
      maxItems: EXTERNAL_GROUPS_MAX,
      description: `Who the people outside the app are; together at most externalOccupiedSpots people. ${description}`,
    }),
    IsOptional(),
    IsArray(),
    ArrayMaxSize(EXTERNAL_GROUPS_MAX),
    ValidateNested({ each: true }),
    Type(() => ExternalGroupDto),
  );
