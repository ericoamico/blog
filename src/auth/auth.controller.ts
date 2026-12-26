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
import {
  MagicLinkSignInDto,
  RequestMagicLinkDto,
} from './dto/magic-link.dto.js';
import { SignInDto } from './dto/sign-in.dto.js';
import { MagicLinkService } from './magic-link.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly magicLinks: MagicLinkService,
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

  /** The same answer whether or not the address has an account. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('magic-link')
  @HttpCode(202)
  requestMagicLink(@Body() body: RequestMagicLinkDto) {
    this.magicLinks.request(body.email);
    return { ok: true };
  }

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('magic-link/sign-in')
  @HttpCode(200)
  signInWithMagicLink(@Body() body: MagicLinkSignInDto) {
    return this.magicLinks.signIn(body.token);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
