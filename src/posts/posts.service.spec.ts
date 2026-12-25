import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PostsService } from './posts.service.js';

describe('PostsService', () => {
  const post = { create: vi.fn(), findUnique: vi.fn() };
  const input = { title: 'Olá, Mundo!', content: 'Text' };
  const slugTaken = new Prisma.PrismaClientKnownRequestError('taken', {
    code: 'P2002',
    clientVersion: 'test',
  });
  let service: PostsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [PostsService, { provide: PrismaService, useValue: { post } }],
    }).compile();
    service = module.get(PostsService);
  });

  const savedSlug = (call: number) => post.create.mock.calls[call][0].data.slug;

  it('makes the slug from the title', async () => {
    await service.create(1, input);
    expect(savedSlug(0)).toBe('ola-mundo');
  });

  it('falls back when the title has no usable characters', async () => {
    await service.create(1, { ...input, title: '你好' });
    expect(savedSlug(0)).toBe('post');
  });

  it('adds a suffix when a generated slug is taken', async () => {
    post.create.mockRejectedValueOnce(slugTaken);
    await service.create(1, input);
    expect(savedSlug(1)).toMatch(/^ola-mundo-[0-9a-f]{8}$/);
  });

  it('does not change a slug the caller chose', async () => {
    post.create.mockRejectedValueOnce(slugTaken);
    await expect(service.create(1, { ...input, slug: 'mine' })).rejects.toBe(
      slugTaken,
    );
    expect(post.create).toHaveBeenCalledTimes(1);
  });

  it('finds a post by slug', async () => {
    post.findUnique.mockResolvedValue({ id: 1, slug: 'ola-mundo' });
    expect(await service.findBySlug('ola-mundo')).toMatchObject({ id: 1 });
    expect(post.findUnique.mock.calls[0][0].where).toEqual({
      slug: 'ola-mundo',
      OR: [{ published: true }],
    });
  });

  it('lets an author read their own drafts', async () => {
    post.findUnique.mockResolvedValue({ id: 1 });
    await service.findBySlug('draft', 7);
    expect(post.findUnique.mock.calls[0][0].where.OR).toContainEqual({
      authorId: 7,
    });
  });

  it('throws when no post has the slug', async () => {
    post.findUnique.mockResolvedValue(null);
    await expect(service.findBySlug('nope')).rejects.toThrow(NotFoundException);
  });
});
