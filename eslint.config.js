/**
 * ESLint flat config for the whole monorepo.
 *
 * Layers: JS recommended → type-aware TypeScript rules → TSDoc on exported API →
 * React hooks + accessibility for the client → project rules → Prettier last
 * (turns off formatting rules so the two tools never disagree).
 */
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import jsdoc from 'eslint-plugin-jsdoc';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['**/node_modules/', '**/dist/', '**/build/', '**/coverage/']),

  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // Plain JS config files are not part of any tsconfig: lint them without type information.
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // Code documentation: every exported function, class, interface, type and enum needs TSDoc.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [jsdoc.configs['flat/recommended-typescript-error']],
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          publicOnly: true,
          require: {
            FunctionDeclaration: true,
            FunctionExpression: true,
            ArrowFunctionExpression: true,
            ClassDeclaration: true,
            MethodDefinition: true,
          },
          contexts: ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration', 'TSEnumDeclaration'],
        },
      ],
      // TSDoc tags that plain JSDoc does not know.
      'jsdoc/check-tag-names': [
        'error',
        {
          definedTags: [
            'remarks',
            'typeParam',
            'packageDocumentation',
            'privateRemarks',
            'defaultValue',
            'internal',
          ],
        },
      ],
      // Allow one blank line between the summary and the first tag.
      'jsdoc/tag-lines': ['error', 'any', { startLines: 1 }],
    },
  },

  // Server: Node globals.
  {
    files: ['server/**/*.ts'],
    languageOptions: { globals: globals.node },
  },

  // Client: browser globals, Rules of Hooks, accessibility.
  {
    files: ['client/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest'], jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },

  // Project rules.
  {
    rules: {
      // Logging goes through pino on the server; nothing is logged to the console.
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'dangerouslySetInnerHTML is not allowed: render text, never raw HTML.',
        },
      ],
    },
  },

  prettier,
);
