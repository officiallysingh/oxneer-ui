/**
 * oxneer.json (the backend's document as fetched) -> overlay -> src/generated/schema.d.ts
 *
 *   node openapi/generate.mjs           regenerate the types from the committed snapshot
 *   node openapi/generate.mjs --pull    fetch the document from the running backend first
 *   node openapi/generate.mjs --check   fail when the committed types differ from what the snapshot generates
 *   node openapi/generate.mjs --corrected   print the corrected document (the contract test reads it)
 *
 * The backend is taken from OXNEER_API_URL, or http://localhost:8090.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import openapiTS, { astToString } from 'openapi-typescript';
import ts from 'typescript';

import { applyOverlay, LABELLED } from './overlay.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT = path.join(HERE, 'oxneer.json');
const TYPES = path.join(HERE, '..', 'src', 'generated', 'schema.d.ts');
const BACKEND = process.env.OXNEER_API_URL ?? 'http://localhost:8090';

const command = process.argv[2] ?? '--generate';

try {
  await run(command);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

async function run(command) {
  if (command === '--pull') {
    await pullSnapshot();
    await writeTypes();
    return;
  }
  if (command === '--generate') return writeTypes();
  if (command === '--check') return checkTypes();
  if (command === '--corrected') return printCorrectedDocument();
  throw new Error(`Unknown argument ${command}. Use --pull, --check, --corrected or none.`);
}

async function pullSnapshot() {
  const url = `${BACKEND}/v3/api-docs`;
  const answer = await fetch(url).catch(() => {
    throw new Error(`No backend answers at ${url}. Start it with: node scripts/backend.mjs start`);
  });
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);

  // The backend writes its keys in a different order on every start. Sorted, the file's diff is
  // the list of API changes and nothing else.
  const document = sortKeys(await answer.json());
  fs.writeFileSync(SNAPSHOT, `${JSON.stringify(document, null, 2)}\n`);
  console.log(`Fetched ${url}: ${Object.keys(document.paths).length} paths`);
}

async function writeTypes() {
  const { types, report } = await generateTypes();
  fs.mkdirSync(path.dirname(TYPES), { recursive: true });
  fs.writeFileSync(TYPES, types);
  console.log(`Wrote ${path.relative(process.cwd(), TYPES)}`);
  console.log(`Overlay: ${describe(report)}`);
}

async function checkTypes() {
  const { types } = await generateTypes();
  const committed = fs.existsSync(TYPES) ? fs.readFileSync(TYPES, 'utf8') : '';
  if (sameText(committed, types)) {
    console.log('The generated types match the snapshot.');
    return;
  }
  throw new Error(
    'src/generated/schema.d.ts differs from what openapi/oxneer.json generates.\n' +
      'It is never edited by hand: run "npm run api:generate" and commit the result.',
  );
}

function printCorrectedDocument() {
  process.stdout.write(JSON.stringify(correctSnapshot().document));
}

function correctSnapshot() {
  const snapshot = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  return applyOverlay(snapshot);
}

async function generateTypes() {
  const { document, report } = correctSnapshot();
  const ast = await openapiTS(document, {
    inject: "import type { Labelled } from '../wire';",
    transform: labelledEnumType,
  });
  return { types: astToString(ast), report };
}

/** An enum that an answer writes as `{"NAME": "Label"}` becomes `Labelled<'A' | 'B'>`. */
function labelledEnumType(schema) {
  const names = schema[LABELLED];
  if (!names) return undefined;
  const literals = names.map((name) =>
    ts.factory.createLiteralTypeNode(ts.factory.createStringLiteral(name)),
  );
  return ts.factory.createTypeReferenceNode('Labelled', [ts.factory.createUnionTypeNode(literals)]);
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, sortKeys(value[key])]),
  );
}

/** Git may check the file out with Windows line endings; they are not a difference. */
function sameText(left, right) {
  return left.replaceAll('\r\n', '\n') === right.replaceAll('\r\n', '\n');
}

function describe(report) {
  const families = Object.keys(report.families).length;
  const subtypes = Object.values(report.families).reduce((sum, count) => sum + count, 0);
  return [
    `${families} families with ${subtypes} subtypes`,
    `${report.split} schemas split into answer and request`,
    `${report.labelled} labelled enums`,
    `${report.nullable} nullable fields`,
    `${report.patchBodies} PATCH bodies`,
    `${report.writeAnswers} write answers`,
  ].join(', ');
}
