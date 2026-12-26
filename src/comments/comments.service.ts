import { Injectable, NotFoundException } from '@nestjs/common';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import type { EmailMessage } from '../email-queue/email-message.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { visibleTo } from '../posts/posts.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

const withAuthor = {
  author: { select: { id: true, username: true, name: true } },
} as const;

interface Recipient {
  id: number;
  email: string;
  name: string;
}

const recipient = { select: { id: true, email: true, name: true } } as const;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: EmailQueueService,
  ) {}

  async create(
    authorId: number,
    { content, postId, parentId }: CreateCommentDto,
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId, ...visibleTo(authorId) },
      select: { title: true, slug: true, published: true, author: recipient },
    });
    if (!post) throw new NotFoundException('Post not found');
    const parent = parentId
      ? await this.prisma.comment.findUnique({
          where: { id: parentId, postId },
          select: { author: recipient },
        })
      : null;
    if (parentId && !parent) throw new NotFoundException('Comment not found');

    const comment = await this.prisma.comment.create({
      data: { content, postId, authorId, parentId },
      include: withAuthor,
    });
    // Drafts are visible only to their author, so there is nobody to tell.
    if (post.published) {
      await this.notify(comment, post, parent?.author);
    }
    return comment;
  }

  /** One email per person, and none about your own comment. */
  private async notify(
    comment: { authorId: number; content: string; author: { name: string } },
    post: { title: string; slug: string; author: Recipient },
    repliedTo?: Recipient,
  ) {
    const data = {
      postTitle: post.title,
      postSlug: post.slug,
      authorName: comment.author.name,
      content: comment.content,
    };
    const messages: EmailMessage[] = [];
    if (repliedTo && repliedTo.id !== comment.authorId) {
      const to = { email: repliedTo.email, name: repliedTo.name };
      messages.push({ type: 'comment.replied', to, data });
    }
    if (
      post.author.id !== comment.authorId &&
      post.author.id !== repliedTo?.id
    ) {
      const to = { email: post.author.email, name: post.author.name };
      messages.push({ type: 'comment.created', to, data });
    }
    await Promise.all(messages.map((message) => this.emails.publish(message)));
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
