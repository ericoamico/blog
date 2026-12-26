import { Injectable, NotFoundException } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';

// What anyone may see.
const publicFields = {
  id: true,
  username: true,
  name: true,
  createdAt: true,
} as const;

// What the owner sees. Never add passwordHash: these go into responses.
const userFields = {
  id: true,
  email: true,
  username: true,
  name: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type User = Prisma.UserGetPayload<{ select: typeof userFields }>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
    private readonly emails: EmailQueueService,
  ) {}

  async create({ password, ...data }: CreateUserDto) {
    const passwordHash = await this.passwordHasher.hash(password);
    const user = await this.prisma.user.create({
      data: { ...data, passwordHash },
      select: userFields,
    });
    await this.emails.publish({
      type: 'user.created',
      to: { email: user.email, name: user.name },
      data: { username: user.username },
    });
    return user;
  }

  findAll() {
    return this.prisma.user.findMany({
      select: publicFields,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicFields,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** The signed-in user's own record. */
  findById(id: number): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id }, select: userFields });
  }

  /** For sign-in only. */
  findCredentials(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
  }

  update(id: number, data: UpdateUserDto) {
    return this.prisma.user.update({ where: { id }, data, select: userFields });
  }

  remove(id: number) {
    return this.prisma.user.delete({ where: { id }, select: userFields });
  }
}
