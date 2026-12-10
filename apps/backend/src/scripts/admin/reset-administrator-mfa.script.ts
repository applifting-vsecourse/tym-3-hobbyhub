import { parseArgs } from 'node:util';
import { PrismaService } from '@/core/prisma/prisma.service';
import { normalizeAdministratorEmail } from '@/modules/administrator/domain/administrator';
import { AdministratorRepository } from '@/modules/administrator/repositories/administrator.repository';
import { AdminAuthModule } from '@/shared/admin-auth/admin-auth.module';
import { NestFactory } from '@nestjs/core';

// ADR-0046: resets the second factor of an administrator who lost both the
// authenticator app and the backup codes, when no colleague can do it in the
// administration (they were the last active one).
//
//   pnpm backend admin:reset-mfa --email jana@example.com
//   pnpm admin:reset-mfa:prod --email …   (in the container)
//
// Signs them out everywhere; the next sign-in with the password asks to set
// MFA up again. Nobody in the administration did it, so the audit log has no
// entry; the server's shell history is the record.
const USAGE = 'Usage: admin:reset-mfa --email <e-mail>';

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { email: { type: 'string' } } });
  if (!values.email) {
    console.error(USAGE);
    process.exit(1);
  }
  const email = normalizeAdministratorEmail(values.email);

  const app = await NestFactory.createApplicationContext(AdminAuthModule, {
    logger: ['error', 'warn'],
  });
  try {
    const repository = new AdministratorRepository(app.get(PrismaService));
    const administrator = await repository.findByEmail(email);
    if (!administrator) {
      console.error(`No administrator ${email}.`);
      process.exitCode = 1;
      return;
    }
    const reset = await repository.resetMfa({
      id: administrator.id,
      name: administrator.name,
      adminId: null,
      now: new Date(),
    });
    console.log(
      reset
        ? `Reset MFA of ${email}; they set it up again at the next sign-in.`
        : `Administrator ${email} has no MFA set up, left unchanged.`,
    );
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
