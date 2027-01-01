import fs from "node:fs"
import path from "node:path"
import { fixupConfigRules } from "@eslint/compat"
import js from "@eslint/js"
import pluginQuery from "@tanstack/eslint-plugin-query"
import pluginRouter from "@tanstack/eslint-plugin-router"
import i18next from "eslint-plugin-i18next"
import importPlugin from "eslint-plugin-import"
import jsxA11y from "eslint-plugin-jsx-a11y"
import pluginReact from "eslint-plugin-react"
import pluginReactHooks from "eslint-plugin-react-hooks"
import globals from "globals"
import tseslint from "typescript-eslint"

const FEATURES_DIR = "./src/features"

// Bulletproof React: each feature can only import from itself.
const featureZones = (() => {
  if (!fs.existsSync(FEATURES_DIR)) return []
  return fs
    .readdirSync(FEATURES_DIR)
    .filter((entry) => fs.statSync(path.join(FEATURES_DIR, entry)).isDirectory())
    .map((feature) => ({
      target: `${FEATURES_DIR}/${feature}`,
      from: FEATURES_DIR,
      except: [`./${feature}`],
    }))
})()

const typescriptRules = {
  "@typescript-eslint/consistent-type-definitions": ["error", "type"],
  "@typescript-eslint/no-misused-promises": [2, { checksVoidReturn: { attributes: false } }],
  "@typescript-eslint/consistent-type-imports": ["warn", { fixStyle: "inline-type-imports" }],
  "@typescript-eslint/no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      varsIgnorePattern: "^_",
      caughtErrorsIgnorePattern: "^_",
    },
  ],
  "@typescript-eslint/naming-convention": [
    "error",
    {
      selector: "variable",
      types: ["boolean"],
      format: ["PascalCase"],
      prefix: ["is", "should", "has", "can", "did", "will", "does"],
    },
    {
      selector: "parameter",
      types: ["boolean"],
      format: ["PascalCase"],
      prefix: ["is", "should", "has", "can", "did", "will", "does"],
      filter: { regex: "^(asChild|prev|required|rememberMe)$", match: false },
    },
  ],
  "@typescript-eslint/only-throw-error": "off",
}

const noDoubleNegation = {
  selector: "UnaryExpression[operator='!'][argument.type='UnaryExpression'][argument.operator='!']",
  message: "Don't use double negation (!!). Use Boolean() instead.",
}

// DESIGN.md › Spacing: a padding, margin, gap or space step off the scale
// 0, 1, 2, 3, 4, 6, 8, 12, 16 (gap-1.5, py-10, -mt-7, …).
const OFF_SCALE_SPACING =
  "/(^|[\\s:])-?(p|m|gap|space)(-[xy]|[xytblrse])?-(?!(0|1|2|3|4|6|8|12|16|px)(\\s|$))[0-9.]+(\\s|$)/"
const offScaleSpacing = (node) => ({
  selector: `${node}=${OFF_SCALE_SPACING}]`,
  message:
    "Off-scale spacing: DESIGN.md allows 0, 1, 2, 3, 4, 6, 8, 12, 16 on screens. Geometry finer than the scale belongs in components/hobbyhub.",
})

const commonRules = {
  "no-console": ["warn", { allow: ["warn", "error"] }],
  "no-restricted-syntax": ["error", noDoubleNegation],
  curly: ["error", "multi-line"],
  "no-restricted-imports": [
    "error",
    {
      paths: [
        {
          name: "@/components/ui/form",
          importNames: ["Form"],
          message:
            "Build forms with AppForm from @/components/form/AppForm: it is the form element, the provider and the unsaved-changes guard in one.",
        },
        {
          name: "react",
          importNames: ["default"],
          message:
            "Default React import is not necessary for JSX to work. Use named imports (e.g. `import { useEffect } from 'react'`).",
        },
      ],
      patterns: [
        {
          group: ["..*"],
          message:
            "Avoid using relative imports except sibling files. Use absolute imports instead.",
        },
      ],
    },
  ],
}

const importRules = {
  "import/no-unresolved": "error",
  "import/no-cycle": "error",
  "import/no-restricted-paths": [
    "error",
    {
      zones: [
        ...featureZones,
        {
          target: FEATURES_DIR,
          from: ["./src/app", "./src/routes"],
          except: ["./routes.ts"],
        },
        {
          target: ["./src/components", "./src/config", "./src/hooks", "./src/lib"],
          from: ["./src/features", "./src/app"],
          except: ["./routes.ts"],
        },
      ],
    },
  ],
}

export default [
  {
    ignores: [
      "build/**",
      "dist/**",
      "src/routeTree.gen.ts",
      // Vendored shadcn/ui primitives follow upstream conventions
      // (default React import, interface for props) that diverge from
      // the project's lint rules.
      "src/components/ui/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  ...fixupConfigRules(pluginReact.configs.flat.recommended),
  ...fixupConfigRules(jsxA11y.flatConfigs.recommended),
  ...pluginQuery.configs["flat/recommended"],
  ...pluginRouter.configs["flat/recommended"],
  ...fixupConfigRules(importPlugin.flatConfigs.recommended),
  {
    languageOptions: {
      ...pluginReact.configs.flat.recommended.languageOptions,
      ...jsxA11y.flatConfigs.recommended.languageOptions,
      globals: {
        ...globals.serviceworker,
        ...globals.browser,
      },
      parserOptions: {
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    plugins: { "react-hooks": pluginReactHooks },
    settings: {
      react: { version: "detect" },
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: ["./tsconfig.json"],
        },
      },
    },
    rules: {
      ...pluginReactHooks.configs.recommended.rules,
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      ...typescriptRules,
      ...commonRules,
      ...importRules,
    },
  },
  {
    // A component does one thing; a long one is a sign it does several (CLAUDE.md).
    // A warning, so CI passes while the old ones are split one PR at a time.
    files: ["src/**/*.tsx"],
    ignores: ["src/**/*.test.tsx"],
    rules: {
      "max-lines-per-function": ["warn", { max: 150, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // Most of the event detail is the composition of its page, which splitting
    // would only scatter; reading the URL and the return from payment already live
    // in a hook. A higher limit instead of "off", so the route can't grow unnoticed.
    files: ["src/routes/events/$eventId.tsx"],
    rules: {
      "max-lines-per-function": ["warn", { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // One component per file, named after it (CLAUDE.md). A test keeps its
    // small harness components next to the test that drives them.
    files: ["src/**/*.tsx"],
    ignores: ["src/**/*.test.tsx", "src/test/**"],
    rules: {
      "react/no-multi-comp": "error",
    },
  },
  {
    // User-facing text lives in src/i18n/locales, not in components. A warning
    // for now: untranslated screens are moved over one PR at a time.
    files: ["src/**/*.tsx"],
    ignores: ["src/**/*.test.tsx", "src/features/design-system/**", "src/routes/design-system.tsx"],
    plugins: { i18next },
    rules: {
      "i18next/no-literal-string": [
        "warn",
        {
          mode: "jsx-text-only",
          // Default exclusions (punctuation, digits) plus brand names, which are not translated.
          words: { exclude: ["[0-9!-/:-@[-`{-~]+", "WhatsApp", "Messenger", "Discord", "·", "−"] },
        },
      ],
    },
  },
  {
    // DESIGN.md › Spacing: screens use the scale; components/hobbyhub follows the
    // Figma geometry and components/ui is the kit. Class strings in JSX, cn() and
    // template literals are checked. This object's no-restricted-syntax replaces
    // the one from commonRules for its files, so it lists the !! rule again.
    files: ["src/**/*.tsx"],
    ignores: ["src/**/*.test.tsx", "src/components/hobbyhub/**", "src/components/ui/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        noDoubleNegation,
        offScaleSpacing("Literal[value"),
        offScaleSpacing("TemplateElement[value.raw"),
      ],
    },
  },
]
