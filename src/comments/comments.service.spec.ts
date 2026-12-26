import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmailQueueService } from '../email-queue/email-queue.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CommentsService } from './comments.service.js';

describe('CommentsService', () => {
  const person = (id: number) => ({
    id,
    email: `user${id}@example.com`,
    name: `User ${id}`,
  });
  const post = { findUnique: vi.fn() };
  const comment = { findUnique: vi.fn(), create: vi.fn() };
  const emails = { publish: vi.fn() };
  let service: CommentsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: PrismaService, useValue: { post, comment } },
        { provide: EmailQueueService, useValue: emails },
      ],
    }).compile();
    service = module.get(CommentsService);
    comment.create.mockImplementation(({ data }) =>
      Promise.resolve({ ...data, id: 9, author: person(data.authorId) }),
    );
  });

  /** Who is told what when `author` comments on user 1's post. */
  async function told(author: number, repliedTo?: number, published = true) {
    post.findUnique.mockResolvedValue({
      title: 'Hi',
      slug: 'hi',
      published,
      author: person(1),
    });
    comment.findUnique.mockResolvedValue(
      repliedTo ? { author: person(repliedTo) } : null,
    );
    await service.create(author, {
      content: 'Nice',
      postId: 5,
      parentId: repliedTo && 8,
    });
    return emails.publish.mock.calls.map(([m]) => [m.type, m.to.email]);
  }

  it('throws when the comment does not exist', async () => {
    comment.findUnique.mockResolvedValue(null);
    await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
  });

  it('tells the post author about a comment', async () => {
    expect(await told(2)).toEqual([['comment.created', 'user1@example.com']]);
  });

  it('tells both the commenter and the post author about a reply', async () => {
    expect(await told(3, 2)).toEqual([
      ['comment.replied', 'user2@example.com'],
      ['comment.created', 'user1@example.com'],
    ]);
  });

  it('sends one email when the reply is to the post author', async () => {
    expect(await told(2, 1)).toEqual([
      ['comment.replied', 'user1@example.com'],
    ]);
  });

  it('tells nobody about their own comment or a draft', async () => {
    expect(await told(1)).toEqual([]);
    expect(await told(1, 1)).toEqual([]);
    expect(await told(1, 2, false)).toEqual([]);
  });

  it('refuses a reply to a comment that is not on the post', async () => {
    post.findUnique.mockResolvedValue({ published: true, author: person(1) });
    comment.findUnique.mockResolvedValue(null);
    await expect(
      service.create(2, { content: 'Hi', postId: 5, parentId: 8 }),
    ).rejects.toThrow(NotFoundException);
    expect(comment.findUnique.mock.calls[0][0].where).toEqual({
      id: 8,
      postId: 5,
    });
    expect(comment.create).not.toHaveBeenCalled();
  });
});
