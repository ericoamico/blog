import { UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const hasher = new PasswordHasher({ logN: 10 });
  const users = { findCredentials: vi.fn() };
  const tokens = { issue: vi.fn() };
  const input = { email: 'ana@example.com', password: 'right-password' };
  let service: AuthService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: PasswordHasher, useValue: hasher },
        { provide: TokenService, useValue: tokens },
      ],
    }).compile();
    service = module.get(AuthService);
    users.findCredentials.mockResolvedValue({
      id: 7,
      passwordHash: await hasher.hash(input.password),
    });
  });

  it('issues a token for the right password', async () => {
    await service.signIn(input);
    expect(tokens.issue).toHaveBeenCalledWith('7', { method: 'password' });
  });

  it('refuses a wrong password', async () => {
    await expect(
      service.signIn({ ...input, password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(tokens.issue).not.toHaveBeenCalled();
  });

  it('refuses an unknown email', async () => {
    users.findCredentials.mockResolvedValue(null);
    await expect(service.signIn(input)).rejects.toThrow(UnauthorizedException);
    expect(tokens.issue).not.toHaveBeenCalled();
  });
});
