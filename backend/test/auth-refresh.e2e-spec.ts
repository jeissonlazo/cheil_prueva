import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { PrismaService } from './../src/database/prisma.service.js';

describe('Refresh tokens (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `refresh-check-${Date.now()}@example.com`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, app.get(ConfigService));
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  function getCookieHeader(res: request.Response): string {
    const header = res.headers['set-cookie'];
    return Array.isArray(header) ? (header[0] ?? '') : (header ?? '');
  }

  function getCookieValue(res: request.Response): string {
    const header = getCookieHeader(res);
    const pair = header.split(';')[0] ?? '';
    return pair.split('=').slice(1).join('=');
  }

  it('emite, rota, detecta reutilización y revoca la cookie de refresh', async () => {
    const server = app.getHttpServer();

    const register = await request(server).post('/api/v1/auth/register').send({
      email,
      password: 'Original123!',
      firstName: 'Refresh',
      lastName: 'Check',
    });
    expect(register.status).toBe(201);
    const registerCookieHeader = getCookieHeader(register);
    expect(registerCookieHeader).toContain('HttpOnly');
    expect(registerCookieHeader).toContain('Path=/api/v1/auth');
    const firstRefreshToken = getCookieValue(register);
    const firstAccessToken = (register.body as { accessToken: string })
      .accessToken;

    const refresh = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `nts_refresh_token=${firstRefreshToken}`);
    expect(refresh.status).toBe(200);
    const secondRefreshToken = getCookieValue(refresh);
    const newAccessToken = (refresh.body as { accessToken: string })
      .accessToken;
    expect(secondRefreshToken).not.toBe(firstRefreshToken);
    expect(newAccessToken).not.toBe(firstAccessToken);

    const me = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newAccessToken}`);
    expect(me.status).toBe(200);

    // Reutilizar un token ya rotado revoca la familia completa.
    const reuse = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `nts_refresh_token=${firstRefreshToken}`);
    expect(reuse.status).toBe(401);

    const afterReuse = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `nts_refresh_token=${secondRefreshToken}`);
    expect(afterReuse.status).toBe(401);

    const login = await request(server)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Original123!' });
    expect(login.status).toBe(200);
    const loginRefreshToken = getCookieValue(login);

    const logout = await request(server)
      .post('/api/v1/auth/logout')
      .set('Cookie', `nts_refresh_token=${loginRefreshToken}`);
    expect(logout.status).toBe(204);
    expect(getCookieHeader(logout)).toContain('Expires=Thu, 01 Jan 1970');

    const afterLogout = await request(server)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `nts_refresh_token=${loginRefreshToken}`);
    expect(afterLogout.status).toBe(401);
  });
});
