import { readdirSync } from 'node:fs';
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const modules = readdirSync(new URL('./src/modules', import.meta.url), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      'prisma/**',
      'src/generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/explicit-function-return-type': 'warn',
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    // DTOs are presentation-layer types. Only files that own the HTTP boundary
    // (controllers and the DTOs themselves) may reference them. Anywhere else
    // should depend on domain types instead.
    files: ['src/**/*.ts'],
    ignores: [
      'src/**/*.controller.ts',
      'src/**/controllers/**',
      'src/**/dto/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./',
              message:
                'Use the `@/` alias instead of climbing out of the folder with `../`. Relative imports are fine for siblings (`./`).',
            },
            {
              group: ['**/dto/**', '**/*.dto'],
              message:
                'DTOs are presentation-layer types and must only be imported by controllers (or other DTOs). Depend on the domain type instead.',
            },
          ],
        },
      ],
    },
  },
  {
    // Controllers and DTOs are exempt from the rule above, so the relative-import
    // ban is restated for them: a later config replaces the rule, never merges.
    files: ['src/**/*.controller.ts', 'src/**/controllers/**', 'src/**/dto/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\./',
              message:
                'Use the `@/` alias instead of climbing out of the folder with `../`. Relative imports are fine for siblings (`./`).',
            },
          ],
        },
      ],
    },
  },
  ...modules.flatMap((name) => {
    // A DTO is the HTTP contract of its own module. One that several modules
    // use lives in `src/shared/dto/`; a module never imports another module's
    // DTOs. A later config replaces the rule, so the relative-import ban is
    // restated, and so is the layer ban for the files that are not HTTP.
    const relativeImports = {
      regex: '^\\.\\./',
      message:
        'Use the `@/` alias instead of climbing out of the folder with `../`. Relative imports are fine for siblings (`./`).',
    };
    const foreignDtos = {
      group: [
        '@/modules/*/controllers/dto/**',
        `!@/modules/${name}/controllers/dto/**`,
      ],
      message:
        'A DTO is the HTTP contract of its own module. Move one that several modules use to `src/shared/dto/`.',
    };
    const httpLayer = [
      `src/modules/${name}/**/*.controller.ts`,
      `src/modules/${name}/controllers/**`,
      `src/modules/${name}/**/dto/**`,
    ];
    return [
      {
        // The HTTP layer of the module: its own DTOs are fine.
        files: httpLayer,
        ignores: [`src/modules/${name}/**/*.spec.ts`],
        rules: {
          'no-restricted-imports': [
            'error',
            { patterns: [relativeImports, foreignDtos] },
          ],
        },
      },
      {
        // Services, repositories and `domain/` keep the ban on every DTO from the
        // block above; this one must not lift it.
        files: [`src/modules/${name}/**/*.ts`],
        ignores: [...httpLayer, `src/modules/${name}/**/*.spec.ts`],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                relativeImports,
                foreignDtos,
                {
                  group: ['**/dto/**', '**/*.dto'],
                  message:
                    'DTOs are presentation-layer types and must only be imported by controllers (or other DTOs). Depend on the domain type instead.',
                },
              ],
            },
          ],
        },
      },
    ];
  }),
  eslintConfigPrettier,
);
