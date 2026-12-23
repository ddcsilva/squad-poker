// @ts-check
import eslint from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

/** Impede importações na direção errada: features → domain → core, com shared disponível a todos. */
function camada(pasta, proibidos) {
  return {
    files: [`src/app/${pasta}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: proibidos, message: `${pasta}/ não pode depender desta camada.` }] },
      ],
    },
  };
}

export default defineConfig([
  globalIgnores(['dist/', '.angular/', 'coverage/', 'playwright-report/', 'test-results/']),
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    files: ['**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
  camada('shared', ['@core/*', '@domain/*', '@features/*']),
  camada('core', ['@domain/*', '@features/*']),
  camada('domain', ['@features/*', '@shared/*']),
  camada('features', ['@features/*']),
]);
