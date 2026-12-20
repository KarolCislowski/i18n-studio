import tseslint from 'typescript-eslint'

const restrict = (...groups) => [
  'error',
  { patterns: [{ group: groups, message: 'Respect feature-first dependency boundaries.' }] },
]
export default [
  {
    ignores: [
      '**/dist/**',
      'apps/docs/out/**',
      '**/.next/**',
      '**/.next-e2e/**',
      '**/next-env.d.ts',
      'ai-context-notes/**',
      '.github/modernize/.runtime/**',
      'coverage/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/src/features/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict('**/app/**', '**/app', '**/features/*/**') },
  },
  {
    files: ['**/src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': restrict('**/app/**', '**/app', '**/features/**', '**/features'),
    },
  },
  {
    files: ['**/src/app/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrict('**/features/*/**') },
  },
]
