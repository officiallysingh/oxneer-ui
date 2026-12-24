/**
 * @jest-environment node
 *
 * The boundaries `eslint.config.mjs` draws: an area of the app (admin, main, auth) does not
 * import from another, and shared code does not import from a screen. The rule is ESLint's, so
 * it is asked here as `npm run lint` asks it: ESLint itself, with the app's own configuration.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const WEB_APP = path.resolve(__dirname, '../../..');

interface Case {
  /** Where the importing file would be, from the web app's folder. */
  file: string;
  imports: string;
}

const REFUSED: Case[] = [
  { file: 'src/app/(auth)/sign-in/page.tsx', imports: '@/app/(admin)/admin/users/_lib/display' },
  { file: 'src/app/(auth)/sign-in/page.tsx', imports: '../../(main)/auctions/_lib/x' },
  { file: 'src/app/(main)/auctions/page.tsx', imports: '@/app/(auth)/sign-in/_lib/x' },
  { file: 'src/app/(main)/auctions/page.tsx', imports: '@/app/(admin)/admin/auctions/_lib/x' },
  { file: 'src/app/(admin)/admin/users/page.tsx', imports: '@/app/(main)/auctions/_lib/x' },
  { file: 'src/app/(admin)/admin/users/page.tsx', imports: '../../../(auth)/sign-in/_lib/x' },
  { file: 'src/components/common/Money.tsx', imports: '@/app/(admin)/admin/auctions/_lib/x' },
  { file: 'src/components/common/Money.tsx', imports: '../../app/(main)/auctions/_lib/x' },
  { file: 'src/lib/routes.ts', imports: '@/app/providers' },
  { file: 'src/hooks/useFiles.ts', imports: '@/app/(main)/auctions/_hooks/x' },
  { file: 'src/queries/files.ts', imports: '@/app/(auth)/sign-in/_lib/x' },
  { file: 'src/store/session.ts', imports: '@/app/(admin)/admin/users/_lib/x' },
];

const ALLOWED: Case[] = [
  { file: 'src/app/(admin)/admin/users/page.tsx', imports: '@/app/(admin)/admin/roles/_lib/x' },
  { file: 'src/app/(admin)/admin/users/page.tsx', imports: '../../(admin)/admin/roles/_lib/x' },
  { file: 'src/app/(admin)/admin/users/page.tsx', imports: './_components/UsersTable' },
  { file: 'src/app/(main)/auctions/page.tsx', imports: '@/components/common/Money' },
  { file: 'src/app/(auth)/sign-in/page.tsx', imports: '@/lib/routes' },
  { file: 'src/components/common/Money.tsx', imports: '@/lib/format' },
  // Names that only look like an area's folder.
  { file: 'src/lib/routes.ts', imports: '@/lib/administration' },
  { file: 'src/app/(main)/auctions/page.tsx', imports: '@/components/admin/AdminTopbar' },
  { file: 'src/hooks/useFiles.ts', imports: '@oxneer/api' },
];

/** Asks ESLint about every case in one run, and answers which of them the boundary rule refused. */
function refusedBy(cases: Case[]): boolean[] {
  const script = `
    import { ESLint } from 'eslint';
    const cases = JSON.parse(process.argv[1]);
    const eslint = new ESLint({ cwd: process.cwd() });
    const answers = [];
    for (const { file, imports } of cases) {
      const code = "import x from '" + imports + "';\\nexport default x;\\n";
      const [result] = await eslint.lintText(code, { filePath: file });
      answers.push(result.messages.some((message) => message.ruleId === 'no-restricted-imports'));
    }
    process.stdout.write(JSON.stringify(answers));
  `;
  const output = execFileSync(
    process.execPath,
    ['--input-type=module', '-e', script, JSON.stringify(cases)],
    { cwd: WEB_APP, encoding: 'utf8' },
  );
  return JSON.parse(output) as boolean[];
}

describe('the boundaries of the app', () => {
  const cases = [...REFUSED, ...ALLOWED];
  let answers: boolean[] = [];

  beforeAll(() => {
    answers = refusedBy(cases);
  }, 120_000);

  test.each(REFUSED)('$file may not import $imports', (refused) => {
    expect(answers[cases.indexOf(refused)]).toBe(true);
  });

  test.each(ALLOWED)('$file may import $imports', (allowed) => {
    expect(answers[cases.indexOf(allowed)]).toBe(false);
  });
});
