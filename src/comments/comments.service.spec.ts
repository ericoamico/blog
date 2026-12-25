import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { CommentsService } from './comments.service.js';

describe('CommentsService', () => {
  it('throws when the comment does not exist', async () => {
    const comment = { findUnique: vi.fn().mockResolvedValue(null) };
    const module = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: PrismaService, useValue: { comment } },
      ],
    }).compile();

    await expect(module.get(CommentsService).findOne(1)).rejects.toThrow(
      NotFoundException,
    );
  });
});
