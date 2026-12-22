import js from '@eslint/js';
import next from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Each layer may import only from the layers after it (ARCHITECTURE.md §2). */
const LAYERS = ['app', 'widgets', 'features', 'entities', 'shared'];

const layerRules = LAYERS.map((layer, index) => ({
    files: [`apps/frontend/src/${layer}/**/*.{ts,tsx}`],
    rules: {
        'no-restricted-imports': [
            'error',
            {
                patterns: [
                    {
                        // `shared` has no slices, so its parts may use each other. Other slices use relative paths inside.
                        group: LAYERS.slice(0, layer === 'shared' ? index : index + 1).map((name) => `@/${name}/**`),
                        message: 'This breaks the layers: app → widgets → features → entities → shared.',
                    },
                    { group: ['@my-app/*/*'], message: 'Import from the package root.' },
                ],
            },
        ],
    },
}));

export default tseslint.config(
    { ignores: ['**/dist/**', '**/.next/**', '**/node_modules/**', '**/next-env.d.ts', 'prototype/**'] },
    js.configs.recommended,
    tseslint.configs.recommended,
    {
        files: ['**/*.{ts,tsx}'],
        rules: {
            '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        },
    },
    {
        // Nest reads the types of constructor arguments at run time, so they must be real imports.
        files: ['apps/backend/**/*.ts'],
        rules: { '@typescript-eslint/consistent-type-imports': 'off' },
    },
    {
        files: ['packages/engine/src/**/*.ts'],
        ignores: ['**/*.test.ts'],
        rules: {
            // The engine is pure: time, data and luck come in as arguments.
            'no-restricted-properties': [
                'error',
                { object: 'Date', property: 'now' },
                { object: 'Math', property: 'random' },
            ],
            'no-restricted-globals': ['error', 'fetch', 'process', 'setTimeout', 'setInterval'],
        },
    },
    {
        files: ['apps/frontend/src/**/*.{ts,tsx}'],
        plugins: { '@next/next': next, 'react-hooks': reactHooks },
        rules: {
            ...next.configs.recommended.rules,
            ...next.configs['core-web-vitals'].rules,
            ...reactHooks.configs.recommended.rules,
        },
        settings: { next: { rootDir: 'apps/frontend' } },
    },
    layerRules,
    {
        files: ['**/*.{js,mjs,cjs,cts}'],
        languageOptions: { globals: { process: 'readonly', console: 'readonly', __dirname: 'readonly' } },
    },
);
