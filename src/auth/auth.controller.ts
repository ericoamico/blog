import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { UsersService, type User } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { SignInDto } from './dto/sign-in.dto.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('sign-up')
  signUp(@Body() body: CreateUserDto) {
    return this.usersService.create(body);
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('sign-in')
  @HttpCode(200)
  signIn(@Body() body: SignInDto) {
    return this.authService.signIn(body);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
