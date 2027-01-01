import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class UnsubscribeQuery {
  @ApiProperty({ description: 'The signed token from the link in the e-mail' })
  @IsString()
  token!: string;
}
