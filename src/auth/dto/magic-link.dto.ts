import { PickType } from '@nestjs/mapped-types';
import { IsString, Length } from 'class-validator';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';

export class RequestMagicLinkDto extends PickType(CreateUserDto, [
  'email',
] as const) {}

export class MagicLinkSignInDto {
  @IsString()
  @Length(1, 128)
  token: string;
}
