import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // Only the code is linted: the course material, the docs' mockups, build output and test reports are not.
  globalIgnores(['course/', 'community_contributions/', 'docs/', '**/dist/', '**/coverage/', '**/playwright-report/']),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      complexity: ['error', 15],
    },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**', 'e2e/**', '.claude/hooks/**', '*.config.{js,ts}', 'frontend/*.config.ts'],
    languageOptions: { globals: globals.node },
  },
  // Last, so Prettier alone decides the layout.
  prettier,
]);
