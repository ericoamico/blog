import { NotFoundException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  const user = { create: vi.fn(), findUnique: vi.fn() };
  const hasher = new PasswordHasher({ logN: 10 });
  let service: UsersService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: { user } },
        { provide: PasswordHasher, useValue: hasher },
      ],
    }).compile();
    service = module.get(UsersService);
  });

  it('stores a hash that verifies, never the password', async () => {
    const password = 'correct horse battery';
    await service.create({
      email: 'ana@example.com',
      username: 'ana',
      name: 'Ana',
      password,
    });

    const [{ data, select }] = user.create.mock.calls[0];
    expect(JSON.stringify(data)).not.toContain(password);
    expect(await hasher.verify(password, data.passwordHash)).toBe(true);
    expect(select).not.toHaveProperty('passwordHash');
  });

  it('throws when the user does not exist', async () => {
    user.findUnique.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });
});
