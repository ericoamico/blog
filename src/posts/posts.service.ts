import { randomBytes } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';
import { slugify } from './slugify.js';

const withAuthor = {
  author: { select: { id: true, username: true, name: true } },
} as const;

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: number, { slug, ...fields }: CreatePostDto) {
    const data = { ...fields, authorId };
    if (slug) return this.insert({ ...data, slug });

    const base = slugify(data.title) || 'post';
    try {
      return await this.insert({ ...data, slug: base });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Another post has this title: keep the slug readable but distinct.
      const suffix = randomBytes(4).toString('hex');
      return this.insert({ ...data, slug: `${base}-${suffix}` });
    }
  }

  /** Published posts, plus the reader's own drafts. */
  findAll(readerId?: number) {
    return this.prisma.post.findMany({
      where: visibleTo(readerId),
      include: withAuthor,
      orderBy: { id: 'desc' },
    });
  }

  async findBySlug(slug: string, readerId?: number) {
    const post = await this.prisma.post.findUnique({
      where: { slug, ...visibleTo(readerId) },
      include: withAuthor,
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  // Someone else's post is simply not found.
  update(id: number, authorId: number, data: UpdatePostDto) {
    return this.prisma.post.update({
      where: { id, authorId },
      data,
      include: withAuthor,
    });
  }

  remove(id: number, authorId: number) {
    return this.prisma.post.delete({
      where: { id, authorId },
      include: withAuthor,
    });
  }

  private insert(data: Prisma.PostUncheckedCreateInput) {
    return this.prisma.post.create({ data, include: withAuthor });
  }
}

/** Drafts are visible only to their author. */
export function visibleTo(readerId?: number) {
  return {
    OR: [
      { published: true },
      ...(readerId === undefined ? [] : [{ authorId: readerId }]),
    ],
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
