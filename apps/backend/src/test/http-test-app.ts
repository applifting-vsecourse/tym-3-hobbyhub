import { randomUUID } from 'node:crypto';
import { AppModule } from '@/app.module';
import { configureApp } from '@/app.setup';
import { ConsoleMailerAdapterFactory } from '@/core/email/adapters/console-mailer/console-mailer.adapter.factory';
import { PrismaService } from '@/core/prisma/prisma.service';
import { createUser } from '@/scripts/seed/seed/create-user';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import { Config } from '@/shared/config/config.service';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';

// #367: the whole application against the test database, set up the way
// `main.ts` does it, so a request goes through BetterAuth, the guards, the
// controller and the response DTO. Only with DB_TESTS (it needs Postgres).

export type HttpTestApp = {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  /** A signed-up person with a verified e-mail and the cookie of their session. */
  aSignedInUser: (
    name: string,
    details?: { gender?: 'MALE' | 'FEMALE'; birthYear?: number },
  ) => Promise<TestUser>;
  close: () => Promise<void>;
};

export type TestUser = { id: string; email: string; cookie: string };

const PASSWORD = 'correct-horse-battery';

export async function createHttpTestApp(): Promise<HttpTestApp> {
  // The e-mails go to the console, whatever SMTP the env file names: the
  // tests send none worth reading, and Mailpit's self-signed certificate is
  // refused outside development (allow-self-signed-smtp.ts).
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider('EmailService')
    .useFactory({ factory: () => ConsoleMailerAdapterFactory.create() })
    .compile();
  const app = moduleRef.createNestApplication({ logger: ['error'] });
  configureApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  const betterAuth = app.get<BetterAuth>('BetterAuth');
  const config = app.get(Config);
  const userIds: string[] = [];
  const http = (): ReturnType<typeof request> => request(app.getHttpServer());

  const aSignedInUser: HttpTestApp['aSignedInUser'] = async (
    name,
    details = {},
  ) => {
    const suffix = randomUUID().slice(0, 8);
    const email = `http-${suffix}@example.com`;
    const user = await createUser(prisma, betterAuth, {
      email,
      password: PASSWORD,
      username: `${name}${suffix}`,
      ...details,
    });
    userIds.push(user.id);
    // The sign-in is rate limited by IP: each person signs in from their own.
    const response = await http()
      .post('/api/auth/sign-in/email')
      .set('origin', config.frontendUrl)
      .set(
        'x-forwarded-for',
        `10.67.${userIds.length % 250}.${Math.floor(Math.random() * 250)}`,
      )
      .send({ email, password: PASSWORD });
    if (response.status !== 200) {
      throw new Error(`Sign-in of ${email} failed: ${response.status}`);
    }
    const setCookie = response.headers['set-cookie'] as unknown as string[];
    const cookie = setCookie.map((value) => value.split(';')[0]).join('; ');
    return { id: user.id, email, cookie };
  };

  const close = async (): Promise<void> => {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  };

  return { app, prisma, http, aSignedInUser, close };
}
