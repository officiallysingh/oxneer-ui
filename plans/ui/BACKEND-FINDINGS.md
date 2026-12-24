# Backend findings

**No session changes `../oxneer`:** no code, no configuration, no document, not even a one-line fix. What has to change there is written here and told to the user in the chat. The backend's owner makes the change in the backend project.

A workaround in the UI is always a finding too, with the place of the workaround in the code, so that it is removed when the backend is fixed.

## Format

Each finding has these fields:

- **id:** `BF-<track>-<number>`, for example `BF-20-03`.
- **found:** the date, the task id, and how to see it: the request sent, what the backend answered, and what the guide or ui-status says instead (file and section).
- **kind:** a bug / a document that is wrong or silent / something a screen needs that no call gives.
- **change:** the change asked for.
- **why:** what it costs the UI as it is.
- **meanwhile:** "blocked", or the workaround and where it is in the code.
- **status:** open / answered / fixed in `<backend commit>`.

A session writes only in its own track's section.

## Track 00

All were found on 2026-12-24 while designing track 00, before its first task, against the backend at `3e9781c2` (branch `parminder`). "The recorded answers" are the 157 real answers kept for the contract test (`packages/api/openapi/answers/` after T00-04).

### BF-00-01

- **found:** 2026-12-24, design; cause found in T00-02. `./mvnw install -DskipTests` in `../oxneer` (JDK 27) started 3,927 integration tests through `maven-failsafe-plugin:3.6.1`; all errored (no Docker) and the build failed at module `app`. `build-workflow.md`, "Running the backend without Docker", says this command skips them. The cause: the plugin's resolved configuration (`./mvnw -X -pl app failsafe:integration-test -DskipTests`) lists `skip`, `skipExec` and `skipITs` and no `skipTests`, so that property does not reach it. With `-DskipITs` it prints "Tests are skipped."
- **kind:** a document that is wrong.
- **change:** in `build-workflow.md` (and wherever else the command is given) write `./mvnw install -DskipTests -DskipITs`, or set `skipITs` from `skipTests` in the parent pom so that the documented command is enough.
- **why:** every session that builds the backend as documented loses minutes and ends with a failed build that looks like a broken backend.
- **meanwhile:** `node scripts/backend.mjs build` runs `install -DskipTests -DskipITs` (checked: build success in 2:14, "Tests are skipped" in every module, no integration test started) and ends the build at once if an integration test starts all the same.
- **status:** open

### BF-00-02

- **found:** 2026-12-24, design. With `JAVA_HOME` on JDK 26 the build fails: "release version 27 not supported" (`pom.xml`, `java.version` 27). `build-workflow.md` names no JDK.
- **kind:** a document that is silent.
- **change:** name JDK 27 in the build workflow.
- **why:** the error does not say what to install.
- **meanwhile:** `scripts/backend.mjs` sets `JAVA_HOME` to a JDK 27 it finds; `plans/ui/README.md` says so.
- **status:** open

### BF-00-03

- **found:** 2026-12-24, design. `GET /api/v1/auctions/{id}` with `x-expand: *` answers `"type": {"SOFT_CLOSE_POLICY": "Soft Close Policy"}`, `"phase": {"AUCTION": "…"}`, `"mechanism": {"OPEN": "…"}`, `"endMode": {"DURATION": "…"}`. `/v3/api-docs` types all of these as a string enum, because the schemas (`Policy`, `Step`, `Protocol`, `Unit`, `Schedule`, `PaymentHead`, `RefundTerms` and their subtypes) are shared by requests and answers. 31 such properties carry the remark "A response writes it as an object…"; 10 do not: `Schedule.endMode`, the `participantVisibility` and `offerVisibility` of the three protocols, `ClockProtocol.format` and `onThreshold`, `ClockBasedPriceChangePolicy.basis`.
- **kind:** a document that is wrong.
- **change:** separate request and answer schemas for these types, the answer one with the labelled form `AuctionStatus.type` already has.
- **why:** types generated from the document are wrong for every policy, step, protocol and unit an answer carries.
- **meanwhile:** `packages/api/openapi/overlay.mjs` splits the 51 shared schemas into an answer and a request form and retypes the 88 enums; the 10 without the remark are in its table `LABELLED_WITHOUT_MARKER`.
- **status:** open

### BF-00-04

- **found:** 2026-12-24, design. The 12 polymorphic bases in `/v3/api-docs` (`Policy`, `Step`, `StepRQ`, `Unit`, `Protocol`, `Validator`, `OfferRQ`, `Offer`, `OfferOptions`, `OfferPriceOptions`, `PriceBasis`, `StepEvidence`) have `discriminator.propertyName` and no `mapping`. A generator then takes the schema's name as the value (`"StepBasedOfferPricePolicy"`), while the wire says `STEP_BASED_OFFER_PRICE_POLICY`. For some no rule gives the name: `PRE_AUCTION_PAYMENT_STEP` is `PrePaymentStep`, `SEALED_OFFER` is `PriceBasis.Sealed`. Five bases list no values at all.
- **kind:** a document that is silent.
- **change:** a discriminator `mapping` on each base (springdoc takes it from `@Schema(discriminatorMapping = …)`).
- **why:** no client can be generated for the polymorphic bodies without reading the backend's `@JsonSubTypes`.
- **meanwhile:** `overlay.mjs` gives each subtype its own kind from the tables `KIND_EXCEPTIONS` and `KINDS_WITHOUT_ENUM`, copied from the `@JsonSubTypes` annotations, and fails when a value has no subtype.
- **status:** open

### BF-00-05

- **found:** 2026-12-24, design. Every create, change and action answers `{"successes": ["…"], "id": "…"}` (`id` on a create). In `/v3/api-docs` 127 such operations have either no schema for the 2xx answer, an empty object, or `APIResponse` (`{errorCount, errors, values}`).
- **kind:** a document that is wrong.
- **change:** one schema for the write answer on all of them.
- **why:** the answer of a change is untyped, and `id` is what a create is read for.
- **meanwhile:** `overlay.mjs` sets `WriteAnswer` on these operations.
- **status:** open

### BF-00-06

- **found:** 2026-12-24, design. `PATCH /api/v1/auctions/{id}` with `{"title": "…"}` and `If-Match` answers 200, yet `AuctionUpdationRQ` marks `title`, `description`, `accessibility`, `direction` as required; so do 17 other `PATCH` bodies. A field that a `PATCH` removes (`settings.startEmailLead`) is not nullable in the document.
- **kind:** a document that is wrong.
- **change:** no `required` on a `PATCH` body; `null` allowed where a `PATCH` removes a value.
- **why:** generated types force the UI to send every field in a partial change.
- **meanwhile:** `overlay.mjs` removes `required` from the 18 `PATCH` bodies. Nullable removals are added per field when a track needs one.
- **status:** open

### BF-00-07

- **found:** 2026-12-24, design. `/v3/api-docs` has no `POST /login`, `POST /logout`, `POST /otp/generate`, `POST /login/otp`, and declares the header `X-Time-Zone` on no operation.
- **kind:** a document that is silent.
- **change:** document the four calls and the header.
- **why:** the sign-in calls are the only ones the client types by hand.
- **meanwhile:** `overlay.mjs` adds `/login` and `/logout` with the answers recorded from the backend; track 10 adds the two one-time-password calls. The client sends `X-Time-Zone` on every call.
- **status:** open

### BF-00-08

- **found:** 2026-12-24, design. `POST /api/v1/auctions` with an opening price of -1 answers 400 with `"violations": [{"code": "400", "message": "Opening price must be greater than 0", "details": "Invalid value for property unit.openingPrice"}]`. The field is named only inside the sentence of `details`. `UI-BACKEND-INTEGRATION.md`, "Errors", says to show a violation on its field.
- **kind:** something a screen needs that no call gives.
- **change:** a `field` property on each violation (`"field": "unit.openingPrice"`).
- **why:** the UI has to read the field out of an English sentence.
- **meanwhile:** `fieldOf(violation)` in `packages/api/src/problem.ts` reads it with one pattern, in this one place.
- **status:** open

### BF-00-09

- **found:** 2026-12-24, design. Started with `--oxneer.auction.minimum-publish-lead-time=PT5S` the backend publishes an auction that starts 8 seconds later; with the four `spring.mail.*` arguments every email goes to a local sink. Both work. `build-workflow.md` names neither.
- **kind:** a document that is silent.
- **change:** say in the build workflow that tests may rely on these launch arguments, so that they are not renamed without notice.
- **why:** the whole end-to-end setup stands on them: without the first an auction cannot go live within an hour of its publishing, without the others codes and mailed passwords cannot be read.
- **meanwhile:** `scripts/backend.mjs` starts the backend with them.
- **status:** open

### BF-00-10

Merged into BF-00-09 before it was written (the mail settings and the publish lead are one request). The number is not reused.

### BF-00-11

- **found:** 2026-12-24, design. (a) `UI-BACKEND-INTEGRATION.md`, "Environments and tools", names Swagger under the `docker` profile; `springdoc` is enabled only in `application-local.yml`. (b) The guide says the superadmin's password is in `users.csv`; it is in the backend's `README.md` and `.claude/CLAUDE.md`.
- **kind:** a document that is wrong.
- **change:** correct both sentences.
- **why:** a reader looks in the wrong place.
- **meanwhile:** `plans/ui/README.md` names the right places.
- **status:** open

### BF-00-12

- **found:** 2026-12-24, design. Answers carry `null` for an absent value (`"referenceId": null`, `"mobileNo": null`, `"latestPossibleClose": null`, `"tncBlobId": null`, `"bankDetail": null`); the document types these as plain strings or objects. And three fields the document requires are left out or null: `AuctionStatus.changedBy` and `AuctionStatus.details` (a participant is not told), `UserSummary.mobileNo`.
- **kind:** a document that is wrong.
- **change:** mark what can be `null` as nullable, and take the three fields out of `required`.
- **why:** generated types say `string` where the value is `null`.
- **meanwhile:** `overlay.mjs` makes every field of an answer that is not required nullable (742 properties) and corrects the three in its table `NOT_ALWAYS_SENT`.
- **status:** open

### BF-00-13

- **found:** 2026-12-24, design. `POST /api/v1/auctions/{id}/pre-auction-rules` with a step that has no `name`, `description` or `phase` answers 201 (the guide's own examples in `setup.md` leave them out), yet every policy and step subtype requires the three in the document.
- **kind:** a document that is wrong.
- **change:** in the request schemas, do not require what the backend fills in.
- **why:** generated request types demand fields the guide says to leave out.
- **meanwhile:** `overlay.mjs`, table `DEFAULTED_IN_REQUESTS`.
- **status:** open

### BF-00-14

- **found:** 2026-12-24, design. (a) `GET /api/v1/auctions/{id}/offer-options` and `GET …/participants/me/offer-options` have a description and no schema for their 200 answer, although the schema `OfferOptions` exists. (b) `POST /api/v1/verification-codes/generate` answers 200; the document says 201.
- **kind:** a document that is wrong or silent.
- **change:** the schema on the two answers; the right status on the third.
- **why:** the offer options are the most polled answer of the product and would be untyped.
- **meanwhile:** `overlay.mjs`, tables `ANSWERS_WITHOUT_SCHEMA` and `ANSWER_STATUS`.
- **status:** open

### BF-00-15

- **found:** 2026-12-24, design. `AuctionVM` and `SimpleAuctionVM` mark no property as required, so every field of an auction is optional in generated types, `id` and `status` included. Added in T00-03: the same holds for every list. The 13 `PageResource…` schemas require neither `content` nor `page`, and `PageMetaData` requires none of its fields, while each of the nine recorded list answers carries all of them (an empty list too: `"content": []`, `"totalRecords": 0`). Added in T00-08: `AuctionSettingsVM` requires nothing either, while each of the 61 recorded auctions names its `currency`, `timeZone` and `roundingMode` (all three are mandatory when an auction is created).
- **kind:** a document that is silent.
- **change:** mark what every auction answer carries as required; on every page schema `content` and `page`, and on `PageMetaData` its counts and flags; on `AuctionSettingsVM` `currency`, `timeZone` and `roundingMode`.
- **why:** every read of `auction.status`, and every list's `content` and `page.totalRecords`, would need a null check.
- **meanwhile:** `overlay.mjs`, table `ALWAYS_SENT` (`id`, `type`, `title`, `settings`, `categories`, `subCategories`, `status`, `direction`, `accessibility`; for `PageMetaData`: `currentPage`, `pageSize`, `totalPages`, `totalRecords`, `hasNext`, `hasPrevious`, `isFirst`, `isLast`; for `AuctionSettingsVM`: `currency`, `timeZone`, `roundingMode`) and `ALWAYS_SENT_BY_A_LIST` (`content`, `page`). The contract test fails if one of them is ever absent.
- **status:** open

### BF-00-16

- **found:** 2026-12-24, design. `GET /api/v1/auctions` answers items with `status`, `protocol`, `schedule`, `closesAt`, `entryClosesAt`, `updateAllowed`; the document types the items of `PageResourceAuctionVM` as the bare `AuctionVM`, which has none of them.
- **kind:** a document that is wrong.
- **change:** none. **Withdrawn in T00-04: the finding was mine and it was wrong.** The document does type the items as `oneOf: [SimpleAuctionVM]`, which has all of these fields (seen in the document of `3e9781c2` and in today's). With the overlay's table `LIST_ITEMS` removed the contract test still passes and the generated type is the same, so the table is deleted.
- **why:** (nothing to change)
- **meanwhile:** nothing.
- **status:** withdrawn (2026-12-24)

### BF-00-17

- **found:** 2026-12-24, design. `POST /api/v1/auctions` with a description another auction has answers 409 `conflict` with the detail "The request conflicts with existing data". A duplicate title answers "An auction with this title already exists". `setup.md`, "Create", says to show a `conflict` on its field.
- **kind:** a bug.
- **change:** the description's own sentence, as the title has, or better a `field` on the Problem (see BF-00-08).
- **why:** the screen cannot tell the user which field to change.
- **meanwhile:** the detail is shown as a toast; track 20 shows a title conflict on the title field by its sentence.
- **status:** open

### BF-00-18

- **found:** 2026-12-24, design. Signing in a second time as the same user, then `GET /api/v1/users/me/info` with the first session: 401 with `"type": "about:blank"`, `"code": "unauthorized"`, a `timestamp` in UTC, and the detail "Session expired: you signed in from another device or browser, or your account was changed". A call without a session answers 401 `insufficient-authentication-exception` in the usual form. `UI-BACKEND-INTEGRATION.md`, "Signing in and the session", was not found to name `unauthorized` as the code of an ended session.
- **kind:** a document that is silent.
- **change:** name the two codes in the guide as the way to tell "the session ended" from "not signed in", and give the first the usual Problem form.
- **why:** the UI tells the two apart by `code`; if that is not a promise, the "you were signed out because…" message breaks silently.
- **meanwhile:** `apps/web/src/lib/problem-routing.ts` relies on the two codes.
- **status:** open

### BF-00-19

- **found:** 2026-12-24, T00-02. `build-workflow.md` says the backend is ready at the log line "Mongock has finished". On a new database that text first appears as "Mongock has finished the system update execution" (`SystemUpdateExecutor`), 40 seconds before the data migration ends with the line "Mongock has finished" (`MigrateExecutorBase`). Tomcat answers from before the first of the two, so in between `POST /login` as `superadmin` answers 401 `bad-credentials-exception` (log: "User not found with Login name: superadmin").
- **kind:** a document that is unclear; and the backend takes requests before its seed data exists.
- **change:** name the exact line in `build-workflow.md` (the one that ends with "Mongock has finished"). Better: a readiness call that answers 200 only after the migration, so that a script need not read a log.
- **why:** a test run or a seed that starts at the first line fails with a wrong-password error, which sends the reader looking in the wrong place.
- **meanwhile:** `scripts/backend.mjs` waits for a log line that ends with ": Mongock has finished".
- **status:** open

### BF-00-20

- **found:** 2026-12-24, T00-04. In `/v3/api-docs` the schema `Evaluation` gives `result` and `subject` a description and no type. `GET /api/v1/auctions/{id}/setup-summary` with `X-Expand: true` answers `"result": "Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100."` for a price rule policy and `"result": null` for the price progression policy; `subject` is the policy or step itself, or for the price progression policy only `{name, description}`. Four more properties have no type: `Change.affectedCdo`, `Change.affectedLocalId`, `Change.affectedObject`, `PropertyDefinition.defaultValue`.
- **kind:** a document that is silent.
- **change:** type `Evaluation.result` as a nullable string and `Evaluation.subject` as what it holds; say what the other four can be.
- **why:** a generated type for these is `unknown`, so the screen that shows an evaluation's line (the wizard's review, the auction's view) has to cast it.
- **meanwhile:** `overlay.mjs`, table `TYPES_THE_DOCUMENT_LEAVES_OUT`, types `Evaluation.result` as a string. `subject` and the other four stay `unknown`; no screen of track 00 reads them.
- **status:** open

### BF-00-21

- **found:** 2026-12-24, T00-12. `PATCH /api/v1/users/{id}` with `{"lastName": "K2"}` and a current `If-Match`: 400 `method-argument-not-valid-exception`, violation `"message": "must match \"^[A-Za-z]+(?: [A-Za-z]+)*$\""`, `"details": "Invalid value for property lastName"`. A wrong `mobileNo` answers `must match "^[6-9]\d{9}$"` (recorded answer `178-user-patch-invalid.json`, and seen again today in the browser). The guide (`UI-BACKEND-INTEGRATION.md`, "Errors") says of a violation: "`message` is the text … Put each message beside its field."
- **kind:** a bug.
- **change:** give every pattern constraint of a request a message for a person, as the other constraints have ("Opening price must be greater than 0"): for example "Use letters only, with one space between names" and "Enter a 10-digit mobile number that starts with 6, 7, 8 or 9". The user requests show it (`firstName`, `lastName`, `mobileNo`); the same default message comes from every `@Pattern` without a `message`.
- **why:** the UI shows the message beside the field as it comes and must not parse or replace it, so a person reads a regular expression.
- **meanwhile:** no workaround in the code. A form that checks the same rule itself (its zod schema) shows its own sentence first, so the backend's is seen only where the form's check is missing or weaker; the user form of T00-23 checks these three fields.
- **status:** open

### BF-00-22

- **found:** 2026-12-24, T00-14. `GET /api/v1/auctions/{id}/workflow/blobs/{blobId}` answers `"size": "595B"`, and `GET /api/v1/listings/{id}/blobs` `"size": "83B"` (recorded answer `205-workflow-file.json`). The document types `BlobVM.size` as a string, "The file's size", and says nothing of its form.
- **kind:** something a screen needs that no call gives.
- **change:** answer the size as a number of bytes (a new `sizeBytes`, or `size` as a number), and say so in the document.
- **why:** a list of files shows "1.4 MB", not "1471213B". To get there the UI has to read the number out of a text whose form nothing promises.
- **meanwhile:** `formatStoredSize` in `apps/web/src/lib/files/file-size.ts` reads `^\d+B# Backend findings

**No session changes `../oxneer`:** no code, no configuration, no document, not even a one-line fix. What has to change there is written here and told to the user in the chat. The backend's owner makes the change in the backend project.

A workaround in the UI is always a finding too, with the place of the workaround in the code, so that it is removed when the backend is fixed.

## Format

Each finding has these fields:

- **id:** `BF-<track>-<number>`, for example `BF-20-03`.
- **found:** the date, the task id, and how to see it: the request sent, what the backend answered, and what the guide or ui-status says instead (file and section).
- **kind:** a bug / a document that is wrong or silent / something a screen needs that no call gives.
- **change:** the change asked for.
- **why:** what it costs the UI as it is.
- **meanwhile:** "blocked", or the workaround and where it is in the code.
- **status:** open / answered / fixed in `<backend commit>`.

A session writes only in its own track's section.

## Track 00

All were found on 2026-12-24 while designing track 00, before its first task, against the backend at `3e9781c2` (branch `parminder`). "The recorded answers" are the 157 real answers kept for the contract test (`packages/api/openapi/answers/` after T00-04).

### BF-00-01

- **found:** 2026-12-24, design; cause found in T00-02. `./mvnw install -DskipTests` in `../oxneer` (JDK 27) started 3,927 integration tests through `maven-failsafe-plugin:3.6.1`; all errored (no Docker) and the build failed at module `app`. `build-workflow.md`, "Running the backend without Docker", says this command skips them. The cause: the plugin's resolved configuration (`./mvnw -X -pl app failsafe:integration-test -DskipTests`) lists `skip`, `skipExec` and `skipITs` and no `skipTests`, so that property does not reach it. With `-DskipITs` it prints "Tests are skipped."
- **kind:** a document that is wrong.
- **change:** in `build-workflow.md` (and wherever else the command is given) write `./mvnw install -DskipTests -DskipITs`, or set `skipITs` from `skipTests` in the parent pom so that the documented command is enough.
- **why:** every session that builds the backend as documented loses minutes and ends with a failed build that looks like a broken backend.
- **meanwhile:** `node scripts/backend.mjs build` runs `install -DskipTests -DskipITs` (checked: build success in 2:14, "Tests are skipped" in every module, no integration test started) and ends the build at once if an integration test starts all the same.
- **status:** open

### BF-00-02

- **found:** 2026-12-24, design. With `JAVA_HOME` on JDK 26 the build fails: "release version 27 not supported" (`pom.xml`, `java.version` 27). `build-workflow.md` names no JDK.
- **kind:** a document that is silent.
- **change:** name JDK 27 in the build workflow.
- **why:** the error does not say what to install.
- **meanwhile:** `scripts/backend.mjs` sets `JAVA_HOME` to a JDK 27 it finds; `plans/ui/README.md` says so.
- **status:** open

### BF-00-03

- **found:** 2026-12-24, design. `GET /api/v1/auctions/{id}` with `x-expand: *` answers `"type": {"SOFT_CLOSE_POLICY": "Soft Close Policy"}`, `"phase": {"AUCTION": "…"}`, `"mechanism": {"OPEN": "…"}`, `"endMode": {"DURATION": "…"}`. `/v3/api-docs` types all of these as a string enum, because the schemas (`Policy`, `Step`, `Protocol`, `Unit`, `Schedule`, `PaymentHead`, `RefundTerms` and their subtypes) are shared by requests and answers. 31 such properties carry the remark "A response writes it as an object…"; 10 do not: `Schedule.endMode`, the `participantVisibility` and `offerVisibility` of the three protocols, `ClockProtocol.format` and `onThreshold`, `ClockBasedPriceChangePolicy.basis`.
- **kind:** a document that is wrong.
- **change:** separate request and answer schemas for these types, the answer one with the labelled form `AuctionStatus.type` already has.
- **why:** types generated from the document are wrong for every policy, step, protocol and unit an answer carries.
- **meanwhile:** `packages/api/openapi/overlay.mjs` splits the 51 shared schemas into an answer and a request form and retypes the 88 enums; the 10 without the remark are in its table `LABELLED_WITHOUT_MARKER`.
- **status:** open

### BF-00-04

- **found:** 2026-12-24, design. The 12 polymorphic bases in `/v3/api-docs` (`Policy`, `Step`, `StepRQ`, `Unit`, `Protocol`, `Validator`, `OfferRQ`, `Offer`, `OfferOptions`, `OfferPriceOptions`, `PriceBasis`, `StepEvidence`) have `discriminator.propertyName` and no `mapping`. A generator then takes the schema's name as the value (`"StepBasedOfferPricePolicy"`), while the wire says `STEP_BASED_OFFER_PRICE_POLICY`. For some no rule gives the name: `PRE_AUCTION_PAYMENT_STEP` is `PrePaymentStep`, `SEALED_OFFER` is `PriceBasis.Sealed`. Five bases list no values at all.
- **kind:** a document that is silent.
- **change:** a discriminator `mapping` on each base (springdoc takes it from `@Schema(discriminatorMapping = …)`).
- **why:** no client can be generated for the polymorphic bodies without reading the backend's `@JsonSubTypes`.
- **meanwhile:** `overlay.mjs` gives each subtype its own kind from the tables `KIND_EXCEPTIONS` and `KINDS_WITHOUT_ENUM`, copied from the `@JsonSubTypes` annotations, and fails when a value has no subtype.
- **status:** open

### BF-00-05

- **found:** 2026-12-24, design. Every create, change and action answers `{"successes": ["…"], "id": "…"}` (`id` on a create). In `/v3/api-docs` 127 such operations have either no schema for the 2xx answer, an empty object, or `APIResponse` (`{errorCount, errors, values}`).
- **kind:** a document that is wrong.
- **change:** one schema for the write answer on all of them.
- **why:** the answer of a change is untyped, and `id` is what a create is read for.
- **meanwhile:** `overlay.mjs` sets `WriteAnswer` on these operations.
- **status:** open

### BF-00-06

- **found:** 2026-12-24, design. `PATCH /api/v1/auctions/{id}` with `{"title": "…"}` and `If-Match` answers 200, yet `AuctionUpdationRQ` marks `title`, `description`, `accessibility`, `direction` as required; so do 17 other `PATCH` bodies. A field that a `PATCH` removes (`settings.startEmailLead`) is not nullable in the document.
- **kind:** a document that is wrong.
- **change:** no `required` on a `PATCH` body; `null` allowed where a `PATCH` removes a value.
- **why:** generated types force the UI to send every field in a partial change.
- **meanwhile:** `overlay.mjs` removes `required` from the 18 `PATCH` bodies. Nullable removals are added per field when a track needs one.
- **status:** open

### BF-00-07

- **found:** 2026-12-24, design. `/v3/api-docs` has no `POST /login`, `POST /logout`, `POST /otp/generate`, `POST /login/otp`, and declares the header `X-Time-Zone` on no operation.
- **kind:** a document that is silent.
- **change:** document the four calls and the header.
- **why:** the sign-in calls are the only ones the client types by hand.
- **meanwhile:** `overlay.mjs` adds `/login` and `/logout` with the answers recorded from the backend; track 10 adds the two one-time-password calls. The client sends `X-Time-Zone` on every call.
- **status:** open

### BF-00-08

- **found:** 2026-12-24, design. `POST /api/v1/auctions` with an opening price of -1 answers 400 with `"violations": [{"code": "400", "message": "Opening price must be greater than 0", "details": "Invalid value for property unit.openingPrice"}]`. The field is named only inside the sentence of `details`. `UI-BACKEND-INTEGRATION.md`, "Errors", says to show a violation on its field.
- **kind:** something a screen needs that no call gives.
- **change:** a `field` property on each violation (`"field": "unit.openingPrice"`).
- **why:** the UI has to read the field out of an English sentence.
- **meanwhile:** `fieldOf(violation)` in `packages/api/src/problem.ts` reads it with one pattern, in this one place.
- **status:** open

### BF-00-09

- **found:** 2026-12-24, design. Started with `--oxneer.auction.minimum-publish-lead-time=PT5S` the backend publishes an auction that starts 8 seconds later; with the four `spring.mail.*` arguments every email goes to a local sink. Both work. `build-workflow.md` names neither.
- **kind:** a document that is silent.
- **change:** say in the build workflow that tests may rely on these launch arguments, so that they are not renamed without notice.
- **why:** the whole end-to-end setup stands on them: without the first an auction cannot go live within an hour of its publishing, without the others codes and mailed passwords cannot be read.
- **meanwhile:** `scripts/backend.mjs` starts the backend with them.
- **status:** open

### BF-00-10

Merged into BF-00-09 before it was written (the mail settings and the publish lead are one request). The number is not reused.

### BF-00-11

- **found:** 2026-12-24, design. (a) `UI-BACKEND-INTEGRATION.md`, "Environments and tools", names Swagger under the `docker` profile; `springdoc` is enabled only in `application-local.yml`. (b) The guide says the superadmin's password is in `users.csv`; it is in the backend's `README.md` and `.claude/CLAUDE.md`.
- **kind:** a document that is wrong.
- **change:** correct both sentences.
- **why:** a reader looks in the wrong place.
- **meanwhile:** `plans/ui/README.md` names the right places.
- **status:** open

### BF-00-12

- **found:** 2026-12-24, design. Answers carry `null` for an absent value (`"referenceId": null`, `"mobileNo": null`, `"latestPossibleClose": null`, `"tncBlobId": null`, `"bankDetail": null`); the document types these as plain strings or objects. And three fields the document requires are left out or null: `AuctionStatus.changedBy` and `AuctionStatus.details` (a participant is not told), `UserSummary.mobileNo`.
- **kind:** a document that is wrong.
- **change:** mark what can be `null` as nullable, and take the three fields out of `required`.
- **why:** generated types say `string` where the value is `null`.
- **meanwhile:** `overlay.mjs` makes every field of an answer that is not required nullable (742 properties) and corrects the three in its table `NOT_ALWAYS_SENT`.
- **status:** open

### BF-00-13

- **found:** 2026-12-24, design. `POST /api/v1/auctions/{id}/pre-auction-rules` with a step that has no `name`, `description` or `phase` answers 201 (the guide's own examples in `setup.md` leave them out), yet every policy and step subtype requires the three in the document.
- **kind:** a document that is wrong.
- **change:** in the request schemas, do not require what the backend fills in.
- **why:** generated request types demand fields the guide says to leave out.
- **meanwhile:** `overlay.mjs`, table `DEFAULTED_IN_REQUESTS`.
- **status:** open

### BF-00-14

- **found:** 2026-12-24, design. (a) `GET /api/v1/auctions/{id}/offer-options` and `GET …/participants/me/offer-options` have a description and no schema for their 200 answer, although the schema `OfferOptions` exists. (b) `POST /api/v1/verification-codes/generate` answers 200; the document says 201.
- **kind:** a document that is wrong or silent.
- **change:** the schema on the two answers; the right status on the third.
- **why:** the offer options are the most polled answer of the product and would be untyped.
- **meanwhile:** `overlay.mjs`, tables `ANSWERS_WITHOUT_SCHEMA` and `ANSWER_STATUS`.
- **status:** open

### BF-00-15

- **found:** 2026-12-24, design. `AuctionVM` and `SimpleAuctionVM` mark no property as required, so every field of an auction is optional in generated types, `id` and `status` included. Added in T00-03: the same holds for every list. The 13 `PageResource…` schemas require neither `content` nor `page`, and `PageMetaData` requires none of its fields, while each of the nine recorded list answers carries all of them (an empty list too: `"content": []`, `"totalRecords": 0`). Added in T00-08: `AuctionSettingsVM` requires nothing either, while each of the 61 recorded auctions names its `currency`, `timeZone` and `roundingMode` (all three are mandatory when an auction is created).
- **kind:** a document that is silent.
- **change:** mark what every auction answer carries as required; on every page schema `content` and `page`, and on `PageMetaData` its counts and flags; on `AuctionSettingsVM` `currency`, `timeZone` and `roundingMode`.
- **why:** every read of `auction.status`, and every list's `content` and `page.totalRecords`, would need a null check.
- **meanwhile:** `overlay.mjs`, table `ALWAYS_SENT` (`id`, `type`, `title`, `settings`, `categories`, `subCategories`, `status`, `direction`, `accessibility`; for `PageMetaData`: `currentPage`, `pageSize`, `totalPages`, `totalRecords`, `hasNext`, `hasPrevious`, `isFirst`, `isLast`; for `AuctionSettingsVM`: `currency`, `timeZone`, `roundingMode`) and `ALWAYS_SENT_BY_A_LIST` (`content`, `page`). The contract test fails if one of them is ever absent.
- **status:** open

### BF-00-16

- **found:** 2026-12-24, design. `GET /api/v1/auctions` answers items with `status`, `protocol`, `schedule`, `closesAt`, `entryClosesAt`, `updateAllowed`; the document types the items of `PageResourceAuctionVM` as the bare `AuctionVM`, which has none of them.
- **kind:** a document that is wrong.
- **change:** none. **Withdrawn in T00-04: the finding was mine and it was wrong.** The document does type the items as `oneOf: [SimpleAuctionVM]`, which has all of these fields (seen in the document of `3e9781c2` and in today's). With the overlay's table `LIST_ITEMS` removed the contract test still passes and the generated type is the same, so the table is deleted.
- **why:** (nothing to change)
- **meanwhile:** nothing.
- **status:** withdrawn (2026-12-24)

### BF-00-17

- **found:** 2026-12-24, design. `POST /api/v1/auctions` with a description another auction has answers 409 `conflict` with the detail "The request conflicts with existing data". A duplicate title answers "An auction with this title already exists". `setup.md`, "Create", says to show a `conflict` on its field.
- **kind:** a bug.
- **change:** the description's own sentence, as the title has, or better a `field` on the Problem (see BF-00-08).
- **why:** the screen cannot tell the user which field to change.
- **meanwhile:** the detail is shown as a toast; track 20 shows a title conflict on the title field by its sentence.
- **status:** open

### BF-00-18

- **found:** 2026-12-24, design. Signing in a second time as the same user, then `GET /api/v1/users/me/info` with the first session: 401 with `"type": "about:blank"`, `"code": "unauthorized"`, a `timestamp` in UTC, and the detail "Session expired: you signed in from another device or browser, or your account was changed". A call without a session answers 401 `insufficient-authentication-exception` in the usual form. `UI-BACKEND-INTEGRATION.md`, "Signing in and the session", was not found to name `unauthorized` as the code of an ended session.
- **kind:** a document that is silent.
- **change:** name the two codes in the guide as the way to tell "the session ended" from "not signed in", and give the first the usual Problem form.
- **why:** the UI tells the two apart by `code`; if that is not a promise, the "you were signed out because…" message breaks silently.
- **meanwhile:** `apps/web/src/lib/problem-routing.ts` relies on the two codes.
- **status:** open

### BF-00-19

- **found:** 2026-12-24, T00-02. `build-workflow.md` says the backend is ready at the log line "Mongock has finished". On a new database that text first appears as "Mongock has finished the system update execution" (`SystemUpdateExecutor`), 40 seconds before the data migration ends with the line "Mongock has finished" (`MigrateExecutorBase`). Tomcat answers from before the first of the two, so in between `POST /login` as `superadmin` answers 401 `bad-credentials-exception` (log: "User not found with Login name: superadmin").
- **kind:** a document that is unclear; and the backend takes requests before its seed data exists.
- **change:** name the exact line in `build-workflow.md` (the one that ends with "Mongock has finished"). Better: a readiness call that answers 200 only after the migration, so that a script need not read a log.
- **why:** a test run or a seed that starts at the first line fails with a wrong-password error, which sends the reader looking in the wrong place.
- **meanwhile:** `scripts/backend.mjs` waits for a log line that ends with ": Mongock has finished".
- **status:** open

### BF-00-20

- **found:** 2026-12-24, T00-04. In `/v3/api-docs` the schema `Evaluation` gives `result` and `subject` a description and no type. `GET /api/v1/auctions/{id}/setup-summary` with `X-Expand: true` answers `"result": "Bids are increased by selected multiplier from 1,2,5 where 1 step = ₹100."` for a price rule policy and `"result": null` for the price progression policy; `subject` is the policy or step itself, or for the price progression policy only `{name, description}`. Four more properties have no type: `Change.affectedCdo`, `Change.affectedLocalId`, `Change.affectedObject`, `PropertyDefinition.defaultValue`.
- **kind:** a document that is silent.
- **change:** type `Evaluation.result` as a nullable string and `Evaluation.subject` as what it holds; say what the other four can be.
- **why:** a generated type for these is `unknown`, so the screen that shows an evaluation's line (the wizard's review, the auction's view) has to cast it.
- **meanwhile:** `overlay.mjs`, table `TYPES_THE_DOCUMENT_LEAVES_OUT`, types `Evaluation.result` as a string. `subject` and the other four stay `unknown`; no screen of track 00 reads them.
- **status:** open

### BF-00-21

- **found:** 2026-12-24, T00-12. `PATCH /api/v1/users/{id}` with `{"lastName": "K2"}` and a current `If-Match`: 400 `method-argument-not-valid-exception`, violation `"message": "must match \"^[A-Za-z]+(?: [A-Za-z]+)*$\""`, `"details": "Invalid value for property lastName"`. A wrong `mobileNo` answers `must match "^[6-9]\d{9}$"` (recorded answer `178-user-patch-invalid.json`, and seen again today in the browser). The guide (`UI-BACKEND-INTEGRATION.md`, "Errors") says of a violation: "`message` is the text … Put each message beside its field."
- **kind:** a bug.
- **change:** give every pattern constraint of a request a message for a person, as the other constraints have ("Opening price must be greater than 0"): for example "Use letters only, with one space between names" and "Enter a 10-digit mobile number that starts with 6, 7, 8 or 9". The user requests show it (`firstName`, `lastName`, `mobileNo`); the same default message comes from every `@Pattern` without a `message`.
- **why:** the UI shows the message beside the field as it comes and must not parse or replace it, so a person reads a regular expression.
- **meanwhile:** no workaround in the code. A form that checks the same rule itself (its zod schema) shows its own sentence first, so the backend's is seen only where the form's check is missing or weaker; the user form of T00-23 checks these three fields.
- **status:** open
  in this one place and shows any other text as it comes.
- **status:** open

### BF-00-23

- **found:** 2026-12-24, T00-14. `POST /api/v1/auctions/{id}/blobs` with a PNG of 1,471,213 bytes: 413 `blob-max-size-exceeded`, `"detail": "Uploaded file size 1471213B exceeds maximum allowed size 1048576B"`. With a Windows program: 415 `blob-media-type-not-allowed`, `"detail": "Invalid Media Type application/x-msdownload"` (recorded answers `200-file-too-large.json`, `201-file-type-not-allowed.json`). The setup guide says for both: "show `detail`".
- **kind:** a bug.
- **change:** write both sentences for a person: "This picture is 1.4 MB. A picture can be at most 1 MB." and "This kind of file is not accepted. Upload a picture, a video or a document." (the media type may follow in brackets).
- **why:** the UI shows `detail` as it comes and must not parse it, so a person reads byte counts and a media type.
- **meanwhile:** no workaround: the sentence is shown as it is. Under a 415 the UI adds what is accepted (BF-00-24).
- **status:** open

### BF-00-24

- **found:** 2026-12-24, T00-14. The accepted types and sizes of a file (images up to 1 MB; videos and documents up to 10 MB; the formats of each) are written only in the setup guide ("Listing: what a unit is made of"). No call answers them, and the 100 KB and 300 KB of a profile picture and a cancelled cheque are only in `UI-CHANGES.md`.
- **kind:** something a screen needs that no call gives.
- **change:** a read of the limits (for example with the other value lists under `/api/v1/models`): per kind of file its formats and its largest size, and the two limits of a picture and a cheque.
- **why:** the upload says what is accepted before a person picks a file, and shrinks a picture to its limit before sending it. With the numbers written into the UI, a change of a limit in the backend leaves the UI telling the old one.
- **meanwhile:** the sentence `ACCEPTED_FILES` in `apps/web/src/lib/files/uploads.ts` and the two numbers in `apps/web/src/lib/files/shrink-image.ts`. The backend still decides: nothing is refused by the UI on these numbers.
- **status:** open

### BF-00-25

- **found:** 2026-12-24, T00-14. `GET /api/v1/auctions/{id}/blobs/{blobId}/download` of a PNG answers `Content-Type: image/png` (recorded answer `199-file-download.json`), as `participant.md`, "Files of the auction", says ("the file's own media type"). `/v3/api-docs` gives `application/octet-stream` for the 200 of every download.
- **kind:** a document that is wrong.
- **change:** in the OpenAPI document, say that a download answers the file's own media type.
- **why:** small: the contract test can only check that the document names a binary answer, not which.
- **meanwhile:** nothing depends on it. An image's source and a download link work with either.
- **status:** open

### BF-00-26

- **found:** 2026-12-24, T00-15 (while reading `participant.md`). `UI-BACKEND-INTEGRATION.md`, "Statuses and who sees what", gives four causes of a `FAILED` auction: `NO_OFFERS`, `RESERVE_NOT_MET`, `AWARD_REJECTED`, `CONFIRMATION_LAPSED`. `participant.md`, "After the close", gives five, with `NO_SECOND_OFFER`; so do the code (`AuctionStatus.java:377`, "No second offer to take the winner's price from") and the description of `AuctionStatus.details` in `/v3/api-docs`. `auctioneer.md` says no auction reaches it today.
- **kind:** a document that is silent.
- **change:** name `NO_SECOND_OFFER` in the guide's table of statuses, with when it can happen.
- **why:** the UI's list of causes was written from that table and missed one; an auction that failed for it would have shown no reason.
- **meanwhile:** `FAIL_CAUSES` in `apps/web/src/lib/auction/status.ts` has all five. No recorded answer carries it.
- **status:** open

### BF-00-27

- **found:** 2026-12-24, T00-15. In `/v3/api-docs` the `label` of `PropertyDefinition` has `"pattern": "[\\p{L}\\p{N}][^\\p{Cntrl}]*"`. `\p{Cntrl}` is a class of Java's regular expressions; an OpenAPI `pattern` is a JavaScript one, where it is no property name: `new RegExp(pattern, 'u')` throws "Invalid property name in character class". The contract test met it on the first recorded definition (`217-definition-form-revision.json`).
- **kind:** a document that is wrong.
- **change:** write the pattern so that both read it, for example `[\\p{L}\\p{N}][^\\x00-\\x1F\\x7F]*` (the same characters), on the annotation of `PropertyDefinition.label`.
- **why:** any validator or generated client that compiles the document's patterns fails on this schema, and with it on every answer that holds a property.
- **meanwhile:** `JAVA_ONLY_IN_PATTERNS` in `packages/api/openapi/overlay.mjs` translates it, and the overlay now refuses any pattern a browser cannot read. When the document is fixed the overlay says "no pattern holds \p{Cntrl} any more" and the entry is deleted.
- **status:** open

### BF-00-28

- **found:** 2026-12-24, T00-15. A definition the backend refuses for a property names the check and not the field. `POST /api/v1/meta-data/managed-types` with a `GROUP` without `properties` answers 400 `method-argument-not-valid-exception` with the violation `"details": "Invalid value for property properties[0].shapeValid"` (recorded: `213-definition-group-without-properties.json`; a `LIST` without `items` the same, `214`); a rule that does not suit the data type answers `properties[0].validatorsSupported` (`218-definition-rule-not-for-its-type.json`). `shapeValid` and `validatorsSupported` are no fields of a property.
- **kind:** a call that answers in a form a screen cannot use.
- **change:** name the field the person has to change: `properties[0].properties` or `properties[0].items` for the shape, `properties[0].validators[n]` for a rule that does not suit.
- **why:** the builder of catalogues and forms (track 50, A8 and A9) shows a violation at its field; these land on no field and can only be shown above the form, without saying which rule is meant.
- **meanwhile:** nothing in track 00 depends on it. `showOnFields` gives such a violation back as unplaced, so the builder can show its sentence above the form.
- **status:** open

## Track 10

(none yet)

## Track 20

(none yet)

## Track 30

(none yet)

## Track 40

(none yet)

## Track 50

(none yet)

## Track 60

(none yet)
