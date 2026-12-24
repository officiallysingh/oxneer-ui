import type { Config } from 'jest';

/** Shared by both projects. The package is TypeScript source with ES module syntax; Jest runs it as CommonJS. */
const typescript = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: { module: 'commonjs', moduleResolution: 'node10', isolatedModules: true } },
    ],
  },
} satisfies Config;

const config: Config = {
  projects: [
    // `npm test`: needs no backend. Turbo and CI run it.
    {
      ...typescript,
      displayName: 'unit',
      testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
    },
    // `npm run test:live`: talks to the running backend (`node scripts/backend.mjs start`). The
    // script runs the files one after another: each signs in as the seeded administrator, and a
    // second sign-in of a user ends the first.
    {
      ...typescript,
      displayName: 'live',
      testMatch: ['<rootDir>/src/__live__/**/*.test.ts'],
    },
  ],
};

export default config;
