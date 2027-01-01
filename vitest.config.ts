export default {
  test: {
    include: [
      'tests/**/*.test.ts',
    ],
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      'tests/storage/**',
      // Both are compile-only negative fixtures. The test and test:ci scripts
      // run them through tsconfig.types.json before starting runtime tests.
      'tests/file-reader-notes.types.test.ts',
      'tests/file-reader-notes-schema.types.test.ts',
    ],
  },
}
