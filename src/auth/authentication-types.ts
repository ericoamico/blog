import type { User } from '../users/users.service.js';

// Types @CurrentUser(), and issue() without a refresh token.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    refreshTokens: false;
  }
}
