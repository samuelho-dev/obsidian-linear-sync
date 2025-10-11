// @ts-check
import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default [
  // Base ESLint recommended rules
  eslint.configs.recommended,

  // TypeScript ESLint recommended rules
  ...tseslint.configs.recommendedTypeChecked,

  // Global configuration
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // TypeScript files configuration
  {
    files: ['**/*.ts'],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'none',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports' },
      ],
    },
  },

  // JavaScript files - disable type checking
  {
    files: ['**/*.js', '**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
    languageOptions: {
      globals: {
        process: 'readonly',
      },
    },
  },

  // Global ignores
  {
    ignores: [
      // Build output
      'main.js',
      '**/*.js.map',
      // Dependencies and system files
      'node_modules/**',
      '.obsidian/**',
      '.claude/**',
      // Runtime data
      'data.json',
      // Config and build files
      'esbuild.config.mjs',
      'eslint.config.mjs',
      'jest.config.js',
      'version-bump.mjs',
      // Test files
      'tests/**',
    ],
  },
];
