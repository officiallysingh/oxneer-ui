import type { Config } from 'jest';

const config: Config = {
  testEnvironment: 'node',
  // The package is TypeScript source with ES module syntax; Jest runs it as CommonJS.
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: { module: 'commonjs', moduleResolution: 'node10', isolatedModules: true } },
    ],
  },
};

export default config;
