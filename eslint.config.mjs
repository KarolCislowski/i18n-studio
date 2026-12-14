import tseslint from 'typescript-eslint'

const restrict = (...groups) => [
  'error',
  { patterns: [{ group: groups, message: 'Respect feature-first dependency boundaries.' }] },
]
export default [
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/next-env.d.ts',
      'ai-context-notes/**',
      'coverage/**',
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
