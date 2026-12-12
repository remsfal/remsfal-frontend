import globals from 'globals';
import js from '@eslint/js';
import ts from 'typescript-eslint';
import vue from 'eslint-plugin-vue';
import { importX } from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import i18n from '@intlify/eslint-plugin-vue-i18n';
import pluginCypress from 'eslint-plugin-cypress';
import * as jsoncParser from 'jsonc-eslint-parser';
import type { Linter } from 'eslint';

export default [
  {
    files: ['**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts,vue}'],
    languageOptions: {globals: {...globals.browser,},},
  },

  // js
  js.configs.recommended,

  // ts
  ...ts.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },

  // vue
  ...vue.configs['flat/recommended'],
  {
    // files: ['*.vue', '**/*.vue'],
    languageOptions: {parserOptions: {parser: ts.parser,},},
  },
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/attribute-hyphenation': ['error', 'never'],
      'vue/v-on-event-hyphenation': ['error', 'never'],
      'vue/no-v-html': 'off',
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
      'vue/block-order': ['error', { order: ['script[setup]', 'template', 'style[scoped]'] }],
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/component-name-in-template-casing': 'error',
      'vue/custom-event-name-casing': 'error',
      'vue/define-emits-declaration': 'error',
      'vue/define-macros-order': [
        'error',
        {
          order: ['defineOptions', 'defineModel', 'defineProps', 'defineEmits', 'defineSlots'],
          defineExposeLast: true,
        },
      ],
      'vue/define-props-declaration': 'error',
      'vue/html-button-has-type': 'warn',
      'vue/html-indent': ['error', 2],
      'vue/no-multiple-objects-in-class': 'warn',
      // Hard-coded Tailwind gray palettes ignore the dark mode. Use the theme-aware utilities
      // from tailwindcss-primeui instead: text-color, text-muted-color, border-surface, bg-emphasis.
      'vue/no-restricted-class': ['error', String.raw`/^(text|bg|border|divide|ring)-(gray|slate|zinc|neutral|stone)-\d+$/`],
      'vue/no-root-v-if': 'error',
      'vue/no-template-target-blank': 'error',
      'vue/no-undef-components': 'error',
      'vue/no-undef-properties': 'error',
      'vue/no-unused-refs': 'error',
      'vue/no-use-v-else-with-v-for': 'error',
      'vue/no-useless-mustaches': 'warn',
      'vue/no-useless-v-bind': 'warn',
      'vue/no-v-text': 'error',
      'vue/padding-line-between-blocks': 'warn',
      'vue/prefer-define-options': 'error',
      'vue/prefer-separate-static-class': 'warn',
      'vue/prefer-true-attribute-shorthand': 'warn',
      'vue/require-macro-variable-name': 'error',
      'vue/require-typed-ref': 'warn',
      'vue/v-for-delimiter-style': 'error',
      'vue/valid-define-options': 'error',
      'vue/max-attributes-per-line':  ["error", {
        "singleline": {"max": 4},
        "multiline": {"max": 2}
      }],
    },
  },

  // vue-i18n
  // Only keep the plugin registration + rules from flat/recommended: the other
  // entries opt every *.json/*.yaml file in the repo into linting and reset
  // languageOptions.ecmaVersion to 2018 project-wide, which this config already
  // configures correctly via the blocks above.
  ...i18n.configs['flat/recommended'].filter(
    (config) => !('languageOptions' in config) && !('files' in config),
  ),
  {
    settings: {
      'vue-i18n': {
        localeDir: ['./src/i18n/locales/*.json', './src/extensions/locales/*.json'],
        messageSyntaxVersion: '^11.0.0',
      },
    },
    rules: {'@intlify/vue-i18n/no-raw-text': ['warn', {ignorePattern: '^[-*()&:#/+—•]*$',}],},
  },

  // general rules
  {
    plugins: { 'import-x': importX },
    settings: { 'import-x/resolver-next': [createTypeScriptImportResolver()] },
    rules: {
      'max-len': ['error', { code: 128 }],
      'no-tabs': 'error',
      indent: ['error', 2, { SwitchCase: 1 }],
      'import-x/extensions': ['error', 'ignorePackages', {
        js: 'never',
        mjs: 'never',
        jsx: 'never',
        ts: 'never',
        tsx: 'never',
      }],
      // one import per module; type imports are merged inline (`import { foo, type Bar } from '...'`)
      'import-x/no-duplicates': ['error', { 'prefer-inline': true }],
      'object-curly-newline': [
        'error',
        {
          ObjectExpression: { multiline: true, minProperties: 3 },
          ObjectPattern: { multiline: true },
          ImportDeclaration: 'never',
          ExportDeclaration: 'never',
        },
      ],
    },
  },

  // Vite's native config loader and Node's type stripping require explicit extensions on relative imports
  // in root-level config files (e.g. vitest.config.ts importing vite.config.ts) and in scripts run by Node.
  {
    files: ['*.config.ts', 'scripts/*.ts'],
    rules: { 'import-x/extensions': 'off' },
  },

  // i18n locale files: every key must exist in all locales and must be used somewhere.
  // Translations are single-line strings, so max-len does not apply.
  {
    files: ['src/i18n/locales/*.json', 'src/extensions/locales/*.json'],
    languageOptions: { parser: jsoncParser },
    rules: {
      '@intlify/vue-i18n/no-missing-keys-in-other-locales': 'error',
      '@intlify/vue-i18n/no-unused-keys': ['error', {
        src: './src',
        extensions: ['.ts', '.vue'],
        // Keys the rule cannot see because they are built at runtime or passed around as plain strings.
        // Our locale files use flat keys ("a.b.c": "..."), so the plugin matches against the
        // key path in the form ["a.b.c"] — the patterns therefore start with \[" .
        // Keep this list minimal: an ignore pattern also hides keys that really are unused.
        ignores: [
          // menu items: label: 'projectMenu.xyz' is translated later in AppMenuItem.vue
          String.raw`/^\["(managerMenu|projectMenu|tenantMenu|contractorMenu)\./`,
          // dynamic keys, e.g. t(`unitTypes.${type}`)
          String.raw`/^\["(unitTypes|roles|toast)\./`,
          String.raw`/^\["(quotation|quotationRequest|orderPlacement)\.status\./`,
          String.raw`/^\["tenantIssue\.types\./`,
          String.raw`/^\["managerSettings\.employments\.role\./`,
          // timeline titles built as t(`${titleNamespace}.messageTitle`) in useTimelineItem.ts
          String.raw`/^\["(tenantIssues\.timeline|issueContractorTimeline|orderManagement\.timeline)\.`
            + String.raw`(\w+Title|senderWithRole|senderRole\.\w+)"\]$/`,
          // keys passed as strings via the 'toast:translate' event and translated in App.vue
          String.raw`/^\["(auth\.sessionExpired(Summary|Detail)|error\.api(Request|Response))"\]$/`,        ],
      }],
      'max-len': 'off',
    },
  },

  // cypress
  { ...pluginCypress.configs.recommended, files: ['cypress/**/*.ts'] },
  {
    files: ['cypress/support/**/*.ts'],
    // `declare global { namespace Cypress { ... } }` is the documented way to type custom commands
    rules: { '@typescript-eslint/no-namespace': ['error', { allowDeclarations: true }] },
  },

  // ignore files at the end of the config
  {
    ignores: [
      'dist/**',
      'dist-coverage/**',
      'node_modules/**',
      'cypress/screenshots/**',
      'cypress/downloads/**',
      'html/**',
      'coverage/**',
      'src/services/api/*-schema.ts',
    ],
  },
] satisfies Linter.Config[];
