import { createHash, randomBytes } from 'node:crypto';
import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

// The email says 15 minutes: see ../blog-email-jobs/src/templates.ts.
const TTL_MS = 15 * 60_000;
/** Unused links an account can have, so nobody can flood its inbox. */
const MAX_PENDING = 3;

// Not the package's MagicLinkService: it signs in with its own cookie session,
// and this API issues bearer tokens, which the front end keeps in its cookie.
@Injectable()
export class MagicLinkService {
  private readonly logger = new Logger(MagicLinkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly emails: EmailQueueService,
  ) {}

  /**
   * Returns before looking the address up, so neither the answer nor its
   * timing reveals who has an account.
   */
  request(email: string): void {
    this.create(email).catch((error: unknown) =>
      this.logger.error(`Could not create a magic link: ${String(error)}`),
    );
  }

  async create(email: string): Promise<void> {
    const now = new Date();
    await this.prisma.magicLink.deleteMany({
      where: { expiresAt: { lte: now } },
    });
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        _count: { select: { magicLinks: true } },
      },
    });
    if (!user || user._count.magicLinks >= MAX_PENDING) return;

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + TTL_MS);
    await this.prisma.magicLink.create({
      data: { tokenHash: hash(token), email, userId: user.id, expiresAt },
    });
    await this.emails.publish({
      type: 'magic-link.requested',
      to: { email, name: user.name },
      data: { token, expiresAt: expiresAt.toISOString() },
    });
  }

  async signIn(token: string) {
    const link = await this.consume(token);
    // The account may have changed its address since the link was sent.
    if (!link || link.user.email !== link.email) {
      throw new UnauthorizedException('Invalid or expired link');
    }
    return this.tokens.issue(String(link.userId), { method: 'magic-link' });
  }

  /** Deletes as it reads, so a link works only once. */
  private async consume(token: string) {
    try {
      return await this.prisma.magicLink.delete({
        where: { tokenHash: hash(token), expiresAt: { gt: new Date() } },
        select: {
          userId: true,
          email: true,
          user: { select: { email: true } },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return null;
      }
      throw error;
    }
  }
}

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
