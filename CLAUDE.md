# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

The package manager is Yarn 1 (`yarn.lock`).

- `yarn start:dev`: run in watch mode
- `yarn build`: compile `src/` to `dist/`; `yarn start:prod` runs the result
- `yarn lint`: oxlint, type-aware (floating promises are errors)
- `yarn format`: Prettier, writes in place
- `yarn test`: unit tests; `yarn test:e2e`: e2e tests; `yarn test:cov`: coverage
- One file: `yarn test src/posts/posts.service.spec.ts`. One test: add `-t "should be defined"`

## Architecture

A blog API on NestJS 12 with the Express adapter. `AppModule` imports one module per resource: `users`, `auth`, `posts` and `comments`.

- Sign-in uses `@nestjs/authentication`: `POST /auth/sign-up`, `POST /auth/sign-in` (returns a 12-hour bearer token, no refresh token) and `GET /auth/me`. `AuthModule` registers its global guard, so **every new route needs sign-in** unless marked `@Public()` or `@Authenticate({ optional: true })`. `JwtAuth` reloads the user on every request.
- `ThrottlerGuard` limits sign-up and sign-in to 10 requests a minute per IP address, counted in memory. Behind a proxy, set Express's `trust proxy`, or all clients share one limit.
- Authors come from `@CurrentUser('id')`, never the body. Post and comment writes put `authorId` in the query, so someone else's record is a 404; changing another account is a 403.
- Drafts (`published: false`) and their comments are visible only to the post's author. Use `visibleTo()` from `posts.service.ts` in every query that reads posts or comments.
- `UsersService` has two selections: `publicFields` for anyone (no email) and `userFields` for the owner. `passwordHash` is in neither and is read only by `findCredentials()`; never `include` a whole user. There is no password change route yet, and `PATCH /users/:id` ignores `password`.
- Posts are read by slug (`GET /posts/:slug`), but updated and deleted by id. The slug comes from the title unless given, and doesn't change when the title does.
- `AppModule` registers a global `ValidationPipe` (class-validator DTOs, unknown fields stripped) and `PrismaExceptionFilter`, which turns unique and foreign key violations into 409 and missing records into 404. Services don't need to catch those.
- Deleting a post deletes its comments. Deleting a user who has posts or comments is refused.

- A comment's optional `parentId` is the comment it answers, on the same post. Deleting a comment keeps its answers, with `parentId` null.
- `POST /auth/magic-link` always answers 202, and `POST /auth/magic-link/sign-in` trades the emailed token for a bearer token. Tokens are stored hashed, last 15 minutes and work once.
- Emails go through `EmailQueueService.publish()`, which never throws. Without `EMAIL_QUEUE_URL` it does nothing.

Vitest globals (`describe`, `it`, `expect`, `vi`) are enabled; specs don't import them.

## Front end

The React front end lives in `../front-blog` (its own Git repository, run with Bun; see its `README.md`). It is served at `blog.tempsharing.com.br` and calls this API at `blog-api.tempsharing.com.br`.

**When a change here affects what the API accepts or returns, apply it in the front end too, in the same task**, without waiting to be asked. A change with no effect on the API's contract needs nothing there.

- `src/types.ts` mirrors the response shapes; update it with any field change.
- `server/api.ts` proxies `/api/*` and only lets through the routes in `ALLOWED`. A new route is a 404 in the browser until it is added there.
- `/api/session` in the same file wraps `POST /auth/sign-in` and `GET /auth/me`, and `/api/session/magic-link` wraps `POST /auth/magic-link/sign-in`, and they keep `accessToken` in an HttpOnly cookie.
- `src/api.ts` turns HTTP statuses into messages in Portuguese. Forms repeat the DTO limits (lengths, username pattern): keep both in step.
- `server/pages.ts` and `server/feeds.ts` also read `/posts`.
- Check it with `bun run typecheck` and `bun test` in `../front-blog`.

The two are committed and deployed separately, and only when the user asks. Deploy the API first when the front end needs something new from it. When removing or renaming something the front end uses, deploy a front end that no longer needs it first.

Both run on Hyze Cloud. **`hyze deploy` picks the app from the `.hyzerc.json` of the current directory, not of the path it is given**, so `hyze deploy ../front-blog` from here would replace the API with the front end. Always enter each directory:

```bash
(cd /home/super/blog && hyze status && hyze deploy .)         # API: app "blog"
(cd /home/super/front-blog && hyze status && hyze deploy .)   # front end: app "blog-front"
```

`.hyzerc.json` is not committed; on a fresh clone, run `hyze link <appId>` in each (`hyze projects` lists the ids). A deploy does not migrate the database: when there is a new migration, run it on production first (see Prisma).

## Email job

`../blog-email-jobs` reads the SQS queue and sends the emails. `src/email-queue/email-message.ts` mirrors its `src/messages.ts`: change both in the same task, and deploy the job first when adding a message type or field. Publishing needs `EMAIL_QUEUE_URL`, `AWS_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` (see its `README.md`).

## Neon

The app is linked to Neon project `withered-rice-89512135` in organization `org-silent-dew-52975758` (`.neon`, gitignored). `neon.ts` declares the Neon services and branch policy; `neon config plan` previews changes to it and `neon deploy` applies them.

- `.env` holds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`, for the branch named in `NEON_BRANCH`. Develop on `dev`, not `production`. Branches expire after 7 days; recreate one with `neon checkout dev --create`, then run `npx prisma migrate deploy`.
- On a fresh clone, add `JWT_SECRET` to `.env` (`openssl rand -base64 32`; the app won't start without it) and link again with `neon init -y --agent <your agent id> --org-id org-silent-dew-52975758 --project-id withered-rice-89512135`.

## Prisma

Pinned to Prisma 7: `latest` on npm is 8, a different CLI without `prisma migrate` and `prisma generate`. Keep `prisma`, `@prisma/client` and `@prisma/adapter-pg` on the same major.

- The client is generated into `src/generated/prisma` (gitignored). `yarn build` generates it; run `npx prisma generate` before tests or `start:dev` on a fresh clone, and after every schema change (`migrate dev` doesn't do it).
- `PrismaModule` is global: inject `PrismaService` without importing the module. Import types from `../generated/prisma/client.js`, not `@prisma/client`.
- The app connects at startup with the pooled `DATABASE_URL`, so the e2e test needs a reachable database. Unit tests mock `PrismaService`.
- The CLI (`prisma7.config.ts`) uses `DATABASE_URL_UNPOOLED`. Run `npx prisma migrate dev --name <name>` only on a development branch (check `NEON_BRANCH` in `.env`); production gets `npx prisma migrate deploy`.
