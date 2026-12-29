import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';

const layer = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export default tseslint.config(
  {
    ignores: ['.app/**', 'playwright-report/**', 'test-results/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // https://playwright.dev/docs/best-practices, as far as a linter can tell.
    ...playwright.configs['flat/recommended'],
    files: ['tests/**', 'pages/**', 'fixtures/**'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/no-raw-locators': 'error',
      'playwright/no-nth-methods': 'error',
      'playwright/no-get-by-title': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/no-skipped-test': 'error',
      'playwright/prefer-web-first-assertions': 'error',
    },
  },
  // Who may use whom. A test tells a story; where a button is, how data are
  // made and where the servers run is said once, in the layer that owns it.
  layer(
    ['tests/**'],
    [
      {
        group: ['@playwright/test', 'pg'],
        message: 'Take `test` and `expect` from fixtures/test.ts.',
      },
      {
        group: ['**/environment/**', '**/data/api*', '**/data/database*'],
        message: 'Prepare data through data/scenarios.ts and the fixtures.',
      },
      {
        group: ['**/pages/**'],
        message: 'Open the app with the `openApp` fixture.',
      },
    ],
  ),
  {
    files: ['tests/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.property.name=/^(getBy|locator$)/]',
          message: 'Locators belong to a page object in pages/.',
        },
      ],
    },
  },
  layer(
    ['pages/**'],
    [
      {
        group: ['**/data/**', '**/environment/**', '**/fixtures/**'],
        message: 'A page object knows the screen only.',
      },
    ],
  ),
  layer(
    ['data/**'],
    [
      {
        group: ['**/pages/**', '**/fixtures/**'],
        message: 'Data are prepared without the UI.',
      },
    ],
  ),
  eslintConfigPrettier,
);
