import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { visibleTo } from '../posts/posts.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

const withAuthor = {
  author: { select: { id: true, username: true, name: true } },
} as const;

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authorId: number, { content, postId }: CreateCommentDto) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId, ...visibleTo(authorId) },
      select: { id: true },
    });
    if (!post) throw new NotFoundException('Post not found');
    return this.prisma.comment.create({
      data: { content, postId, authorId },
      include: withAuthor,
    });
  }

  /** Comments on the posts the reader can see. */
  findAll(readerId?: number) {
    return this.prisma.comment.findMany({
      where: { post: visibleTo(readerId) },
      include: withAuthor,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number, readerId?: number) {
    const comment = await this.prisma.comment.findUnique({
      where: { id, post: visibleTo(readerId) },
      include: withAuthor,
    });
    if (!comment) throw new NotFoundException('Comment not found');
    return comment;
  }

  // Someone else's comment is simply not found.
  update(id: number, authorId: number, data: UpdateCommentDto) {
    return this.prisma.comment.update({
      where: { id, authorId },
      data,
      include: withAuthor,
    });
  }

  remove(id: number, authorId: number) {
    return this.prisma.comment.delete({
      where: { id, authorId },
      include: withAuthor,
    });
  }
}
