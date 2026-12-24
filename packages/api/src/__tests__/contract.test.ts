/**
 * The contract test. Every answer recorded from the real backend (openapi/answers) must be valid
 * against the corrected document, which is what the types are generated from. So a type in
 * `generated/schema.d.ts` is known to describe what the backend really sends.
 *
 * When it fails after `npm run api:pull`, the backend's document changed: correct the overlay
 * (or delete the table a fixed finding no longer needs) until every answer is valid again.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

const OPENAPI = path.join(__dirname, '..', '..', 'openapi');
const ANSWERS = path.join(OPENAPI, 'answers');
const DOCUMENT_ID = 'oxneer';
const PROBLEM = ['components', 'schemas', 'ProblemDetails'];
const JSON_MEDIA_TYPES = ['application/json', '*/*'];

interface RecordedAnswer {
  method: string;
  path: string;
  status: number;
  body: unknown;
  /** A download: its bytes are not kept, so there is no body to hold against a schema. */
  bytes?: { contentType: string; disposition: string; size: number };
}

interface Operation {
  responses?: Record<string, { content?: Record<string, { schema?: object }> }>;
}

interface OpenApiDocument {
  paths: Record<string, Record<string, Operation>>;
}

const answerFiles = fs.readdirSync(ANSWERS).sort();

let document: OpenApiDocument;
let ajv: Ajv2020;

beforeAll(() => {
  document = correctedDocument();
  ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
  addFormats(ajv);
  // The whole document is one schema, so that an answer's schema is addressed inside it and its
  // `#/components/schemas/…` references resolve.
  ajv.addSchema({ $id: DOCUMENT_ID, ...document });
});

test('there are recorded answers to check', () => {
  expect(answerFiles.length).toBeGreaterThan(150);
});

test.each(answerFiles)('%s is what the corrected document says', (file) => {
  const answer = readAnswer(file);
  if (answer.bytes) {
    expect(documentedMediaTypes(answer)).toContain('application/octet-stream');
    expect(answer.bytes.disposition).toMatch(/^attachment; filename="/);
    return;
  }
  const validate = validatorAt(schemaLocation(answer));

  validate(answer.body);

  expect(describeErrors(validate.errors ?? [])).toEqual([]);
});

/** The overlay is an ES module for Node and Jest runs CommonJS here, so a child process applies it. */
function correctedDocument(): OpenApiDocument {
  const output = execFileSync(
    process.execPath,
    [path.join(OPENAPI, 'generate.mjs'), '--corrected'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  return JSON.parse(output) as OpenApiDocument;
}

function readAnswer(file: string): RecordedAnswer {
  return JSON.parse(fs.readFileSync(path.join(ANSWERS, file), 'utf8')) as RecordedAnswer;
}

/** The media types the document gives for this answer's status. */
function documentedMediaTypes(answer: RecordedAnswer): string[] {
  const route = routeOf(answer);
  if (!route) throw new Error(`The document has no ${answer.method} ${answer.path}`);
  const responses = document.paths[route]?.[answer.method.toLowerCase()]?.responses ?? {};
  return Object.keys(responses[String(answer.status)]?.content ?? {});
}

/** Where in the document the schema of this answer is: the path of keys that leads to it. */
function schemaLocation(answer: RecordedAnswer): string[] {
  const isProblem = answer.status >= 400;
  if (isProblem) return PROBLEM;

  const route = routeOf(answer);
  if (!route) throw new Error(`The document has no ${answer.method} ${answer.path}`);

  const method = answer.method.toLowerCase();
  const status = String(answer.status);
  const content = document.paths[route]?.[method]?.responses?.[status]?.content ?? {};
  const mediaType = JSON_MEDIA_TYPES.find((candidate) => content[candidate]?.schema);
  if (!mediaType) {
    throw new Error(`The document has no schema for the ${status} of ${answer.method} ${route}`);
  }
  return ['paths', route, method, 'responses', status, 'content', mediaType, 'schema'];
}

/** The documented path an answer's address belongs to: `/api/v1/users/{id}` for `/api/v1/users/42`. */
function routeOf(answer: RecordedAnswer): string | undefined {
  const address = answer.path.split('?')[0] ?? '';
  const method = answer.method.toLowerCase();
  const matching = Object.keys(document.paths).filter(
    (route) => document.paths[route]?.[method] && matchesRoute(address, route),
  );
  // `/users/me/info` fits `/users/{id}/info` too: the route with the fewest variables is the one meant.
  return matching.sort((left, right) => variableCount(left) - variableCount(right))[0];
}

function matchesRoute(address: string, route: string): boolean {
  const addressParts = address.split('/');
  const routeParts = route.split('/');
  if (addressParts.length !== routeParts.length) return false;
  return routeParts.every((part, index) => isVariable(part) || part === addressParts[index]);
}

function isVariable(routePart: string): boolean {
  return routePart.startsWith('{') && routePart.endsWith('}');
}

function variableCount(route: string): number {
  return route.split('/').filter(isVariable).length;
}

function validatorAt(location: string[]): ValidateFunction {
  const pointer = location.map(escapePointerPart).join('/');
  const validate = ajv.getSchema(`${DOCUMENT_ID}#/${pointer}`);
  if (!validate) throw new Error(`No schema at ${location.join(' > ')}`);
  return validate;
}

/** One key of a JSON pointer inside a URI fragment: `~` and `/` escaped, then percent-encoded. */
function escapePointerPart(key: string): string {
  return encodeURIComponent(key.replaceAll('~', '~0').replaceAll('/', '~1'));
}

/**
 * One line per thing that is wrong. A `oneOf` that nothing fitted is left out: the lines of its
 * alternatives say what did not fit. One that two alternatives fitted stays, as nothing else says so.
 */
function describeErrors(errors: ErrorObject[]): string[] {
  const lines = errors
    .filter((error) => error.keyword !== 'oneOf' || error.params.passingSchemas !== null)
    .map(
      (error) =>
        `${error.instancePath || '(the answer)'} ${error.message} ${JSON.stringify(error.params)}`,
    );
  return [...new Set(lines)];
}
