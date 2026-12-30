import eslintConfigXoReact from 'eslint-config-xo-react'

/**
@type {import('xo').FlatXoConfig}
*/
const xoConfig = [
  {
    ignores: ['dist', '**/*.md'],
  },
  ...eslintConfigXoReact({ space: true }),
  {
    // Prettier formats the code (see `yarn lint`), so xo only checks logic.
    prettier: 'compat',
    space: true,
    semicolon: false,
    rules: {
      'unicorn/filename-case': 'off',
      '@stylistic/no-mixed-operators': 'off',
      '@stylistic/jsx-tag-spacing': 'off',
      'unicorn/consistent-boolean-name': 'off',
      'unicorn/consistent-class-member-order': 'off',
      // Tests are written in src/test and run from dist/test.
      'ava/no-ignored-test-files': 'off',
      // Keyboard keys and panel rows are fixed lists, so an index is an
      // identity.
      '@eslint-react/no-array-index-key': 'off',
    },
  },
  {
    files: ['src/test/**'],
    rules: {
      // Shared fakes live next to the tests; they hold no tests of their own.
      'node-test/no-import-test-files': 'off',
      // Ink's stdin and stdout are Node streams, which are EventEmitters.
      'unicorn/prefer-event-target': 'off',
    },
  },
]

export default xoConfig
