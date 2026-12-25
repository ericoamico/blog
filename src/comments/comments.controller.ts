import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import type { User } from '../users/users.service.js';
import { CommentsService } from './comments.service.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Post()
  create(@CurrentUser('id') userId: number, @Body() body: CreateCommentDto) {
    return this.commentsService.create(userId, body);
  }

  @Authenticate({ optional: true })
  @Get()
  findAll(@CurrentUser() reader: User | null) {
    return this.commentsService.findAll(reader?.id);
  }

  @Authenticate({ optional: true })
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() reader: User | null,
  ) {
    return this.commentsService.findOne(id, reader?.id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @Body() body: UpdateCommentDto,
  ) {
    return this.commentsService.update(id, userId, body);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.commentsService.remove(id, userId);
  }
}
