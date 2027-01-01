import { randomUUID } from 'node:crypto';
import { AppModule } from '@/app.module';
import { configureApp } from '@/app.setup';
import { ConsoleMailerAdapterFactory } from '@/core/email/adapters/console-mailer/console-mailer.adapter.factory';
import { PrismaService } from '@/core/prisma/prisma.service';
import { createUser } from '@/scripts/seed/seed/create-user';
import { BetterAuth } from '@/shared/auth/providers/better-auth.provider';
import { Config } from '@/shared/config/config.service';
import { MockPaymentGateway } from '@/shared/payment-gateway/mock-payment-gateway';
import { PaymentGateway } from '@/shared/payment-gateway/payment-gateway';
import { INestApplication } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import type { Test as HttpCall } from 'supertest';

// #367: the whole application against the test database, set up the way
// `main.ts` does it, so a request goes through BetterAuth, the guards, the
// controller and the response DTO. Only with DB_TESTS (it needs Postgres).

export type HttpTestApp = {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  /** A request under `/api` as the given person; without one, not signed in. */
  send: (
    person: TestUser | undefined,
    method: HttpMethod,
    path: string,
    body?: object,
  ) => HttpCall;
  /** A signed-up person with a verified e-mail and the cookie of their session. */
  aSignedInUser: (
    name: string,
    details?: { gender?: 'MALE' | 'FEMALE'; birthYear?: number },
  ) => Promise<TestUser>;
  /** An activity nobody but the test uses, so nobody else's data matches it. */
  anActivity: () => Promise<string>;
  /** Removes the people, their events, groups and payments, and the activities. */
  close: () => Promise<void>;
};

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export type TestUser = { id: string; email: string; cookie: string };

// Every background job (the e-mail poller, renewals and refunds, reminders,
// calls to rate, free-seat notices) goes through the whole database, which on a
// developer's machine holds more than the test's rows: it would fail renewals
// paid through Stripe or swallow waiting e-mails. They all start from this one
// hook, `@nestjs/schedule` mounting the `@Cron` methods included, so without it
// none runs. A test that wants a job calls its `tick()`.
const withoutBackgroundJobs = (app: INestApplication): void => {
  const discovery = app.get(DiscoveryService, { strict: false });
  for (const wrapper of discovery.getProviders()) {
    const instance: unknown = wrapper.instance;
    if (
      typeof instance === 'object' &&
      instance !== null &&
      'onApplicationBootstrap' in instance
    ) {
      instance.onApplicationBootstrap = undefined;
    }
  }
};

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
    // Whatever STRIPE_SECRET_KEY the env file holds, no test calls Stripe.
    .overrideProvider(PaymentGateway)
    .useFactory({
      factory: (mock: MockPaymentGateway) => mock,
      inject: [MockPaymentGateway],
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: ['error'] });
  configureApp(app);
  withoutBackgroundJobs(app);
  await app.init();

  const prisma = app.get(PrismaService);
  const betterAuth = app.get<BetterAuth>('BetterAuth');
  const config = app.get(Config);
  const userIds: string[] = [];
  const categoryIds: string[] = [];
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

  const send: HttpTestApp['send'] = (person, method, path, body) => {
    const call = http()[method](`/api${path}`);
    if (person) void call.set('cookie', person.cookie);
    return body ? call.send(body) : call;
  };

  const anActivity = async (): Promise<string> => {
    const suffix = randomUUID().slice(0, 8);
    const activity = await prisma.activity.create({
      data: {
        name: `http-${suffix}`,
        icon: 'florbal',
        defaultMinParticipants: 2,
        defaultMaxParticipants: 10,
        category: {
          create: {
            name: `http-${suffix}`,
            icon: `http-${suffix}`,
            order: Math.floor(Math.random() * 2_000_000_000),
          },
        },
      },
    });
    categoryIds.push(activity.categoryId);
    return activity.id;
  };

  const close = async (): Promise<void> => {
    // A payment outlives its user (ADR-0036) and a group its owner; an event
    // would not let its organizer go.
    const ofOurs = { in: userIds };
    await prisma.payment.deleteMany({ where: { userId: ofOurs } });
    await prisma.event.deleteMany({ where: { organizerId: ofOurs } });
    await prisma.group.deleteMany({
      where: { memberships: { some: { userId: ofOurs } } },
    });
    await prisma.user.deleteMany({ where: { id: ofOurs } });
    await prisma.activity.deleteMany({
      where: { categoryId: { in: categoryIds } },
    });
    await prisma.activityCategory.deleteMany({
      where: { id: { in: categoryIds } },
    });
    await app.close();
  };

  return { app, prisma, http, send, aSignedInUser, anActivity, close };
}
