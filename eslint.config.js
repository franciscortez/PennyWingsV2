import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import { readdirSync } from 'node:fs'

const featureNames = readdirSync(new URL('./src/features/', import.meta.url), {
  withFileTypes: true,
}).filter((entry) => entry.isDirectory()).map((entry) => entry.name)

const sourceFiles = (folder) => [`src/${folder}/**/*.{ts,tsx}`]
const outsideLayer = (layers) => ({
  regex: `^@/(?:${layers.join('|')})(?:/|$)`,
  message: 'Import from a lower application layer.',
})
const featureInternals = (owner) => ({
  regex: `^@/features/${owner ? `(?!${owner}/)` : ''}[^/]+/(?!api$|model$).+`,
  message: 'Use the feature entry point or its public api or model entry point.',
})
const restrictImports = (...patterns) => ({
  'no-restricted-imports': ['error', {
    patterns: [
      { regex: '^(?:\\./)*\\.\\.(?:/|$)', message: 'Use the @/ alias across source directories.' },
      ...patterns,
    ],
  }],
})

export default defineConfig([
  globalIgnores(['.agents', 'dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: sourceFiles('app'),
    rules: restrictImports(featureInternals()),
  },
  {
    files: sourceFiles('pages'),
    rules: restrictImports(outsideLayer(['app', 'pwa']), featureInternals(), {
      regex: '^@/features/[^/]+/api(?:/|$)',
      message: 'Use a feature hook or workflow for page data.',
    }),
  },
  {
    files: sourceFiles('workflows'),
    rules: restrictImports(outsideLayer(['app', 'pages', 'pwa']), featureInternals()),
  },
  {
    files: sourceFiles('{shared,pwa}'),
    rules: restrictImports(outsideLayer(['app', 'pages', 'workflows', 'features'])),
  },
  ...featureNames.map((feature) => ({
    files: sourceFiles(`features/${feature}`),
    rules: restrictImports(
      outsideLayer(['app', 'pages', 'workflows', 'pwa']),
      featureInternals(feature),
    ),
  })),
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/features/*/api/**/*.{ts,tsx}', 'src/features/**/tests/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "ImportDeclaration[source.value='@/shared/api/supabase']",
        message: 'Use the Supabase client inside a feature api module.',
      }],
    },
  },
])
