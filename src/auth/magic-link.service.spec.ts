import { UnauthorizedException } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MagicLinkService } from './magic-link.service.js';

describe('MagicLinkService', () => {
  const email = 'ana@example.com';
  const user = { findUnique: vi.fn() };
  const magicLink = { create: vi.fn(), delete: vi.fn(), deleteMany: vi.fn() };
  const tokens = { issue: vi.fn() };
  const emails = { publish: vi.fn() };
  let service: MagicLinkService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        MagicLinkService,
        { provide: PrismaService, useValue: { user, magicLink } },
        { provide: TokenService, useValue: tokens },
        { provide: EmailQueueService, useValue: emails },
      ],
    }).compile();
    service = module.get(MagicLinkService);
  });

  const account = (pending: number) => ({
    id: 7,
    name: 'Ana',
    _count: { magicLinks: pending },
  });

  it('emails a token and stores only its hash', async () => {
    user.findUnique.mockResolvedValue(account(0));
    await service.create(email);
    const { token } = emails.publish.mock.calls[0][0].data;
    const { data } = magicLink.create.mock.calls[0][0];
    expect(token.length).toBeGreaterThan(40);
    expect(JSON.stringify(data)).not.toContain(token);

    magicLink.delete.mockResolvedValue({ userId: 7, email, user: { email } });
    await service.signIn(token);
    expect(magicLink.delete.mock.calls[0][0].where.tokenHash).toBe(
      data.tokenHash,
    );
    expect(tokens.issue).toHaveBeenCalledWith('7', { method: 'magic-link' });
  });

  it('sends nothing to an unknown address or past the limit', async () => {
    user.findUnique.mockResolvedValueOnce(null);
    await service.create(email);
    user.findUnique.mockResolvedValueOnce(account(3));
    await service.create(email);
    expect(magicLink.create).not.toHaveBeenCalled();
    expect(emails.publish).not.toHaveBeenCalled();
  });

  it('refuses a used link, and one sent to an old address', async () => {
    magicLink.delete.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('gone', {
        code: 'P2025',
        clientVersion: '7',
      }),
    );
    await expect(service.signIn('t')).rejects.toThrow(UnauthorizedException);
    magicLink.delete.mockResolvedValueOnce({
      userId: 7,
      email,
      user: { email: 'new@example.com' },
    });
    await expect(service.signIn('t')).rejects.toThrow(UnauthorizedException);
    expect(tokens.issue).not.toHaveBeenCalled();
  });
});
