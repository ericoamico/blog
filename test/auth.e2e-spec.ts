import { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('Sign-in (e2e, without a database)', () => {
  const hasher = new PasswordHasher({ logN: 10 });
  const user = { findUnique: vi.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const passwordHash = await hasher.hash('right-password');
    user.findUnique.mockResolvedValue({ id: 1, passwordHash });
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ user })
      .overrideProvider(PasswordHasher)
      .useValue(hasher)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('rejects writes without a token', () =>
    request(app.getHttpServer()).post('/posts').send({}).expect(401));

  it('signs in and accepts the token', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/auth/sign-in')
      .send({ email: 'ana@example.com', password: 'right-password' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/auth/me')
      .auth(body.accessToken, { type: 'bearer' })
      .expect(200);
  });
});
