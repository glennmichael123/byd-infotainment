import js from '@eslint/js';
import globals from 'globals';
import prettier from 'eslint-config-prettier';
import compat from 'eslint-plugin-compat';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // Flags browser built-ins the oldest supported engine lacks, such as
    // structuredClone or Array.prototype.at. Transpiling only fixes syntax, not these.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}'],
    ...compat.configs['flat/recommended'],
  },
  prettier,
);
