import { NotFoundException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  const user = { create: vi.fn(), findUnique: vi.fn() };
  const emails = { publish: vi.fn() };
  const hasher = new PasswordHasher({ logN: 10 });
  let service: UsersService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: { user } },
        { provide: PasswordHasher, useValue: hasher },
        { provide: EmailQueueService, useValue: emails },
      ],
    }).compile();
    service = module.get(UsersService);
  });

  beforeEach(() => {
    user.create.mockImplementation(({ data }) => Promise.resolve(data));
  });

  it('queues a welcome email without the password', async () => {
    await service.create({
      email: 'ana@example.com',
      username: 'ana',
      name: 'Ana',
      password: 'correct horse battery',
    });
    expect(emails.publish).toHaveBeenCalledExactlyOnceWith({
      type: 'user.created',
      to: { email: 'ana@example.com', name: 'Ana' },
      data: { username: 'ana' },
    });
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
