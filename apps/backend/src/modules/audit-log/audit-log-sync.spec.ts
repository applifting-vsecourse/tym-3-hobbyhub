// The frontend repeats the audit log's actions and target types by hand, and
// its schema refuses the whole page over a single one it does not know. This
// compares its lists and translations with the ones the server writes.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES,
} from '@/shared/audit-log/audit-log';

const FRONTEND_SRC = join(__dirname, '../../../../frontend/src');

const schemas = readFileSync(
  join(FRONTEND_SRC, 'features/admin/api/auditLogSchemas.ts'),
  'utf8',
);

const enumValuesOf = (schemaName: string): string[] => {
  const values = new RegExp(
    `const ${schemaName} = z\\.enum\\(\\[([^\\]]*)\\]\\)`,
  ).exec(schemas)?.[1];
  if (values === undefined) throw new Error(`No z.enum named ${schemaName}`);
  return [...values.matchAll(/"([^"]+)"/g)].map((match) => match[1] ?? '');
};

type Translations = {
  admin: {
    auditLog: {
      actions: Record<string, string>;
      targets: Record<string, string>;
      filter: { targets: Record<string, string> };
    };
  };
};

// Czech is the frontend's default language; a frontend test keeps English in step with it.
const { auditLog } = (
  JSON.parse(
    readFileSync(join(FRONTEND_SRC, 'i18n/locales/cs/common.json'), 'utf8'),
  ) as Translations
).admin;

describe('audit log on the frontend', () => {
  it('knows and translates exactly the actions the server writes', () => {
    const actions = [...AUDIT_ACTIONS].sort();

    expect(enumValuesOf('auditActionSchema').sort()).toEqual(actions);
    expect(Object.keys(auditLog.actions).sort()).toEqual(actions);
  });

  it('knows and translates exactly the target types the server writes', () => {
    const targetTypes = [...AUDIT_TARGET_TYPES].sort();

    expect(enumValuesOf('auditTargetTypeSchema').sort()).toEqual(targetTypes);
    expect(Object.keys(auditLog.targets).sort()).toEqual(targetTypes);
    expect(Object.keys(auditLog.filter.targets).sort()).toEqual(targetTypes);
  });
});
