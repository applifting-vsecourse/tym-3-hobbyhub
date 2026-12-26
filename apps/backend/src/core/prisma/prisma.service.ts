import { PrismaClient } from '@/generated/prisma/client';
import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';

// Prisma 7 connects through a driver adapter rather than a `url` in the schema,
// so the connection string is read here. CLI commands (migrate, studio) read it
// from prisma.config.ts instead.
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnApplicationShutdown
{
  constructor() {
    super({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  // The last step of a stop, not `onModuleDestroy`: until then the requests in
  // flight and the e-mail being sent still need the database.
  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }
}
