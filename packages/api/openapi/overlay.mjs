/**
 * Corrects the backend's OpenAPI document where real answers prove it wrong.
 *
 * Every table below belongs to a finding in plans/ui/BACKEND-FINDINGS.md and is named after it.
 * When the backend fixes its document, the table (or the entry) is deleted; the contract test
 * (src/__tests__/contract.test.ts) says when that is safe.
 */

const SCHEMA_REF = '#/components/schemas/';
const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/** Marks a schema as an enum that an answer writes as `{"NAME": "Label"}`. generate.mjs types it as `Labelled<…>`. */
export const LABELLED = 'x-labelled';

/** BF-00-03: the sentence by which the document itself says "an answer writes this enum as a pair". */
const LABELLED_MARKER = /response writes it as an object/;

/** BF-00-03: enums an answer writes as a pair although the document shows a string and has no such sentence. */
const LABELLED_WITHOUT_MARKER = [
  'Schedule.endMode',
  'OpenProtocol.participantVisibility',
  'OpenProtocol.offerVisibility',
  'ClockProtocol.participantVisibility',
  'ClockProtocol.offerVisibility',
  'ClockProtocol.format',
  'ClockProtocol.onThreshold',
  'SealedProtocol.participantVisibility',
  'SealedProtocol.offerVisibility',
  'ClockBasedPriceChangePolicy.basis',
];

/**
 * BF-00-04: the subtype a kind names, where the rule "SOFT_CLOSE_POLICY is SoftClosePolicy
 * (or that name followed by the family's)" does not give it. Copied from the backend's @JsonSubTypes.
 */
const KIND_EXCEPTIONS = {
  Step: {
    TNC_FORM_STEP: 'TnCFormStep',
    PRE_AUCTION_PAYMENT_STEP: 'PrePaymentStep',
    POST_AUCTION_PAYMENT_STEP: 'PostPaymentStep',
  },
  StepRQ: {
    TNC_FORM_STEP: 'TnCStepRQ',
    PARTICIPATION_FORM_STEP: 'ParticipantDetailsStepRQ',
    FORM_STEP: 'FormStepRQ',
    BANK_DETAIL_FORM_STEP: 'BankDetailStepRQ',
    PRE_AUCTION_PAYMENT_STEP: 'PrePaymentStepRQ',
    POST_AUCTION_PAYMENT_STEP: 'PostPaymentStepRQ',
  },
  OfferRQ: { ATOMIC_UNIT_OFFER: 'AtomicUnitOfferRQ' },
  Protocol: { OPEN: 'OpenProtocol', CLOCKED: 'ClockProtocol', SEALED: 'SealedProtocol' },
  Validator: { URL: 'URLValidator' },
  PriceBasis: { SEALED_OFFER: 'Sealed' },
};

/** BF-00-04: the kinds of the families whose base lists none. Copied from the backend's @JsonSubTypes. */
const KINDS_WITHOUT_ENUM = {
  StepEvidence: [
    'TERMS_ACCEPTED',
    'FORM_ANSWERS',
    'BANK_DETAIL_GIVEN',
    'OFFLINE_PAYMENT',
    'ONLINE_PAYMENT',
    'PRICE_CREDITED',
  ],
  PriceBasis: ['STEPS', 'PERCENTAGE', 'SEALED_OFFER', 'CLOCK_TICK'],
  OfferOptions: ['OPEN', 'SEALED', 'FIRST_ACCEPTANCE', 'LAST_REMAINING'],
  OfferPriceOptions: ['DISCRETE', 'RANGE', 'NONE'],
  Offer: ['ATOMIC_UNIT_OFFER'],
};

/** BF-00-12: fields an answer may leave out although the document requires them. */
const NOT_ALWAYS_SENT = {
  AuctionStatus: ['changedBy', 'details'],
  UserSummary: ['mobileNo'],
};

/** BF-00-13: fields a policy or step request may leave out, because the backend fills them in. */
const DEFAULTED_IN_REQUESTS = ['name', 'description', 'phase'];

/** BF-00-14: answers the document gives no schema for, by operation id. */
const ANSWERS_WITHOUT_SCHEMA = {
  'get-self-offer-options': 'OfferOptions',
  'get-offer-options': 'OfferOptions',
};

/** BF-00-14: answers the document lists under another status than the backend sends, by operation id. */
const ANSWER_STATUS = {
  'generate-verification-code': { documented: '201', sent: '200' },
};

/** BF-00-15: fields every answer carries although the document requires nothing of the schema. */
const ALWAYS_SENT = {
  AuctionVM: ['id', 'type', 'title', 'settings', 'categories', 'subCategories'],
  SimpleAuctionVM: ['status', 'direction', 'accessibility'],
  AuctionSettingsVM: ['currency', 'timeZone', 'roundingMode'],
  PageMetaData: [
    'currentPage',
    'pageSize',
    'totalPages',
    'totalRecords',
    'hasNext',
    'hasPrevious',
    'isFirst',
    'isLast',
  ],
};

/** BF-00-15: every list answers its items and its page, although no page schema requires them. */
const PAGE_SCHEMA = /^PageResource\w+$/;
const ALWAYS_SENT_BY_A_LIST = ['content', 'page'];

/** BF-00-20: fields of an answer the document gives no type at all, with the type the answers show. */
const TYPES_THE_DOCUMENT_LEAVES_OUT = {
  'Evaluation.result': { type: 'string' },
};

/**
 * BF-00-27: what only Java's regular expressions know, with what a browser reads in its place.
 * Each stands inside a character class (`[^\p{Cntrl}]`), so the replacement is a range.
 */
const JAVA_ONLY_IN_PATTERNS = { '\\p{Cntrl}': '\\x00-\\x1F\\x7F' };

/** BF-00-05: what every create, change and action answers. */
const WRITE_ANSWER = {
  type: 'object',
  description: 'What every create, change and action answers',
  properties: {
    successes: { type: 'array', items: { type: 'string' } },
    id: { type: 'string', description: 'The id of the record, on a create' },
  },
  required: ['successes'],
};

/** BF-00-07: what `POST /login` answers, as recorded from the backend. */
const SIGN_IN_ANSWER = {
  type: 'object',
  properties: {
    authenticationMode: { type: 'string', enum: ['FORM_LOGIN', 'OTP', 'OIDC'] },
    authenticated: { type: 'boolean' },
    username: { type: 'string' },
    promptChangePassword: { type: 'boolean' },
  },
  required: ['authenticated', 'username', 'promptChangePassword'],
};

/** BF-00-36: what `POST /verification-codes/verify` answers, as recorded from the backend. */
const CODE_VERIFIED_OPERATION = 'verify-verification-code';
const CODE_VERIFIED_ANSWER = {
  type: 'object',
  description: 'What the verification of a code answers',
  properties: {
    successes: { type: 'array', items: { type: 'string' } },
    registrationTicket: {
      type: 'string',
      description:
        'Only when the code proved an email for a registration: what POST /users/register takes',
    },
  },
  required: ['successes'],
};

/**
 * Returns the corrected copy of the backend's document and a count of what each rule changed.
 * Throws when a table no longer fits the document (a kind without a subtype, a subtype without a kind).
 */
export function applyOverlay(source) {
  const document = structuredClone(source);
  const context = {
    document,
    schemas: document.components.schemas,
    operations: operationsOf(document),
    /** Subtype name to the name of its family's base. */
    familyOf: {},
    report: { families: {}, split: 0, labelled: 0, nullable: 0, patchBodies: 0, writeAnswers: 0 },
    problems: [],
  };

  nameTheKindOfEachSubtype(context);
  correctAnswerDeclarations(context);
  const { requestNames, answerNames } = splitSharedSchemas(context);
  correctAnswerSchemas(context, answerNames);
  correctRequestSchemas(context, requestNames);
  relaxPatchBodies(context);
  typeCodeVerifiedAnswer(context);
  typeWriteAnswers(context);
  addSignInCalls(context);
  markLabelledEnums(context.schemas);
  writePatternsForJavaScript(context);

  if (context.problems.length > 0) {
    throw new Error(`The overlay does not fit the document:\n  ${context.problems.join('\n  ')}`);
  }
  return { document, report: context.report };
}

/**
 * BF-00-04. A family is a base with a discriminator and the schemas that extend it. Each subtype
 * becomes a complete object that names its own kind, and the base becomes the union of them.
 */
function nameTheKindOfEachSubtype({ schemas, familyOf, report, problems }) {
  const baseNames = Object.keys(schemas).filter((name) => schemas[name].discriminator);

  for (const baseName of baseNames) {
    const base = schemas[baseName];
    const kindProperty = base.discriminator.propertyName;
    const subtypeNames = Object.keys(schemas).filter((name) =>
      extendsSchema(schemas[name], baseName),
    );
    const kindOfSubtype = kindsOfFamily(baseName, base, subtypeNames, problems);

    for (const subtypeName of subtypeNames) {
      schemas[subtypeName] = completeSubtype(
        base,
        schemas[subtypeName],
        kindProperty,
        kindOfSubtype[subtypeName],
      );
      familyOf[subtypeName] = baseName;
    }

    const subtypeOfKind = Object.fromEntries(
      Object.entries(kindOfSubtype).map(([subtypeName, kind]) => [kind, subtypeName]),
    );
    schemas[baseName] = described(base.description, {
      oneOf: subtypeNames.map(refTo),
      'x-family': { property: kindProperty, kinds: subtypeOfKind },
    });
    report.families[baseName] = subtypeNames.length;
  }
}

function extendsSchema(schema, baseName) {
  return (schema.allOf ?? []).some((part) => part.$ref === SCHEMA_REF + baseName);
}

function kindsOfFamily(baseName, base, subtypeNames, problems) {
  const kindSchema = base.properties[base.discriminator.propertyName];
  const kinds =
    kindSchema.enum ?? kindSchema.propertyNames?.enum ?? KINDS_WITHOUT_ENUM[baseName] ?? [];
  const exceptions = KIND_EXCEPTIONS[baseName] ?? {};
  const kindOfSubtype = {};

  for (const kind of kinds) {
    const byRule = [pascalCase(kind), pascalCase(kind) + baseName].find((name) =>
      subtypeNames.includes(name),
    );
    const subtypeName = exceptions[kind] ?? byRule;
    if (subtypeName && subtypeNames.includes(subtypeName)) kindOfSubtype[subtypeName] = kind;
    else problems.push(`${baseName}: no subtype for the kind ${kind}`);
  }
  for (const subtypeName of subtypeNames) {
    if (!kindOfSubtype[subtypeName])
      problems.push(`${baseName}: the subtype ${subtypeName} has no kind`);
  }
  return kindOfSubtype;
}

function completeSubtype(base, subtype, kindProperty, kind) {
  const ownParts = subtype.allOf.filter((part) => !part.$ref);
  const properties = Object.assign(
    structuredClone(base.properties),
    ...ownParts.map((part) => structuredClone(part.properties ?? {})),
  );

  const kindOfBase = base.properties[kindProperty];
  const documentedAsPair = kindOfBase.type === 'object';
  properties[kindProperty] = documentedAsPair
    ? labelledEnum([kind], kindOfBase.description)
    : described(kindOfBase.description, { type: 'string', enum: [kind] });

  return described(subtype.description, {
    type: 'object',
    properties,
    required: unique([...(base.required ?? []), ...(subtype.required ?? []), kindProperty]),
  });
}

/** BF-00-14: answers with no schema, or listed under another status than the backend sends. */
function correctAnswerDeclarations({ operations }) {
  for (const { operation } of operations) {
    const schemaName = ANSWERS_WITHOUT_SCHEMA[operation.operationId];
    if (schemaName) operation.responses['200'].content = jsonContent(refTo(schemaName));

    const status = ANSWER_STATUS[operation.operationId];
    if (status) {
      operation.responses[status.sent] = operation.responses[status.documented];
      delete operation.responses[status.documented];
    }
  }
}

/**
 * BF-00-03. A schema that both requests and answers use is split: the answer keeps the name
 * (`Policy`), the request gets a copy (`PolicyInput`), and everything a request reaches points at the copy.
 */
function splitSharedSchemas({ schemas, operations, familyOf, report }) {
  const inRequests = new Set();
  const inAnswers = new Set();
  for (const { operation } of operations) {
    collectSchemaNames(operation.requestBody, schemas, inRequests);
    collectSchemaNames(operation.responses, schemas, inAnswers);
  }
  const shared = new Set([...inRequests].filter((name) => inAnswers.has(name)));
  const requestOnly = [...inRequests].filter((name) => !inAnswers.has(name));

  for (const name of shared) {
    schemas[inputNameOf(name)] = structuredClone(schemas[name]);
    if (familyOf[name]) familyOf[inputNameOf(name)] = inputNameOf(familyOf[name]);
  }
  for (const name of shared) pointAtInputSchemas(schemas[inputNameOf(name)], shared);
  for (const name of requestOnly) pointAtInputSchemas(schemas[name], shared);
  for (const { operation } of operations) pointAtInputSchemas(operation.requestBody, shared);

  report.split = shared.size;
  return {
    requestNames: [...requestOnly, ...[...shared].map(inputNameOf)],
    answerNames: [...inAnswers],
  };
}

function inputNameOf(schemaName) {
  return `${schemaName}Input`;
}

/** Adds to `names` every schema that `node` refers to, directly or through another schema. */
function collectSchemaNames(node, schemas, names) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectSchemaNames(item, schemas, names);
    return;
  }
  if (node.$ref) {
    const name = node.$ref.slice(SCHEMA_REF.length);
    if (names.has(name)) return;
    names.add(name);
    collectSchemaNames(schemas[name], schemas, names);
    return;
  }
  for (const value of Object.values(node)) collectSchemaNames(value, schemas, names);
}

function pointAtInputSchemas(node, shared) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) pointAtInputSchemas(item, shared);
    return;
  }
  if (node.$ref) {
    const name = node.$ref.slice(SCHEMA_REF.length);
    if (shared.has(name)) node.$ref = SCHEMA_REF + inputNameOf(name);
    return;
  }
  for (const value of Object.values(node)) pointAtInputSchemas(value, shared);
}

/**
 * Answers. BF-00-15 and BF-00-12 correct what is required, BF-00-20 types what has no type,
 * BF-00-03 gives an enum the pair form an answer writes, and BF-00-12 makes whatever is not
 * required `null` when absent.
 */
function correctAnswerSchemas({ schemas, report }, answerNames) {
  for (const name of answerNames) {
    forEachObjectSchema(schemas[name], name, (object, path) => {
      const leftOut = NOT_ALWAYS_SENT[path] ?? [];
      object.required = unique([...(object.required ?? []), ...alwaysSent(path)]).filter(
        (property) => !leftOut.includes(property),
      );

      for (const [property, schema] of Object.entries(object.properties)) {
        const location = `${path}.${property}`;
        let corrected = { ...schema, ...TYPES_THE_DOCUMENT_LEAVES_OUT[location] };
        if (isLabelledInAnswers(schema, location)) {
          corrected = labelledEnum(schema.enum, schema.description);
          report.labelled += 1;
        }
        if (!object.required.includes(property) && !admitsAnyValue(corrected)) {
          corrected = nullable(corrected);
          report.nullable += 1;
        }
        object.properties[property] = corrected;
      }
    });
  }
}

function alwaysSent(path) {
  if (PAGE_SCHEMA.test(path)) return ALWAYS_SENT_BY_A_LIST;
  return ALWAYS_SENT[path] ?? [];
}

function isLabelledInAnswers(schema, path) {
  if (schema.type !== 'string' || !schema.enum) return false;
  return LABELLED_MARKER.test(schema.description ?? '') || LABELLED_WITHOUT_MARKER.includes(path);
}

/** A schema that restricts nothing (`{}`, or a description alone) takes `null` as it is. */
function admitsAnyValue(schema) {
  const restrictions = ['type', '$ref', 'enum', 'const', 'oneOf', 'anyOf', 'allOf'];
  return !restrictions.some((keyword) => keyword in schema);
}

function nullable(schema) {
  const { description, ...rest } = schema;
  return described(description, { oneOf: [rest, { type: 'null' }] });
}

/** Requests: nothing read-only, and (BF-00-13) nothing required that the backend fills in. */
function correctRequestSchemas({ schemas, familyOf }, requestNames) {
  for (const name of requestNames) {
    forEachObjectSchema(schemas[name], name, (object) => {
      for (const [property, schema] of Object.entries(object.properties)) {
        if (schema.readOnly) delete object.properties[property];
      }
      const required = object.required ?? [];
      const stillRequired = familyOf[name]
        ? required.filter((property) => !DEFAULTED_IN_REQUESTS.includes(property))
        : required;
      object.required = stillRequired.filter((property) => property in object.properties);
    });
  }
}

/** BF-00-06: a PATCH changes what it is sent, so nothing in its body is required. */
function relaxPatchBodies({ schemas, operations, report }) {
  for (const { method, operation } of operations) {
    if (method !== 'patch') continue;
    const body = operation.requestBody?.content?.['application/json']?.schema;
    const target = body?.$ref ? schemas[body.$ref.slice(SCHEMA_REF.length)] : body;
    if (!target?.required) continue;
    delete target.required;
    report.patchBodies += 1;
  }
}

/** BF-00-36: the verification of a code answers the ticket of a registration too. */
function typeCodeVerifiedAnswer({ schemas, operations, problems }) {
  const verify = operations.find(
    ({ operation }) => operation.operationId === CODE_VERIFIED_OPERATION,
  );
  if (!verify?.operation.responses?.['200']) {
    problems.push(`no operation ${CODE_VERIFIED_OPERATION} with a 200 answer (BF-00-36)`);
    return;
  }
  schemas.CodeVerifiedAnswer = structuredClone(CODE_VERIFIED_ANSWER);
  verify.operation.responses['200'].content = jsonContent(refTo('CodeVerifiedAnswer'));
}

/** BF-00-05: a create, change or action whose 200 or 201 has no schema, an empty one or `APIResponse`. */
function typeWriteAnswers({ schemas, operations, report }) {
  schemas.WriteAnswer = structuredClone(WRITE_ANSWER);

  for (const { method, operation } of operations) {
    if (method === 'get') continue;
    for (const [status, response] of Object.entries(operation.responses ?? {})) {
      if (status !== '200' && status !== '201') continue;
      const schema = (response.content?.['application/json'] ?? response.content?.['*/*'])?.schema;
      if (schema && !isUntypedWriteAnswer(schema)) continue;
      response.content = jsonContent(refTo('WriteAnswer'));
      report.writeAnswers += 1;
    }
  }
}

function isUntypedWriteAnswer(schema) {
  const isEmptyObject = schema.type === 'object' && !schema.properties;
  return schema.$ref === `${SCHEMA_REF}APIResponse` || isEmptyObject;
}

/** BF-00-07: the sign-in calls the document leaves out. */
function addSignInCalls({ document, schemas }) {
  schemas.SignInAnswer = structuredClone(SIGN_IN_ANSWER);

  const credentials = {
    type: 'object',
    properties: { username: { type: 'string' }, password: { type: 'string' } },
    required: ['username', 'password'],
  };
  document.paths['/login'] = {
    post: {
      operationId: 'sign-in',
      requestBody: {
        required: true,
        content: { 'application/x-www-form-urlencoded': { schema: credentials } },
      },
      responses: {
        200: { content: jsonContent(refTo('SignInAnswer')) },
        401: { content: { 'application/problem+json': { schema: refTo('ProblemDetails') } } },
      },
    },
  };
  document.paths['/logout'] = {
    post: {
      operationId: 'sign-out',
      responses: { 200: { content: jsonContent(refTo('WriteAnswer')) } },
    },
  };
}

/** The enums the document itself writes as a pair get the same mark, so one type is generated for all. */
function markLabelledEnums(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) markLabelledEnums(item);
    return;
  }
  const isPairOfNameAndLabel =
    node.type === 'object' && node.propertyNames?.enum && node.maxProperties === 1;
  if (isPairOfNameAndLabel && !node[LABELLED]) node[LABELLED] = node.propertyNames.enum;
  for (const value of Object.values(node)) markLabelledEnums(value);
}

function labelledEnum(names, description) {
  return described(description, {
    type: 'object',
    propertyNames: { enum: names },
    additionalProperties: { type: 'string' },
    minProperties: 1,
    maxProperties: 1,
    [LABELLED]: names,
  });
}

/**
 * Calls `visit(object, path)` for a schema and every object schema written inside it. It does not
 * follow a `$ref`: the schema referred to is visited under its own name.
 */
function forEachObjectSchema(schema, path, visit) {
  if (!schema || typeof schema !== 'object' || schema.$ref) return;
  if (schema.properties) visit(schema, path);
  for (const [property, propertySchema] of Object.entries(schema.properties ?? {})) {
    forEachObjectSchema(propertySchema, `${path}.${property}`, visit);
  }
  if (schema.items) forEachObjectSchema(schema.items, `${path}[]`, visit);
  for (const keyword of ['oneOf', 'anyOf', 'allOf']) {
    for (const alternative of schema[keyword] ?? []) forEachObjectSchema(alternative, path, visit);
  }
}

/**
 * BF-00-27. OpenAPI's `pattern` is a JavaScript regular expression; the document copies Java's.
 * Every pattern must compile the way a validator compiles it (with the `u` flag) once translated.
 */
function writePatternsForJavaScript({ document, problems }) {
  const used = new Set();
  forEachPattern(document, (holder) => {
    for (const [javaOnly, readable] of Object.entries(JAVA_ONLY_IN_PATTERNS)) {
      if (!holder.pattern.includes(javaOnly)) continue;
      holder.pattern = holder.pattern.replaceAll(javaOnly, readable);
      used.add(javaOnly);
    }
    if (!compiles(holder.pattern)) {
      problems.push(`BF-00-27: a browser cannot read the pattern ${holder.pattern}`);
    }
  });
  for (const javaOnly of Object.keys(JAVA_ONLY_IN_PATTERNS)) {
    if (!used.has(javaOnly)) problems.push(`BF-00-27: no pattern holds ${javaOnly} any more`);
  }
}

function forEachPattern(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (typeof node.pattern === 'string') visit(node);
  for (const value of Object.values(node)) forEachPattern(value, visit);
}

function compiles(pattern) {
  try {
    new RegExp(pattern, 'u');
    return true;
  } catch {
    return false;
  }
}

function operationsOf(document) {
  return Object.entries(document.paths).flatMap(([path, item]) =>
    Object.entries(item)
      .filter(([method]) => HTTP_METHODS.includes(method))
      .map(([method, operation]) => ({ path, method, operation })),
  );
}

function refTo(schemaName) {
  return { $ref: SCHEMA_REF + schemaName };
}

function jsonContent(schema) {
  return { 'application/json': { schema } };
}

/** `schema` with its description first, or without one when there is none. */
function described(description, schema) {
  return description === undefined ? schema : { description, ...schema };
}

function unique(values) {
  return [...new Set(values)];
}

/** SOFT_CLOSE_POLICY to SoftClosePolicy. */
function pascalCase(kind) {
  return kind
    .toLowerCase()
    .split('_')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('');
}
