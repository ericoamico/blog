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
import { PostsService } from './posts.service.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { UpdatePostDto } from './dto/update-post.dto.js';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Post()
  create(@CurrentUser('id') userId: number, @Body() body: CreatePostDto) {
    return this.postsService.create(userId, body);
  }

  @Authenticate({ optional: true })
  @Get()
  findAll(@CurrentUser() reader: User | null) {
    return this.postsService.findAll(reader?.id);
  }

  @Authenticate({ optional: true })
  @Get(':slug')
  findBySlug(@Param('slug') slug: string, @CurrentUser() reader: User | null) {
    return this.postsService.findBySlug(slug, reader?.id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
    @Body() body: UpdatePostDto,
  ) {
    return this.postsService.update(id, userId, body);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.postsService.remove(id, userId);
  }
}
