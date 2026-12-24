import { defineConfig, globalIgnores } from 'eslint/config';
import reactLibrary from '@oxneer/config-eslint/react-library';

export default defineConfig([
  ...reactLibrary,
  // Generated from the backend's document; never edited (npm run api:generate).
  globalIgnores(['src/generated/**']),
  // Command-line scripts report to the terminal.
  { files: ['openapi/**'], rules: { 'no-console': 'off' } },
]);
