import path from 'node:path';
import { defineConfig } from 'eslint/config';
import next from '@oxneer/config-eslint/next';

// The areas of the app, each a route group of `src/app`: the admin console, the public and the
// participant's pages, and the pages around signing in.
const AREAS = ['admin', 'main', 'auth'];

/** `@/app/(main)/…` and `../../(main)/…` alike: a path with the folder of one of these areas in it. */
function inAnyOf(areas) {
  return `(^|/)\\((${areas.join('|')})\\)(/|$)`;
}

/**
 * An area does not import from another area. A page of one area is built, read and deleted
 * without a look at the others; what two of them need lives in `components/common`, `lib`,
 * `hooks`, `queries` or a package.
 */
const areaBoundaries = AREAS.map((area) => {
  const others = AREAS.filter((other) => other !== area);
  return {
    files: [`src/app/(${area})/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: inAnyOf(others),
              message: `The (${area}) area does not import from another area of the app. Move what both need to components/common, lib or hooks.`,
            },
          ],
        },
      ],
    },
  };
});

/** Shared code does not import from a screen: it would be tied to the one area it reached into. */
const sharedCodeBoundary = {
  files: ['src/{components,hooks,lib,queries,store}/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: `^@/app/|${inAnyOf(AREAS)}`,
            message:
              'Shared code does not import from src/app. Move what it needs out of the screen, or pass it in.',
          },
        ],
      },
    ],
  },
};

export default defineConfig([
  // What a Playwright run leaves behind: its report holds a bundled trace viewer, not our code.
  { ignores: ['playwright-report/**', 'test-results/**'] },
  ...next,
  {
    rules: {
      // App Router only: point the rule at app/ (absolute, so it works from any cwd).
      '@next/next/no-html-link-for-pages': ['error', path.join(import.meta.dirname, 'src/app')],
    },
  },
  ...areaBoundaries,
  sharedCodeBoundary,
]);
