import { SaveLocationDto } from '@/shared/dto/save-onboarding.dto';
import {
  IntersectionType,
  OmitType,
  PartialType,
  PickType,
} from '@nestjs/swagger';

// The same address and travel radius as the onboarding step. The radius is
// counted from the address, so it never comes alone; left out, it stays as it
// was.
export class UpdateProfileLocationDto extends IntersectionType(
  OmitType(SaveLocationDto, ['travelRadiusKm'] as const),
  PartialType(PickType(SaveLocationDto, ['travelRadiusKm'] as const)),
) {}
