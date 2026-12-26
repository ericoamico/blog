import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { MagicLinkService } from './magic-link.service.js';
import { JwtAuth } from './jwt-auth.provider.js';

@Module({
  imports: [
    // Also registers a global guard: routes need sign-in unless @Public().
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_SECRET'),
          ttl: '12h',
        },
        refreshToken: false,
      }),
    }),
    // Per IP address, on the routes that use ThrottlerGuard.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, MagicLinkService, JwtAuth],
})
export class AuthModule {}
