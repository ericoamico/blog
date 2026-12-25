import { PickType } from '@nestjs/mapped-types';
import { IsString, MaxLength } from 'class-validator';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';

export class SignInDto extends PickType(CreateUserDto, ['email'] as const) {
  // No minimum, so passwords set under older rules would still work.
  @IsString()
  @MaxLength(128)
  password: string;
}
