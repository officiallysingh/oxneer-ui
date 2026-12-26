import type { Config } from 'jest';

/**
 * How many test files run at the same time. Jest's own choice is every core but one. Lanes that
 * share a machine (plans/ui/README.md, "Running the lanes") would each take that, and the machine
 * would run out of memory: a lane is started with `JEST_WORKERS`.
 */
const WORKERS = process.env.JEST_WORKERS ? { maxWorkers: Number(process.env.JEST_WORKERS) } : {};

const config: Config = {
  ...WORKERS,
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testPathIgnorePatterns: ['/node_modules/', '/.next/', '/e2e/'],
  // Keep Jest's module map out of .next: turbo runs test alongside next build,
  // which rewrites .next (including a standalone copy of this package) mid-crawl.
  modulePathIgnorePatterns: ['<rootDir>/.next/'],
  // Next's tsconfig uses jsx: "preserve", so compile TS/TSX (including the
  // workspace @oxneer/* source packages) with the React JSX runtime for Jest.
  transform: {
    '^.+\\.(t|j)sx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
          esModuleInterop: true,
          allowJs: true,
          isolatedModules: true,
        },
      },
    ],
  },
  transformIgnorePatterns: ['/node_modules/(?!@oxneer/)'],
};

export default config;
