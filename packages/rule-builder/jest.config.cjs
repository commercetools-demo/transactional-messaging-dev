module.exports = {
  displayName: 'rule-builder',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/tests/**/*.spec.{ts,tsx}'],
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: { jsx: 'react-jsx', esModuleInterop: true, isolatedModules: true } }],
  },
};
