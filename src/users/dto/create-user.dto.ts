import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches } from 'class-validator';

// Stored lowercase, so uniqueness ignores case.
const Normalized = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

export class CreateUserDto {
  @Normalized()
  @IsEmail()
  email: string;

  @Normalized()
  @Matches(/^[a-z0-9_]{3,30}$/, {
    message: 'username must be 3 to 30 letters, numbers or underscores',
  })
  username: string;

  @IsString()
  @Length(1, 100)
  name: string;

  @IsString()
  @Length(8, 128)
  password: string;
}
