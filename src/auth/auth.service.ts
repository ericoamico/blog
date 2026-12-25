import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersService } from '../users/users.service.js';
import { SignInDto } from './dto/sign-in.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async signIn({ email, password }: SignInDto) {
    const found = await this.users.findCredentials(email);
    // Runs even for an unknown email, so timing doesn't reveal who has an account.
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!found || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.tokens.issue(String(found.id), { method: 'password' });
  }
}
