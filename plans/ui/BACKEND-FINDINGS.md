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
- **meanwhile:** `formatStoredSize` in `apps/web/src/lib/files/file-size.ts` reads `^\d+B$` in this one place and shows any other text as it comes.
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

### BF-00-29

- **found:** 2026-12-24, T00-16. The values of a definition, sent with `PATCH /api/v1/listings/{id}` (`properties: { typeId, revision, values }`). An `ADDRESS` value is taken whatever is in it: `{ "pinCode": "12", "city": "Hanumangarh" }` and `{ "pinCode": "335704" }` alone both answer 200, although the address type declares a six-digit PIN code and required parts. A key it does not know (`coordinates`) is dropped without a word, while an unknown key of the record itself is refused (`'extra' is not defined by its managed type`). A `COORDINATES` value is taken out of range: `{ "latitude": 180, "longitude": 500 }` answers 200.
- **kind:** a bug.
- **change:** check an `ADDRESS` and a `COORDINATES` value like every other one (PIN code of six digits, the required parts, latitude within ±90 and longitude within ±180), and name the part in the violation's path (`pickup.pinCode`); refuse an unknown key inside them as the record's own unknown keys are refused.
- **why:** an address of a listing or of a participant's form can be saved with half a PIN code and no street, and nothing says so. The form marks the parts as required but cannot hold the person to them: the plan's rule is that the backend judges values.
- **meanwhile:** `AddressField` (`apps/web/src/components/common/admin/AddressField.tsx`) takes only digits for the PIN code and marks the required parts; nothing refuses a half-filled address. `valuesToSend` (`apps/web/src/lib/attributes/form-values.ts`) sends no key the backend would drop.
- **status:** open

### BF-00-30

- **found:** 2026-12-24, T00-16. A refused value of a definition answers 400 `validation-exception` whose violations name the property only at the end of their `code`: `{ "code": "metadata.property.violation.display.size", "message": "…", "details": "…" }`, with `details` a copy of `message` (recorded: `225-listing-values-refused.json`). Every other violation of the API names its field in `details` ("Invalid value for property x"), which is what `UI-BACKEND-INTEGRATION.md`, "Errors", describes.
- **kind:** a document that is silent, and a call that answers in a second form.
- **change:** give a violation a field of its own for the path (`"property": "display.size"`), here and in the other violations, and say so in the guide. If the `code` stays the carrier, promise its form in the guide.
- **why:** the UI reads the path out of an error code by cutting off a prefix nothing promises. If the prefix changes, every sentence lands above the form and none at its field.
- **meanwhile:** `fieldOf` in `packages/api/src/problem.ts` cuts `metadata.property.violation.` off the code (`PROPERTY_VIOLATION`); tested on the recorded refusal.
- **status:** open

### BF-00-31

- **found:** 2026-12-24, T00-16. A `LIST` property with the rule `SIZE { min: 1, max: 3 }` ("Name 1 to 3 colours"): values without the list answer 200, with `"colours": null` 200, with `"colours": []` 400 "Name 1 to 3 colours". A `GROUP` that is left out is checked as an empty one (its required properties are asked for), a list is not.
- **kind:** a bug.
- **change:** check a list that is left out or null as an empty list, as a group is.
- **why:** the smallest size of a list holds only if the client sends the empty list; a form that leaves out what was not filled saves a record the rule forbids.
- **meanwhile:** `valuesToSend` (`apps/web/src/lib/attributes/form-values.ts`) sends every list of the definition, as `[]` when it has no entry, so that the rule speaks. Remove the special case when the backend checks a missing list.
- **status:** open

### BF-00-32

- **found:** 2026-12-24, T00-16. A value of the wrong type is answered with a sentence written for a developer, shown to the person as it is: `"Property 'Price when new' at path: 'price' must be a Exact Decimal Number, recommended for Money, Tax etc., but found as 'cheap'"`; half-filled coordinates `"… must be a Location Coordinates (Latitude, Longitude), but found as '{latitude=18.9}'"`; a null entry of a list `"Property 'Colours' at path: 'colours[1]' must not be null"`. An empty text for a number, a date or a period is such a mismatch too (`"… must be a Whole Number (-2B to 2B), but found as ''"`), where `null` is taken as no value.
- **kind:** a bug (the empty text), and wording.
- **change:** read an empty text as no value for every type but text. Word a mismatch for the person who typed it ("Enter a whole number", "Enter both latitude and longitude"), without the path and the Java-side name of the type.
- **why:** the plan shows the backend's sentence beside the field, word for word. These are the only sentences of a form its designer did not write, and they read as an error of the program.
- **meanwhile:** `valuesToSend` leaves out what is empty and sends `null` for an empty entry of a list that is no text list, so the empty-text sentence is not reached. The inputs for numbers, dates and lengths of time cannot hold a text of another kind, so the mismatch sentences are reached only by half-filled coordinates.
- **status:** open

### BF-00-33

- **found:** 2026-12-24, T00-16. A `FILE` value that names no file of the record (`"invoice": "no-such-file"`, or the id of a file that is gone) answers 404 `blob-not-found` "File not found" for the whole request, without a violation and without the property. The place of a listing's property files (`/api/v1/listings/{id}/properties/blobs`) takes `POST` and `GET …/{blobId}` only: its list answers 405, and no document says what becomes of an upload that no saved value names.
- **kind:** a call that answers in a form a screen cannot use, and a document that is silent.
- **change:** answer a `validation-exception` with a violation at the property's path, like every other refused value. Say in `ui-integration/setup.md` whether an upload that no saved value names is removed, and when.
- **why:** a form with two files cannot tell the person which one to upload again; and the UI cannot delete an upload the person replaced before saving, so it has to know that the backend does.
- **meanwhile:** `AttrFieldFile` (`apps/web/src/components/common/attributes/AttrFieldFile.tsx`) reads the chosen file and says "This file can no longer be used. Upload it again." at its field when the read answers `blob-not-found`; the save itself is answered as a general problem. Taking a file away only takes its id out of the value.
- **status:** open

### BF-00-34

- **found:** 2026-12-24, T00-17. A record's value of the data type `BIG_DECIMAL` is answered as a JSON number: a listing saved with `"price": "12345678901234567.89"` answers `"price" : 12345678901234567.89` (`GET /api/v1/listings/{id}`, `x-expand: true`). The backend kept every digit; a browser's `JSON.parse` reads the number as a double and gives `12345678901234568`. `"79900.50"` comes back as `79900.5`. The same holds for `BIG_INTEGER` and for a `LONG` above 2^53.
- **kind:** a call that answers in a form a browser cannot read exactly.
- **change:** answer the values of `BIG_DECIMAL`, `BIG_INTEGER` and `LONG` properties as text (the backend already reads them from text), or say in `UI-BACKEND-INTEGRATION.md` that a property value has at most 15 significant digits and refuse a longer one.
- **why:** the page shows a price that is not the one that was saved, and the form sends the rounded number back when the record is saved again without touching the field.
- **meanwhile:** none that is exact. `AttrValues` shows what the browser read; the form (`numberValueOf` in `apps/web/src/lib/attributes/form-values.ts`) keeps money as the text typed and sends that, so a value is exact until it is read back. A designer gives a price its two decimals with `list:display: price`.
- **status:** open

### BF-00-35

- **found:** 2026-12-24, T00-17. A revision (`GET /api/v1/meta-data/managed-types/{id}/revisions/{revision}`) answers `typeId`, `revision`, `createdAt`, `properties` and not the name of the catalogue or the form. It is the only read of a definition a participant or a visitor has: `GET /api/v1/meta-data/managed-types/{id}` and `…/summaries` answer 401 to a visitor and 403 `authorization-denied-exception` to a participant (tried as both; an auctioneer reads them).
- **kind:** a screen needs something no call gives.
- **change:** add `name` (and `type`, `CATALOGUE` or `FORM`) to `ManagedTypeRevisionVM`.
- **why:** the page of a listing shows its catalogue values under the catalogue's name ("Mobile phones"), and a participant's form step is headed by the form's name; without it the heading is a general word.
- **meanwhile:** `AttrValues` takes its heading from the screen (`title`). A screen whose viewer may read the type passes its name; any other screen passes none or a word of its own. No workaround in code.
- **status:** open

### BF-00-36

- **found:** 2026-12-24, T00-19. `POST /api/v1/verification-codes/verify` answers `{"successes": ["…"], "registrationTicket": "…"}` when the code proved an email for a registration (recorded: `openapi/answers/038-p-code-verify.json`; the smoke spec reads it on every run). `/v3/api-docs` gives that answer no fields at all; the ticket is named only in the prose of `POST /users/register`.
- **kind:** a document that is wrong.
- **change:** a schema for the answer of `verify-verification-code` with `successes` and the optional `registrationTicket`.
- **why:** the registration cannot be sent without the ticket, and a typed client does not know the field.
- **meanwhile:** `overlay.mjs` sets `CodeVerifiedAnswer` on the operation.
- **status:** open

### BF-00-37

- **found:** 2026-12-24, T00-20. A password a person chooses must match `^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)[A-Za-z\d@$!%*?&^]{6,12}$` (`UserRegistrationRQ.password`, `ChangePasswordRQ.newPassword`): at most 12 characters, and of the signs only `@$!%*?&^`. A password of 19 characters was refused with 400 `method-argument-not-valid-exception` at `password`; the message is the pattern itself.
- **kind:** the backend looks wrong.
- **change:** raise the upper limit (64 or more) and take any printable sign; answer a sentence a person can read in place of the pattern.
- **why:** a password manager's password (20 characters, or one with `#` or `-`) is refused, so people are pushed to shorter ones; and the answer cannot be shown to a person as it is.
- **meanwhile:** none in code. The seed makes passwords of 12 characters. Track 10's forms have to say the rule in words of their own before the person sends.
- **status:** open

### BF-00-38

- **found:** 2026-12-24, T00-22. `GET /api/v1/users?page=N&size=16`, every page read in turn, with 141 users in the database: without `sort` 106 different users came, 32 of them on two pages, and 35 on no page at all. The same with `sort=firstName,asc` (106 of 141) and `sort=lastName,desc` (101 of 141). With `sort=username,asc` or `sort=emailId,asc` all 141 came once. So a page is only right when the order is by a property no two users share. The cause is in `Sorting.tieBreakers` (`commons/spring-commons/.../Sorting.java:47`), as `UserDetailRepositoryImpl.searchUsers` uses it: it adds the default order (`firstName`, `lastName`) after what the client asked for, and neither is unique, so users with the same first and last name have no fixed place and MongoDB may put them anywhere in each page's query. The dev database shows it at once, because the seed makes many users of one name; in production two people called "Amit Kumar" are enough to lose one of them from the list. UI-BACKEND-INTEGRATION.md, "Pages", says nothing about the order of equal records. Added in T00-25: the auction list was measured the same way (`GET /api/v1/auctions`, 343 auctions; no `sort`, `sort=title,asc`, `sort=title,desc`; 16 and 5 a page; the 34 drafts alone): every auction came exactly once. Its order is `Sorting.tieBreakers(sort, start time desc)` (`AuctionRepositoryImpl.java:227`), so auctions with the same start (and, sorted by title, the same title) have no fixed place either; the seeded data has no two such auctions on a page boundary.
- **kind:** a bug.
- **change:** end the order of every paged query in a unique property (`_id`), best inside `Sorting.tieBreakers` so that every list gets it. The same helper orders auctions, participants, listings, addresses, components, managed types and the scheduler's history; each of them has the defect wherever its default order is not unique. Only the users list was measured.
- **why:** an administrator who pages through the users never sees some of them and sees others twice, and nothing on the screen says so. An export read page by page would miss them too.
- **meanwhile:** the users list ends every order it sends in `username,asc` (`sortParam` in `apps/web/src/app/(admin)/admin/users/_lib/users-list.ts`), and the export sorts by `username` (`_lib/export-users.ts`). With that all 141 came once for each of the four orders. The extra property can go when the backend breaks ties itself. Every other paged list of the UI has to do the same, or wait for the fix. The auction list cannot do the same: its `sort` takes `title` only (auctioneer.md, "The auction list"), so it sends no order of its own and waits for the fix (T00-25).
- **status:** open

### BF-00-39

- **found:** 2026-12-24, T00-23. `PATCH /api/v1/users/{id}` as the superadmin, on a user with the one role `auctions.admin`: `{"roles": []}` alone answers 400 `empty-update-request`; `{"roles": [], "firstName": "Probed"}` answers 200 with a new `ETag`, and the user still has the role. The same for `permissions`. `UserUpdationRQ` describes both as "New … Ids to replace this user's …"; `UserService.updateUser` (`UserService.java:870-888`) and `UserUpdationRQ.isEmpty` read them with `CollectionUtils.isNotEmpty`, so an empty list counts as not sent.
- **kind:** a bug.
- **change:** take a list that is sent and empty as "none": an empty `roles` takes the user's roles away, an empty `permissions` leaves only what every user has (`platform.user`). Only a field that is left out means "unchanged".
- **why:** an administrator cannot take a user's last role away. The request that tries is answered 200 and changes nothing, so a screen that sent it would say "User saved".
- **meanwhile:** the edit form does not send it: a save with the last role or the last permission removed is refused at the field ("The last role cannot be removed yet. Choose another role in its place."). The two rules are in `userChangeRules`, `apps/web/src/app/(admin)/admin/users/_lib/user-form.ts`, and go when this is fixed.
- **status:** open

### BF-00-40

- **found:** 2026-12-24, T00-23. `POST /api/v1/users` with a username another user has: 409 `conflict`, detail "The request conflicts with existing data", no violation. The same for a `mobileNo` another user has, on `POST /users` and on `PATCH /users/{id}`. An `emailId` another user has answers "A user with this email address already exists" on both, also without a field.
- **kind:** a bug, the same as BF-00-17 for auctions.
- **change:** a sentence of its own for the username and for the mobile number, and better the field on the Problem for all three (BF-00-08).
- **why:** the person reads "The request conflicts with existing data" and is not told what to change.
- **meanwhile:** after a 409 `conflict` both forms ask `POST /users/availability` for each unique value they sent and mark the taken ones at their fields: `namingWhatIsTaken` in `apps/web/src/app/(admin)/admin/users/_hooks/userDuplicates.ts`. That is up to three more calls for a refusal, and it goes when the Problem names the field.
- **status:** open

### BF-00-41

- **found:** 2026-12-24, T00-23. `PATCH /api/v1/users/{id}` with `{"mobileNo": ""}` on a user who has a number: 400 `method-argument-not-valid-exception`, violation on `mobileNo` (`must match "^[6-9]\d{9}$"`). No other value means "no number": a field left out is "unchanged". `profilePicture` has such a value ("an empty text takes it away").
- **kind:** something a screen needs that no call gives. The number is optional when a user is created.
- **change:** take an empty `mobileNo` as "remove the number" and clear `mobileNoVerified` with it, as an empty `profilePicture` removes the picture. `PATCH /users/me` was not probed; if it behaves alike, there too.
- **why:** a number typed by mistake, or one the user no longer has, stays on the account. Numbers are unique (BF-00-40), so nobody else can be given it either.
- **meanwhile:** the edit form refuses a save that empties a saved number: "A mobile number can be replaced, but not removed" (`userChangeRules`, the same file as BF-00-39). The rule goes when this is fixed.
- **status:** open

### BF-00-42

- **found:** 2026-12-24, T00-24. `GET /api/v1/users` answers no version for a user: a row has no `version` and the list has no `ETag` per row (the recorded answer `169-users.json`). `PATCH /api/v1/users/{id}` requires `If-Match` (UI-BACKEND-INTEGRATION, "ETag and If-Match").
- **kind:** something a screen needs that no call gives.
- **change:** a `version` on each user of the list (and of `GET /users/{id}`'s body), so that a row's "Disable", "Enable" and "Unlock" can send the version the row was read with. Or say in the guide that a row action is meant to read the user first.
- **why:** a row action costs two calls, and the check protects nothing: the version sent is one read a moment before, not the one the person looked at. A user changed by someone else since the list was read is changed again without a word.
- **meanwhile:** each row action and each bulk action reads the user with `GET /users/{id}` and sends its `ETag`: `changeUser` in `apps/web/src/app/(admin)/admin/users/_hooks/useUserActions.ts`. "Assign role" builds the new roles from that read too, not from the row.
- **status:** open

### BF-00-43

- **found:** 2026-12-24, T00-24. `GET /api/v1/users` never lists the caller: two users administrators each find the other with `phrases=<username>` and neither finds themself (0 found); `GET /api/v1/users/{id}` answers their own account. The cause is `UserDetailRepositoryImpl.searchUsers` ("Not to include the currently logged-in user"). No document says so: UI-BACKEND-INTEGRATION and ui-status describe the list without it, and UI-DESIGN-BRIEF ("nobody deletes their own account", line 1349) reads as if one's own row were there.
- **kind:** a document that is silent. Whether the rule itself is wanted is the backend owner's to say.
- **change:** say in the guide that the list, its total and its filters leave out the caller. If it is not wanted: list the caller too; the UI already shows what cannot be done to one's own account (delete, roles and permissions) disabled with the reason.
- **why:** an administrator who searches for their own name is told "No users match these filters", and every total on the page is one less than the number of users. Their own account opens only at its address (`/admin/users/{id}/view`), which nothing on the list links to.
- **meanwhile:** nothing to work around. The disabled delete with its reason is shown where one's own account can be reached: the menu of its view page and the danger zone of its edit form.
- **status:** open

### BF-00-44

- **found:** 2026-12-24, T00-24. A staff user with the role `security.users.admin` sends `PATCH /api/v1/users/{their own id}` with `{"enabled": false}` and their current `If-Match`: 200. Their next call is answered 401 `unauthorized` ("your account was changed"), and they cannot sign in again until someone else enables them. `DELETE` of one's own account is refused (403 `user-self-delete-not-allowed`), and so are one's own roles and permissions (403 `user-self-access-update-not-allowed`); `UserService.updateUser` has no such rule for `enabled`.
- **kind:** a bug, or a rule left out: it looks like the third of the same family.
- **change:** refuse `enabled: false` on the caller's own account with a code of its own (for example 403 `user-self-disable-not-allowed`), as the delete is.
- **why:** an administrator can lock themself out with one click, and the last administrator of an installation could not be let in again through the UI.
- **meanwhile:** not worked around: the UI offers "Disable account" on one's own account, as the backend allows it. One's own account is reached only at its address (BF-00-43), not from the list. If the rule comes, it is one line in `userActions` (`apps/web/src/app/(admin)/admin/users/_lib/user-actions.ts`), like the delete's.
- **status:** open

### BF-00-45

- **found:** 2026-12-24, T00-24, while seeding a role for a test. `POST /api/v1/roles` with a new `name` and a new `label` but the `description` of another role: 409 `conflict`, "The request conflicts with existing data", no violation. `Role.java` has a unique index on each of `name`, `label` and `description`.
- **kind:** a bug: a description is free text, and two roles may well be described alike. The refusal names no field (as BF-00-40).
- **change:** drop the unique index of `description`; name the field on the Problem for `name` and `label`.
- **why:** the Roles form (track 50) cannot tell the person which of three fields to change, and "Read-only access" can describe one role only.
- **meanwhile:** only the test seed is touched: `seedRole` in `apps/web/e2e/support/seed/users.ts` puts the role's name into its label and its description.
- **status:** open

### BF-00-46

- **found:** 2026-12-24, T00-25, looking at the auction list. `GET /api/v1/auctions` answers `"accessibility": {"PUBLIC": "Public - Any registered user can view and participate"}` and `"direction": {"FORWARD": "Forward/Ascending Price - Sell side"}` (`Accessibility.java:19-20`, `Direction.java:19-20`; the other two are "Private - Only registered users the auctioneer invites can view and participate" and "Reverse/Descending Price - Buy side"). Every other named value of an auction has a word or two as its label ("Live", "Simple"). UI-DESIGN-BRIEF.md, "Auction list", "Data per row", wants "direction (Forward / Reverse), accessibility (Public / Private)".
- **kind:** something a screen needs that no call gives: a short label. The sentence is right for the choice in the setup, and too long for a row, a card or a pill.
- **change:** give these two values a short label ("Public", "Private", "Forward", "Reverse") and keep the sentence as a description beside it, or say in the guide that the UI holds the short words.
- **why:** shown as it comes, the label made the row wider than the table (the row's actions were off the screen at 1440) and wider than the card on a phone. A word the UI holds itself is not translated or changed with the backend's.
- **meanwhile:** `SHORT_WORDS` and `shortWordOf` in `apps/web/src/app/(admin)/admin/auctions/_lib/auction-display.ts` hold the four words; the backend's sentence is the tooltip of the tag (`AuctionProtocolTags` in `_components/list/AuctionListCells.tsx`). A value not in the table shows the backend's label. Both can go when the backend sends a short label.
- **status:** open

### BF-00-47

- **found:** 2026-12-24, T00-25. The design brief wants "Useful tabs, each with a count" above the auction list (UI-DESIGN-BRIEF.md, "Auction list"). No call counts auctions by status: `GET /api/v1/auctions` answers one total, for the filters sent. ui-status A, "Calls it makes", notes the UI's way, "`getAuctions` with `size=1`, one request per tab", as fitting. The users list has the same need and the same way (three tabs).
- **kind:** something a screen needs that no call gives.
- **change:** a call that answers the totals by status for the caller's auctions (for example `GET /auctions/counts` → `{"DRAFT": 43, "LIVE": 20, …}`), or the totals by status beside `page` in the list's answer.
- **why:** seven requests where one would do, at every read of the tabs: when the list opens, every 30 seconds while it is open, and whenever a row moves to another status. Seven totals read one after another can also disagree with each other for a moment.
- **meanwhile:** `auctionQueries.count` in `apps/web/src/app/(admin)/admin/auctions/_hooks/auctionQueries.ts` asks for one auction per tab and reads `page.totalRecords`; `useAuctionStatusCounts.ts` runs the seven. (`userQueries.count` does it for users.) One query replaces them when the call exists.
- **status:** open

## Track 10

Found against the backend at `9d8d6210` (branch `parminder`), started with `node scripts/backend.mjs start`.

### BF-10-01

- **found:** 2026-12-25, T10-01. An administrator created four accounts (`POST /api/v1/users` with `enabled: false`, `accountNonLocked: false`, `accountNonExpired: false`, `credentialsNonExpired: false`), each email verified. `POST /login` with the account's username and a **wrong** password answered 401 `disabled-exception` ("User is disabled"), `locked-exception`, `account-expired-exception`, `credentials-expired-exception`: the same as with the right password. An unknown username answers `bad-credentials-exception`. The guide ("Signing in and the session") and the brief (R1: "Never say which of the two was wrong") want a wrong password to tell nothing, and `SignInChecker`'s own comment says of the email check "Never run it before the proof".
- **kind:** a bug.
- **change:** check the account's status after the proof, as the unverified email is: a wrong password answers `bad-credentials-exception` whatever the account's state.
- **why:** anyone can ask whether a username, an email or a mobile number has an account, and whether it is disabled or locked, by typing it with any password. The screens of this track take care not to tell that anywhere else (the same answer for every address at a code, at a forgotten password).
- **meanwhile:** nothing the UI can do: it shows the sentence of the code it gets (`apps/web/src/components/auth/sign-in-refusal.ts`).
- **status:** open

### BF-10-02

- **found:** 2026-12-25, T10-01. The same probe: `POST /login` answers 401 `account-expired-exception` ("User account has expired") and `credentials-expired-exception` ("User credentials have expired") for an account created with `accountNonExpired: false` or `credentialsNonExpired: false`. The guide ("Signing in and the session") names `bad-credentials-exception`, `email-id-not-verified-exception`, `disabled-exception` and `locked-exception` only, and brief R1 has no state for the two.
- **kind:** a document that is silent.
- **change:** name the two codes in the guide, and say what a person does about each: who sets an account or a password to "expired", and whether a forgotten-password change ends an expired password.
- **why:** the UI can only say "Contact your administrator", and does not know whether that is true for an expired password.
- **meanwhile:** `sign-in-refusal.ts` says "This account has expired. Contact your administrator." and "Your password has expired. Contact your administrator."
- **added 2026-12-25, T10-06:** asked on the backend. An account created with `credentialsNonExpired: false` set a new password with a recovery code (`POST /users/password-recovery` 200), and `POST /login` with that new password still answered 401 `credentials-expired-exception`. So a person cannot end an expired password themselves, and "Contact your administrator" is true today. If a forgotten-password change should end it, that is a change in the backend.
- **status:** open

### BF-10-03

- **found:** 2026-12-25, T10-02. An administrator created an account (its password mailed, its email verified). Signed in with a one-time code: `POST /login/otp` answered 200 with `promptChangePassword: true`, and `GET /api/v1/users/me/info` in that session says `promptChangePassword: true`, yet the session is not held: `GET /api/v1/users/me/bank-details` answered 200. The same account signed in with the mailed password: the same `true` in both answers, and `GET /api/v1/auctions` answered 403 `password-change-required-exception`. The guide ("A mailed password is changed first") says "A sign-in by one-time code, magic link or Google is not held", and `PasswordChangedAuthorizationManager` marks only a password sign-in's session.
- **kind:** a bug, or a document that is silent: the field tells the account's flag, and nothing tells the session's state.
- **change:** let the sign-in answer and `GET /users/me/info` say whether **this session** is held to the password change: `promptChangePassword: false` for a session that is not held, or a field of its own beside it.
- **why:** after a reload the UI knows only `GET /users/me/info`. It cannot tell a held session from a free one, so it cannot both keep a held person on the password change and leave a person who signed in by code alone.
- **meanwhile:** a sign-in with a code never goes to the password change (`afterCodeSignInPath` in `apps/web/src/app/(auth)/sign-in/_hooks/useCodeSignIn.ts`). A person who signed in by code and opens `/sign-in` again is still sent to `/change-password` by track 00's `afterSignInPath`, where they can change the password or leave. The screen says "Your password is still the one from our email", which is true of both. Sending them on instead was tried (2026-12-25): a held session gets 403 `password-change-required-exception` from `GET /api/v1/auctions/public` too, and the home page does not route it yet.
- **status:** open

### BF-10-04

- **found:** 2026-12-25, T10-02. `POST /otp/generate` twice within a minute: 429 `otp-regeneration-too-early`, detail "An OTP was sent recently. You can request a new one after 1 Minute", no `Retry-After` header. The same sentence came a few seconds and half a minute after the first code. The guide ("A forgotten password", table of codes) gives "… after 42 Seconds" as the example and says "keep Resend off until then".
- **kind:** something a screen needs that no call gives (and a document that is wrong about the sentence).
- **change:** a `Retry-After` header with the seconds left on the 429s of a code (`…-regeneration-too-early`, `…-generation-limit-exhausted`, `…-too-many-attempts`), or the instant in the problem's body.
- **why:** brief R2 asks for the wait as a countdown. The screen can count from the moment it asked for a code itself; when the 429 comes first (the page was opened again, the code was asked for on another screen) it does not know how long is left.
- **meanwhile:** on that 429 the screen waits a whole minute, the longest it can be (`isAskedTooSoon` in `apps/web/src/components/auth/code-problems.ts`, used by `useCodeSignIn.ts`). For the hour-long waits it shows the sentence and counts nothing.
- **status:** open

### BF-10-05

- **found:** 2026-12-25, T10-03. `POST /api/v1/verification-codes/generate` without a session, with `{"subject": "not an email"}` and with a username as subject: 200 "Verification Code has been generated successfully and sent to the email" both times. `UserService.generateVerificationCode` refuses only a mobile number; `verifyVerificationCode` then answers `verification-code-subject-unknown` for such a subject. An empty subject is 400 `http-message-not-readable-exception`, not a validation answer with the field.
- **kind:** looks wrong.
- **change:** refuse a subject that is neither an email nor a mobile number with a 400 that names the field (and an empty one the same way), before a code is made.
- **why:** the answer says a mail was sent when none can arrive, a code is stored for a subject that can never be verified, and the call is open to anyone.
- **meanwhile:** nothing needed. The screens send an email only (`ProveEmail` refuses anything else before the call).
- **status:** open

### BF-10-06

- **found:** 2026-12-25, T10-04. `POST /api/v1/users/register` answered 201 with the new id, and `GET /api/v1/users/me/info` with the same cookies answered 401 `insufficient-authentication-exception`: a registration opens no session. `POST /login` with the new username and password then answered 200.
- **kind:** something a screen needs that no call gives.
- **change:** let a successful registration open the session of the new user (as a sign-in does), or say in the guide that the UI signs in after it.
- **why:** brief R4 says "The account is ready at once: the person is signed in and goes on". The guide's registration paragraph is silent on the session.
- **meanwhile:** after the 201 the page calls `POST /login` with the password the person just typed (`signInAs` in `apps/web/src/components/auth/useRegistration.ts`). When that call fails, the person lands on the sign-in page with "Your account is ready. Sign in to continue."
- **status:** open

### BF-10-07

- **found:** 2026-12-25, T10-06. `POST /api/v1/users/password-recovery/code` answered 202 `{"successes": ["If this username or email has an account, a code to set a new password was sent to its email"]}`. The OpenAPI document of the same backend (`send-password-recovery-code`) declares the 202 as `APIResponse` (`errorCount`, `errors`, `values`), which the generated types of `packages/api` repeat. `recover-password` beside it is declared as the write answer it gives.
- **kind:** a document that is wrong.
- **change:** declare the 202 of `send-password-recovery-code` with the schema of the answer it gives (`successes`).
- **why:** the UI shows this sentence to the person (brief R9: "show the platform's answer"), and the types say the field is not there.
- **meanwhile:** `sentenceOf` in `packages/api/src/account/password.ts` reads `successes` from the body without the declared type; the screen has the sentence as a fallback of its own (`CODE_ANSWER` in `forgot-password/_components/ForgotPassword.tsx`).
- **status:** open

### BF-10-08

- **found:** 2026-12-25, T10-07. An account an administrator created, signed in with the mailed password (`promptChangePassword: true`, other calls 403). `PUT /api/v1/users/me/password` with `oldPassword` and `newPassword` both the mailed password: 200 "Password Changed successfully". The sign-in after it, with the same mailed password: 200 `promptChangePassword: false`, and `GET /api/v1/users/me/bank-details` 200.
- **kind:** looks wrong.
- **change:** refuse a new password that equals the current one (a 400 at `newPassword`), at least while the change of a mailed password is due.
- **why:** the hold exists so that a password which travelled by email stops being the account's password. Changed to itself, it stays, and the hold is gone.
- **meanwhile:** the form refuses it before the call ("Choose a password other than the current one", `rulesOf` in `apps/web/src/components/auth/useOwnPasswordChange.ts`). A caller of the API is not stopped by that.
- **status:** open

### BF-10-09

- **found:** 2026-12-25, T10-08. A participant with a saved mobile number, `PATCH /api/v1/users/me`: `{"mobileNo": ""}` answered 400 with `must match "^[6-9]\d{9}$"` at `mobileNo`; `{"mobileNo": null}` answered 400 `empty-update-request` ("Nothing to update, send at least one field to change"), and the number stayed. It is BF-00-40's second half on the person's own call.
- **kind:** something a screen needs and no call gives.
- **change:** let a person take their mobile number away: take `"mobileNo": ""` as "none", as `"profilePicture": ""` already is.
- **why:** the number is optional at the sign-up and no code is sent to it; a person who gave one cannot withdraw it, only replace it with another.
- **meanwhile:** the profile says "A mobile number can be replaced, but not removed" at the field (`profileRules` in `apps/web/src/app/(main)/profile/_lib/profile-form.ts`).
- **status:** open

### BF-10-10

- **found:** 2026-12-25, T10-11. A participant without accounts, `POST /api/v1/users/me/bank-details` with `"primary": false`: 201, and the list shows the one account with `primary: false`. With two accounts, `PATCH …/{id}` `{"primary": false}` on the primary one: 200, and no account is primary. `DELETE` of the primary one: 200, and the account that stays is not primary. Only `"primary": true` is looked after (it takes the mark from the other account). The brief (R7, `UI-DESIGN-BRIEF.md:1272`) says "one account marked primary"; `participant.md` says nothing about who keeps that true.
- **kind:** a bug, or a document that is silent.
- **change:** keep one primary account while a person has any: the first account is primary whatever is sent; `primary: false` on the primary one is refused (or ignored); deleting the primary one either names its successor in the same call or makes another one primary. Or say that "no primary account" is a state the screens must show.
- **why:** the UI has to keep the rule with what it sends, and cannot keep it for a call made elsewhere; removing the primary account takes two calls (the mark, then the removal), and when the second fails the mark has moved.
- **meanwhile:** the first account is sent as primary and the switch is locked; the primary account's switch is locked ("Make another account primary to change it"); the removal of the primary account asks for its successor and marks it first (`remove` in `apps/web/src/components/common/bank/useBankAccounts.ts`); a list without a primary account says "None of your accounts is primary" (`BankAccountsCard.tsx`).
- **status:** open

### BF-10-11

- **found:** 2026-12-25, T10-11. `POST /api/v1/users/me/bank-details` with `bank` the id of "AU Small Finance Bank" (`ifscPrefix` `AUBL`) and `"ifscCode": "AIRP0123456"` (the prefix of Airtel Payments Bank): 201, saved as sent. And a code of the wrong shape (`"ifscCode": "ABC"`) answers 400 with the message `must match "^[A-Z]^[A-Z]{4}0[A-Z0-9]{6}$0[A-Z0-9]{6}$"` at `ifscCode`: the pattern is `^[A-Z]{4}0[A-Z0-9]{6}$`, and the `{4}` in it was taken for a placeholder of the message. `accountNo` answers `must match "^\d{9,18}$"` (BF-00's finding on patterns as messages, here too).
- **kind:** a document that is silent (is a code of another bank meant to pass, as after a merger of banks?), and a bug (the message).
- **change:** say whether `ifscCode` must start with the bank's `ifscPrefix`, and refuse it at `ifscCode` if so; give `ifscCode` and `accountNo` a sentence of their own.
- **why:** the account a refund goes to can name one bank and carry the code of another; the pattern's message cannot be shown to a person.
- **meanwhile:** the form checks both shapes itself with its own sentences and names the bank from the code (`bank-form.ts`, `BankAccountFields.tsx` in `apps/web/src/components/common/bank/`); "Not right?" still lets a person pick another bank than the code names, because nothing says it is wrong.
- **status:** open

### BF-10-12

- **found:** 2026-12-25, T10-11. A participant saves an account number they have saved already (the same bank, another bank, or another branch of the same bank): 409 `conflict`, "The request conflicts with existing data", no violation and no field. Another person saving that same number: 201. Recorded: `packages/api/src/account/__tests__/answers/bank-detail-409-conflict.json`. It is BF-00-40 on this call.
- **kind:** a bug.
- **change:** a code of its own (for example `bank-account-already-saved`) with a sentence, or a violation at `accountNo`.
- **why:** the answer does not say what conflicts; the UI can only infer it from having asked which cases answer 409.
- **meanwhile:** every 409 `conflict` of the save is said at the account number: "You have saved this account number already" (`useBankAccountForm.ts`).
- **status:** open

## Track 20

### BF-20-01

- **found:** 2026-12-25, T20-01. A scheduled auction was published (`POST /api/v1/auctions/{id}/publish`, 200). `GET /api/v1/auctions/{id}/setup-summary` afterwards answers `"publishable": true`, `"entryCloseRequired": false`, and a second publish is refused with 409 `auction-publish-not-allowed` ("Only an Auction still being set up can be published, this one is Published"). `setup.md`, "Screen 6: Review and publish (the setup summary)", says of `entryCloseRequired` that it is "always `false` once the auction is published" and says nothing of `publishable`.
- **kind:** a document that is silent, or a bug: `publishable` reads as "can be published now".
- **change:** answer `publishable: false` once the auction is no longer being set up, or say in `setup.md` that it only tells whether the setup is complete and that the status decides.
- **why:** a screen that enables "Publish" from `publishable` alone, as `setup.md` words it ("The UI should disable Publish while `publishable` is `false`"), offers it on a published auction and gets a 409.
- **meanwhile:** the UI offers publishing by the status first (`apps/web/src/app/(admin)/admin/auctions/_lib/auction-actions.ts`: only DRAFT and SCHEDULED) and reads `publishable` only then.
- **status:** open

(none yet)

### BF-20-02

- **found:** 2026-12-25, T20-03. A published auction whose start trigger was paused (`POST /api/v1/scheduler/triggers/auction-start/{id}/pause`) is listed by `GET /api/v1/auctions/needs-attention` two minutes after its start with `"reason": {"START_OVERDUE": "Start overdue"}`, `"actions": ["RUN_NOW", "CANCEL"]` and `"message": "The auction was to start at 25 Dec, 2026 7:38AM IST but has not started."`. `auctioneer.md`, "Auctions that need attention", shows a message of two sentences ("The winner did not complete Winning amount by …. Running it ends the auction as unfulfilled.") and says of running "say so before the click, `message` does"; the brief (A) calls it "one sentence that says what happened and what running it does".
- **kind:** the backend and the document disagree: this message says what happened and not what running does.
- **change:** end the message of every reason that offers `RUN_NOW` with what running does, for an overdue start that the auction starts now and runs for its whole duration from now.
- **why:** the screen asks "Run it now?" with this sentence and nothing else; who clicks does not learn that the auction then runs its full length from this moment, with a later close than scheduled.
- **meanwhile:** the question shows the message as the backend sends it (`apps/web/src/app/(admin)/admin/auctions/page.tsx`); the UI adds no sentence of its own, since it cannot know what running does for each reason.
- **status:** open

### BF-20-03

- **found:** 2026-12-25, T20-05. `GET /api/v1/auctions/model/direction-types` answers `[{"FORWARD":"Forward/Ascending Price - Sell side"},{"REVERSE":"Reverse/Descending Price - Buy side"}]`, `accessibility-types` `"Public - Any registered user can view and participate"` and `"Private - Only registered users the auctioneer invites can view and participate"`, `unit-types` `"Single Item (Atomic)"` and `"Bundle of identical or different items (Atomic)"`. `UI-DESIGN-BRIEF.md`, B1, shows these fields as "Forward (selling) / Reverse (buying)", "Public (anyone may join) / Private (by invitation only)" and "Single unit / Bundle", and the guide says "Never hard-code an enum".
- **kind:** the backend and the document disagree: the labels of three model lists are not the words the brief puts on the screen.
- **change:** either word the three lists' labels as the brief has them (a short name; a second sentence, where one is wanted, as its own field the way `monetary-rounding-modes` has `label` and `summary`), or change the brief to the labels the lists answer.
- **why:** the screen may not write an option's words itself, so an auctioneer reads "Single Item (Atomic)" and "Forward/Ascending Price - Sell side" on the first screen of the setup, where the brief promises plain words.
- **meanwhile:** the Basics screen shows each label as the backend answers it (`apps/web/src/app/(admin)/admin/auctions/_components/wizard/ui/ModelChoiceGroup.tsx`); nothing is reworded in the UI.
- **status:** open

### BF-20-04

- **found:** 2026-12-25, T20-05. `GET /api/v1/auctions/model/monetary-rounding-modes?currency=XXX` (a currency `GET …/model/currencies` does not list) answers 500 with `"code": "illegal-argument-exception"`. With `INR`, `USD` or no `currency` it answers 200 with the four modes.
- **kind:** the backend looks wrong: a value the caller got wrong is answered as a server error.
- **change:** answer 400 with a `code` of its own and a `detail` that names the currency and says which are supported (or a violation on `currency`).
- **why:** a 500 reads as "the platform is broken" in the UI and in the logs; a draft whose currency a later deployment no longer supports would show its rounding modes as unreadable, with nothing to tell the auctioneer to pick another currency.
- **meanwhile:** the screen asks only for a currency the `currencies` list or the auction itself holds; when the read fails it says the list could not be read and offers "Try again" (`_components/wizard/ui/ListNotRead.tsx`).
- **status:** open

### BF-20-05

- **found:** 2026-12-25, T20-06. On a draft with a description and a reference: `PATCH /api/v1/auctions/{id}` with `{"description": null}` answers 400 `empty-update-request` ("Nothing to update, send at least one field to change"), with `{"referenceId": null}` the same, and with `{"referenceId": ""}` 400 `method-argument-not-valid-exception`. Both read back unchanged. `setup.md`, "Create", lists both as optional, and "Edit" says of `startEmailLead` alone that `null` removes it.
- **kind:** the screen needs something no call gives: a description or a reference, once saved, can be changed but not removed.
- **change:** take `null` (or the empty text) for `description` and for `referenceId` in `PATCH /auctions/{id}` as "remove it", the way `settings.startEmailLead: null` turns the email off, and say so in `setup.md`, "Edit".
- **why:** both fields are optional on the screen. An auctioneer who empties the description of a draft and saves gets no error from the backend when another field changes with it, and the old text stays on the auction page.
- **meanwhile:** the Basics screen does not send an emptied text and says on the field, before it sends anything, "A description can be changed but not removed once it is saved. Put a text in again." (`apps/web/src/app/(admin)/admin/auctions/_lib/wizard/validation.ts`, `validateBasics`).
- **status:** open

### BF-20-06

- **found:** 2026-12-25, T20-06. `PATCH /api/v1/auctions/{id}` with `{"settings": {"startEmailLead": null}}` answers 200 and the settings read back without `startEmailLead`, as `setup.md`, "Edit", says. The OpenAPI document types the field in `AuctionSettingsUpdationRQ` as `string` (`format: duration`), not nullable, although its description says "null for none".
- **kind:** the backend and the document disagree: the OpenAPI document does not allow the value that turns the email off.
- **change:** mark `startEmailLead` of `AuctionSettingsUpdationRQ` as nullable in the OpenAPI document.
- **why:** the generated types refuse `null`, so the one call that turns the email off does not compile without a type of the UI's own.
- **meanwhile:** `packages/api/src/auction-setup/basics.ts` widens the type itself (`AuctionSettingsChange`) and casts the body where it is sent; a contract test sends `null`.
- **status:** open

### BF-20-07

- **found:** 2026-12-25, T20-06. `POST /api/v1/auctions` with the title `"… wow!"` answers 400 with the violation `{"message": "must match \"[^`~!?^]+\"", "details": "Invalid value for property title"}`; a title of three characters answers `"size must be between 5 and 100"`, sixteen tags `"size must be between 0 and 15"`on`tags`, and a bad tag names the property `tags[]` without saying which tag. The tag's own message is a sentence ("must be 2 to 10 letters or digits, words separated by single spaces"), and so is the start email's.
- **kind:** the backend looks wrong: three violations of the auction's create and update answer the validator's default text, one of them a regular expression.
- **change:** give `title` (length and characters), `tags` (count) and `description` (length) messages of their own, as the tag's name and `settings.startEmailLeadAllowed` have; name the index of a bad tag (`tags[1]`).
- **why:** the guide says to show a violation's message beside its field. "must match "[^`~!?^]+"" beside the title tells an auctioneer nothing.
- **meanwhile:** the Basics screen checks the same rules itself before it sends, in words of its own ("A title takes none of `~ ! ? ^",`validateBasics`; a tag is checked as it is added, `_lib/wizard/basics.ts`), so the backend's texts show only if the two ever differ.
- **status:** open

### BF-20-08

- **found:** 2026-12-25, T20-07. `GET /api/v1/auctions/auctioneer-candidates` without `phrases` answered all 425 users of the dev database who can be named, in one array, in an order that is neither by username nor by name. `setup.md`, "The auctioneers", says to call it "when the screen opens", and names no order and no limit. Its example of an entry also leaves out `deleted`, which the backend sends (always `false` here).
- **kind:** the backend looks wrong: a list a screen opens with has no limit and no stated order.
- **change:** answer the candidates sorted (by first and last name, then username) and at most a page of them (or a `size`, with the total), and say both in `setup.md`; add `deleted` to the example.
- **why:** a platform with many administrators sends every one of them, with email and mobile number, each time the Basics screen's search is opened; and without an order the first entries shown are arbitrary.
- **meanwhile:** the search asks only when its field is first opened, sorts what it gets by name and shows the first 20 with "Showing 20 of 425. Type a name to narrow the list." (`_lib/wizard/auctioneers.ts`, `candidatesToShow`). The preselection of the signed-in user asks with the username as the phrase, never for the whole list.
- **status:** open

### BF-20-09

- **found:** 2026-12-25, T20-08. `POST /api/v1/auctions` and `PATCH /api/v1/auctions/{id}` with a unit whose item names a listing id that does not exist (`65f014c3e9dc326dd15edef0`) answer 409 `listing-not-enough-quantity-available`, "Not enough quantity available for auction", for a single unit and inside a bundle alike. `setup.md`, "Screen 1", "Errors", says `listing-not-found` 404, "a listing id is unknown: reload the listings".
- **kind:** the backend and the document disagree.
- **change:** answer 404 `listing-not-found` for a unit that names an unknown listing, as the guide says, or correct the guide.
- **why:** the two need different answers from the screen: a listing that is gone has to be taken out of the unit, one short of stock needs a smaller quantity.
- **meanwhile:** the Basics screen shows either refusal on the listings of the unit (`_lib/wizard/basics.ts`, `FIELD_OF_UNIT_REFUSAL`); a listing that is gone shows no stock in its row.
- **status:** open

### BF-20-10

- **found:** 2026-12-25, T20-08. The refusal of a unit that asks for more than is free is the same sentence whatever was asked: 409 `listing-not-enough-quantity-available`, "Not enough quantity available for auction". It names neither the listing nor how much of it is free, also for a bundle of several listings. A bundle's quantity below 1 is the violation `unit.items[].quantity`, without the place in the list; the guide's table says `unit.items[n].quantity`.
- **kind:** the backend looks wrong: a refusal that does not say which of several listings it is about.
- **change:** name the listing and its free stock in the `detail` ("Only 3 of iPhone X are free, 9 were asked for"), and write the index into the property of a bundle item's violation.
- **why:** an auctioneer who put five listings into a bundle is told only that something is not enough.
- **meanwhile:** each row of the unit reads its listing's free stock itself and says "Up to 5 can be taken", or "Only 5 can be taken" in red when the quantity is above it (the free stock and what the saved unit holds already, `_lib/wizard/unit.ts`, `mostOf`); the backend's sentence is shown under the rows.
- **status:** open

### BF-20-11

- **found:** 2026-12-25, T20-08. `GET /api/v1/listings/summaries` without `phrases`, the call `setup.md` ("Listing: what a unit is made of") gives for the unit's picker, answered all 1,026 listings with free stock of the dev database in one array. It has no page and no size.
- **kind:** the backend looks wrong: a list a screen opens with has no limit (as BF-20-08 for the auctioneer candidates).
- **change:** page the summaries, or give them a `size` with the total.
- **why:** the picker shows a handful and narrows by typing; the whole catalogue is sent each time it opens.
- **meanwhile:** the picker reads `GET /api/v1/listings?available=true&phrases=&page=0&size=16` instead (paged, by name, with `quantity.available` and the sub-category), `packages/api/src/auction-setup/listings.ts`, `searchAuctionListings` with `withFreeStock`.
- **status:** open

### BF-20-12

- **found:** 2026-12-25, T20-08b. The OpenAPI document marks `visibility` of `ReservePricePolicyInput` as required. `POST /api/v1/auctions/{id}/policies` with `{"type":"RESERVE_PRICE_POLICY","basis":"AMOUNT_BASED","value":5000}` answers 201, and the policy reads back `{"HIDDEN":"Hidden"}`, as `setup.md`, "The reserve price", says ("Left out, it is `HIDDEN`").
- **kind:** the OpenAPI document and the backend disagree (as BF-20-06).
- **change:** mark `visibility` as optional in the schema of the reserve price policy's input.
- **why:** the generated types make every caller send a field the backend does not need.
- **meanwhile:** none needed: the Basics screen always sends who sees the reserve.
- **status:** open

### BF-20-13

- **found:** 2026-12-25, T20-09. A draft is read at `ETag "1"`. Somebody else saves it (`PATCH /api/v1/auctions/{id}` with `If-Match: "1"`, answered `"2"`). `POST /api/v1/auctions/{id}/blobs` then answers 201 with `ETag "3"`, with no `If-Match` and also with `If-Match: "1"`: the header is not looked at. `DELETE /api/v1/auctions/{id}/blobs/{blobId}` with `If-Match: "1"` answers 200 likewise. `UI-BACKEND-INTEGRATION.md` (line 182) tells the UI to replace the version it holds "with the one each write answers (adds, deletes, uploads and the publish answer one too, but need no `If-Match`)".
- **kind:** the backend looks wrong (or its guide does): the two rules together let a change be overwritten unseen.
- **change:** let the writes that need no `If-Match` check one that is sent (409 `resource-changed` when it is not the current version), for an auction's files and for `POST` and `DELETE` of a policy. Or say in the guide that the version such a write answers may be taken only when it is the one right after the version held.
- **why:** a screen that follows the guide holds `"3"` after the upload while it still shows the auction as of `"1"`. Its next save is sent with `If-Match: "3"` and accepted, and where it sends a whole part of the setup (offer rules, a workflow step, the sub-categories) it replaces what the other person saved, with nobody told. That is the case the version check is there to stop.
- **meanwhile:** the wizard takes the version an upload or a delete of a file answered only when it is one more than the version it holds (`_lib/wizard/setupVersion.ts`); otherwise it keeps its own, tells "changed elsewhere", and its next save is refused and asks. This reads the `ETag` as a count, which no document promises: a tag that is no count is taken as the guide says. The policy calls sent through the wizard's `save` (`POST`, `DELETE`) still take the answered version as it comes. Asked again on 2026-12-25 for T20-11b: `POST /api/v1/auctions/{id}/policies/{progressionId}/price-rule-policies` and `DELETE …/price-rule-policies/{policyId}` answer 201 and 200 with `If-Match: "1"` on an auction at `"7"` and `"10"`: the same holds for a price rule added or deleted, while a rule changed (`PUT …/policies/{policyId}`) is refused with `resource-changed` as it should be.
- **status:** open

### BF-20-14

- **found:** 2026-12-25, T20-10. `GET /api/v1/auctions/model/<list>` has lists for the offer visibilities, the participant visibilities, the clock formats and the clock's threshold actions, but none for the mechanism: no path under `/auctions/model` answers `OPEN`, `SEALED`, `CLOCKED`. `UI-BACKEND-INTEGRATION.md` says "Never hard-code an enum", and the list of what has no model list in `ui-integration/setup.md` ("No list exists for the step types, payment head types and bases, …; hard-code them") does not name the mechanism. The backend has the sentences: a saved protocol reads back `{"OPEN": "Open offers, each beating the standing price"}`, and `Mechanism.java` holds one for each.
- **kind:** a screen needs something no call gives (or the guide leaves it out of its hard-code list).
- **change:** add `GET /api/v1/auctions/model/mechanism-types`, answering the three as name and label like the other lists. Or name the mechanism in setup.md's list of values to hard-code.
- **why:** the Offer rules screen offers the mechanism before anything is saved, so it cannot take the words from a read. A fourth mechanism, or a changed sentence, would then not reach the screen.
- **meanwhile:** the three are written into `_components/wizard/offer-rules/ProtocolRows.tsx` with the sentences `Mechanism.java` holds today, and into the form's rules (`_lib/wizard/offer-rules.ts`). The same holds for what a clock rule moves the price by (T20-12): `basis` is `AMOUNT_BASED` or `PERCENTAGE_BASED`, no list answers the two, and setup.md's hard-code list names "payment head types and bases" only; they are written into `offer-rules/clock/ClockRuleFields.tsx` as "Amount" and "Percentage".
- **status:** open

### BF-20-15

- **found:** 2026-12-25, T20-12. A clocked auction is read with `GET /api/v1/auctions/{id}` (`X-Expand: *`). Each clock rule of its price progression carries `"basis": "AMOUNT_BASED"` (or `"PERCENTAGE_BASED"`): the bare name. The OpenAPI document says `ClockBasedPriceChangePolicy.basis` is name and label (`Labelled<"PERCENTAGE_BASED" | "AMOUNT_BASED">`), as every other enum of a response is, and a reserve price policy's `basis` of the same two names does come back as `{"AMOUNT_BASED": "…"}`. Recorded: `packages/api/src/auction-setup/__tests__/answers/auction-clock-first-acceptance-200.json`.
- **kind:** the document and the running backend disagree.
- **change:** write a clock rule's `basis` as name and label, like the reserve price policy's and as the document says. Or correct the document to a plain string for this one.
- **why:** the generated type says an object, so code that reads the name from it as the type allows (`nameOf(rule.basis)`) takes the first letter's key of a string and gets nothing useful: a percentage rule would be shown and sent back as an amount.
- **meanwhile:** `_lib/wizard/offer-rules.ts` (`basisOf`) reads both shapes.
- **status:** open

### BF-20-16

- **found:** 2026-12-25, T20-13. `POST /api/v1/auctions/{id}/offer-rules` with `"sealedOfferPolicy": {"type": "SEALED_OFFER_POLICY", "revisions": 1.5, "improvingOnly": true}` answers 201, and the auction then holds `"revisions": 1`: the half is dropped without a word. `"revisions": 2147483648` answers 400 `http-message-not-readable-exception` "Malformed request body", which names no field; `1000` is taken ("it may be replaced 1000 times, each time by a higher bid").
- **kind:** the backend looks wrong (small).
- **change:** refuse a number of replacements that is not whole at `sealedOfferPolicy.revisions`, as `-1` is ("must be greater than or equal to 0"), and say the largest number it takes, if there is one, at the same property.
- **why:** a client that sends what was typed gets another number saved than the one on the screen, and for a number too long a sentence that does not say which field is meant.
- **meanwhile:** the screen sends whole numbers of at most nine digits only (`_lib/wizard/sealed.ts`, `revisionsProblem`), and says its own sentence for anything else.
- **status:** open

### BF-20-17

- **found:** 2026-12-25, T20-14. `PUT /api/v1/auctions/{id}/schedule`, asked on a draft with open offer rules. (1) A start or an end in the past answers `"must be a future date"` at `startTime` / `endTime`, and a soft close limit of 0 `"must be greater than or equal to 1"` at `softClose.limit`; setup.md, "Screen 3: Schedule and closing", gives "must be in the future" and "must be at least 1". (2) `"startTime": "2027-12-20T10:00:00"` (no offset) answers 400 `bad-request` "Malformed request body", which names no field. (3) `{"startTime": …, "endMode": "DURATION", "offerDuration": "PT2H", "endTime": …}` answers 201 and the end time is dropped without a word.
- **kind:** a document that is wrong (1); the backend looks wrong, small (2, 3).
- **change:** in setup.md write the two sentences as the backend says them; refuse a time without an offset at its property with a sentence that says an offset is needed; refuse (or document as ignored) the field of the other end mode.
- **why:** a screen that shows the backend's sentence at the field cannot be checked against the guide, and a client that sends a local time gets no hint which field is meant.
- **meanwhile:** the screen always sends times with the auction zone's offset and only the field of the chosen end mode (`_lib/wizard/schedule.ts`, `scheduleInputOf`), and shows whatever sentence the backend gives.
- **status:** open

### BF-20-18

- **found:** 2026-12-25, T20-14. A schedule set with `"softClose": {"reference": "FROM_LATEST_OFFER_TIME", "duration": "PT3M"}` (no limit) reads back, under `GET /api/v1/auctions/{id}` with `x-expand: *`, as the policy `SOFT_CLOSE_POLICY` with `"limit": 0`, while a sent `"limit": 0` is refused ("must be greater than or equal to 1"). And a schedule set with `"endMode": "DURATION", "offerDuration": "PT2H"` reads back as `schedule {startTime, endTime, endMode}`: the length that was set is not in the answer.
- **kind:** the backend looks wrong (small); something a screen needs that no call gives.
- **change:** read a soft close without a limit back without `limit` (or `null`), so that what is read can be sent; give `schedule.offerDuration` for a schedule that runs for a set time.
- **why:** the screen has to know that 0 means "no limit" on the way back only, and has to work the length out of two times to show the field it was typed in.
- **meanwhile:** `savedSoftCloseOf` reads a limit of 0 as none, and `scheduleValuesOf` takes the time between start and end as the length (both in `_lib/wizard/schedule.ts`).
- **status:** open

### BF-20-19

- **found:** 2026-12-25, T20-14b. The same soft close is checked differently by its two calls. `PUT /api/v1/auctions/{id}/schedule` with `"softClose": {..., "limit": 0}` answers 400 with the violation `softClose.limit` "must be greater than or equal to 1"; `POST /api/v1/auctions/{id}/policies` and `PUT /api/v1/auctions/{id}/policies/{policyId}` with `{"type": "SOFT_CLOSE_POLICY", ..., "limit": 0}` answer 201 / 200 and refuse only `-1` ("must be greater than or equal to 0"). The properties are named differently too: `softClose.extensionAtLeastAMinute`, `softClose.limit` in the schedule, `extensionAtLeastAMinute`, `limit` in the policy. And both take a soft close of `"duration": "PT1M30S"`, where setup.md speaks of minutes.
- **kind:** the docs and the backend disagree; the backend looks wrong (small).
- **change:** one rule for the limit in both calls (with BF-20-18: no limit is no `limit`, and 0 is refused or read back as it was sent); say in setup.md whether a soft close may carry seconds, and refuse them if not.
- **why:** a screen that shows the backend's sentence under "At most" would say "1 or more" on the first save and "0 or more" on every later one, and it has to map two sets of property names to the same three fields.
- **meanwhile:** the screen checks the limit itself before either call (1 or more, or empty for none) and never sends 0; `softCloseRefusalOf` and `scheduleProblemsOf` each map their call's names (`_lib/wizard/schedule.ts`); the fields take whole minutes.
- **status:** open

### BF-20-20

- **found:** 2026-12-25, T20-15. (1) A step or a policy sent without `name` and `description` (`POST /api/v1/auctions/{id}/pre-auction-rules` with `{"steps": [{"type": "TNC_FORM_STEP", "mandatory": true, "tncText": "…"}]}`) reads back named after its type: `"name": "TnC Form Step", "description": "TnC Form Step"`, `"Bank Detail Form Step"`, `"Minimum Participants Requirement Policy"`. setup.md calls this "a default per type". (2) The OpenAPI document marks `preStartValidationDuration` of `MinimumParticipantsRequirementPolicyInput` as required, while setup.md says "Leave it out (or send `PT0S`) to count at the start only" and the backend takes it left out (201). (3) The brief's example of a step's sentence, "Accept the terms and conditions, 24 Hours before the start", reads "Accept the terms and conditions, due 1 Day before the start" in the summary.
- **kind:** the backend looks wrong (small); the docs and the backend disagree.
- **change:** give each kind of step a default name and description a participant can read ("Terms and conditions", "Bank details"); mark `preStartValidationDuration` as optional in the OpenAPI document; write the summary's sentence into the brief.
- **why:** a participant reads a step's name on their own screens, and "TnC Form Step" is the name of a class; the generated type refuses what the guide tells the UI to send.
- **meanwhile:** the screen always sends a step with its own name and description (`_lib/wizard/workflow-steps.ts`, `PRESET`), and the minimum always with `preStartValidationDuration`, `PT0S` for the start only (`minimumPolicyInputOf`).
- **status:** open

### BF-20-21

- **found:** 2026-12-25, T20-16. (1) `PUT /api/v1/auctions/{id}/workflow/{stepId}` with `{"type": "TNC_FORM_STEP", "name": "Terms of sale", "description": "", "mandatory": true, "tncBlobId": "…"}`, or with no `description` at all, answers 200 and the step still reads `"description": "Read them."`; a `name` sent empty or left out is kept the same way. A `deadline` left out of the same call is removed. (2) `POST /api/v1/auctions/{id}/workflow/blobs` takes a PNG (201, `"type": "IMAGE"`), and a terms step saved with it as `tncBlobId` answers 200. The brief names "pdf, doc, docx, rtf, txt, up to 10 MB" for the terms. (3) A terms step sent with both `tncText` and `tncBlobId` answers 200 and reads back with both; setup.md and the brief say a text or a document.
- **kind:** the backend looks wrong (1); the docs and the backend disagree (2, 3).
- **change:** (1) let a description be removed, by taking an empty one as none, or say in setup.md that the call keeps what is left out and how it is cleared; (2) refuse a file that is no document as the terms (`415 blob-media-type-not-allowed`), or name pictures in the brief; (3) refuse the two together, or say which of them a participant is shown.
- **why:** (1) an auctioneer who empties the field sees the old words come back after a save that answered 200; (2, 3) the participant's screen has to know what the terms can be.
- **meanwhile:** (1) the editor of a saved step does not let a description it holds be emptied, and says so at the field (`stepDraftProblemsOf`); (2) the file dialog offers the five document types and the hint names them, but a picture that is dropped in is taken; (3) the screen sends one of the two, never both (`stepInputOf`).
- **status:** open

### BF-20-22

- **found:** 2026-12-25, T20-17. (1) `POST /api/v1/meta-data/managed-types` with `{"name": "Bidder profile B", "description": "Who is bidding", "type": "FORM", "properties": […]}`, where another form has that description, or had it and was deleted, answers 409 `conflict` "The request conflicts with existing data" and names no field; the same body with another description answers 201. (2) setup.md, "Screen 4: Participation", and the brief (B4) say reminder leads are "required as soon as any step has a deadline". An auction whose only step before the auction is a participation form without a `deadline` reads, from `GET /auctions/{id}/setup-summary`, `PARTICIPATION.missing: [{"code": "setup.participation.reminder.leads.required", "message": "Steps have deadlines: say how long before them participants are reminded"}]`: the backend counts every step before the auction as due, by the start (`AbstractStep.hasDeadline`). (3) setup.md, "Metadata: form types", says a step keeps its revision "when the form is changed later in a way that makes a new revision" and does not say which way that is. Seen: `PUT /managed-types/{id}/properties` makes revision 2 only while a step holds the form and a field is added or removed; on a form no step holds, and for a changed label on a form a step holds, `latestRevision` stays 1, revision 1 reads the new fields and its `note` is replaced by the new one.
- **kind:** the backend looks wrong (1); the docs and the backend disagree (2); the docs are silent (3).
- **change:** (1) name the description in the refusal (a violation on `description`, or a code of its own), or let two forms have the same description, at least when one of them is deleted; (2) say in setup.md and the brief that before the auction the leads are required as soon as there is a step, and let the finding's sentence say so too; (3) say in setup.md which changes of a form make a revision, and that the others are seen by the steps that hold the form.
- **why:** (1) the Metadata screen (track 50) cannot tell an administrator what to change, and a description is not what anyone expects to be taken; (2) the auctioneer adds one step "due by the start" and is told "Steps have deadlines" when none was given one; (3) the wizard tells the auctioneer "the step keeps this version", which is not all of it when a label changes under a step.
- **meanwhile:** (1) the journeys give each form a description of its own (`seedFormType` in `e2e/20-support.ts`); (2) the hint of the Reminders section says "Needed as soon as there is a step: each is due by the start at the latest", and the summary's finding is shown as it comes; (3) the screen shows the fields of the chosen revision as they are read now, and says nothing about changes that make no revision.
- **status:** open

### BF-20-23

- **found:** 2026-12-25, T20-18. (1) `POST /api/v1/auctions/{id}/workflow` with a `PRE_AUCTION_PAYMENT_STEP` whose `heads` are sent as EMD, Participation fee, GST (a tax with `"baseHead": "Participation fee"`) answers 201, and `GET …/workflow/{stepId}` reads the heads as GST, Participation fee, EMD; the setup summary's sentence follows that order: "Pay GST 18% of Participation fee, Participation fee ₹1,000 offline, by the start". (2) A head that breaks a rule is named without its place: `{"field": "heads[].basisOfType"}`, `heads[].name`, `heads[].value`, and with the first save `steps[0].heads[].basisOfType`: the step has its index, the head has none. (3) The same call with `"heads": [{}]` answers 500 `validation-exception` "Some details are missing or invalid: check the highlighted fields" with no violations; a head with an empty `name` answers the expected 400. (4) A deposit with `"basis": "PERCENTAGE_OF_PRICE", "value": 150` and a tax with `"value": 150` answer 201; setup.md, "Payment heads", limits only a `PRICE` head to 100.
- **kind:** the backend looks wrong (1, 2, 3); the docs are silent (4).
- **change:** (1) keep the heads in the order they are sent, in the read and in the sentences; (2) name the head: `heads[1].basisOfType`; (3) answer 400 with the missing properties of the head; (4) say in setup.md whether a deposit, a fee or a tax may be more than 100%, and refuse it if not.
- **why:** (1) a participant reads the tax before the head it is taken of, and an editor that shows the heads as read turns them round with every save; (2) the screen cannot show the message at the head it is about; (3) a 500 is told to the user as a fault of the platform; (4) 150 for 15 is one key too many, and nothing stops it.
- **meanwhile:** (1) the screen shows the heads in an order of its own: deposits, fees, each tax after its head (`headDraftsOf`); (2) the screen checks the rules of each head itself and shows each at its field (`headProblemsOf`), and a rule the backend still refuses is said at the heads as a whole; (3) the screen never sends a head without its properties; (4) the screen takes what the backend takes.
- **status:** open

### BF-20-24

- **found:** 2026-12-25, T20-19, three probes with a fresh draft for each case. (1) `POST /api/v1/auctions/{id}/post-auction-rules` with `{}` answers 201 "Record created successfully" and sets nothing: the phase is still not set, and the same call with a policy afterwards answers 201 again. The edit call refuses the same body (`PATCH` with `{}`: 400 `empty-update-request`). setup.md, "`POST /{id}/post-auction-rules`", does not say what an empty first save is. (2) The same call with `{"policies": [{"type": "EARLIEST_OFFER_TIE_BREAKING_POLICY", "name": "…"}]}` on a draft that has no offer rules yet answers 201. setup.md, "Policies of this screen", says a tie-breaking policy fits sealed and last remaining; on open and first acceptance it is refused (409 `policy-not-for-mechanism`), and for an auction without a protocol the guide says nothing. (3) `"confirmWithin": "PT0S"` is refused with `policies[0].confirmWithin` "must be longer than or equal to 1 milli"; setup.md, "Validation (400)", gives the message as "must be longer than 0". (4) The setup summary says "The auctioneer confirms the award within 1 Day of the close; an undecided award ends the auction without a winner" for `PT24H`; UI-DESIGN-BRIEF.md, B5, gives the sentence as "… within 24 Hours of the close …".
- **kind:** the backend looks wrong (1); a document that is silent (2); a document that is wrong (3, 4).
- **change:** (1) refuse an empty first save as the edit call does (400 `empty-update-request`), or say in setup.md that it is accepted and sets nothing; (2) say in setup.md whether a tie-breaking policy is taken before the offer rules are set, and what becomes of it when the offer rules then make the auction open or first acceptance; refuse it if it is not meant; (3) give the message as the backend writes it, or write it as the guide does ("1 milli" is not a word for a user); (4) give the brief the sentence the backend writes, or the other way round.
- **why:** (1) a screen that sent what it holds would be told "created" for nothing; (2) an auctioneer who fills the Award screen before the Offer rules screen could be left with a tie rule the auction does not take; (3) the sentence is shown to the auctioneer as it comes; (4) the review (T20-21) shows the backend's sentence, which the brief's reader does not expect.
- **meanwhile:** (1) the screen sends nothing when nothing is asked for (`postAuctionRulesInputOf` answers null, `_lib/wizard/award.ts`; `send` in `_hooks/useAwardForm.ts`); (2) the screen asks for a tie rule only where the saved offer rules let offers tie (`canOffersTie`, `_lib/wizard/award.ts`), so it never sends one before them; a tie rule left behind is T20-19b's; (3) the screen checks the time itself and says "Give how long you have to confirm the award, more than 0." (`confirmWithinProblemOf`); the backend's sentence is shown only if it still refuses; (4) the screen's own line says "You confirm the award within 24 hours of the close; …" (`confirmationSummary`).
- **status:** open

### BF-20-25

- **found:** 2026-12-25, T20-19b, two probes on a sealed draft with a tie-breaking policy and an award confirmation. (1) A tie rule is not changed into the other one: `PUT /api/v1/auctions/{id}/policies/{policyId}` of the `EARLIEST_OFFER_TIE_BREAKING_POLICY` with `{"type": "RANDOM_TIE_BREAKING_POLICY", …}` answers 409 `policy-update-type-mismatch` "Policy Type mismatch", and `POST …/policies` with the other one answers 409 `tie-breaking-already-set` "… delete it before adding Random Tie Breaking Policy". So the change is two calls, `DELETE` then `POST`, and between them the auction has no tie rule. (2) `PUT` of the `WINNER_DETERMINATION_POLICY` with a `name` of 300 characters answers 200 and the name is read back whole; setup.md and the schema ("Display name. Left out, the default name of the policy's kind") name no limit.
- **kind:** something a screen needs that no call gives (1); a document that is silent (2).
- **change:** (1) let the `PUT` of a tie-breaking policy take the other tie-breaking type, or give one call that replaces it; and write "Policy Type mismatch" as a sentence a user can read. (2) Say the longest name a policy takes, and refuse a longer one.
- **why:** (1) when the `POST` fails after the `DELETE` went through, a sealed or last remaining auction is left without the tie rule it needs to be published, and the auctioneer has to choose again; (2) a name of any length is shown wherever the policy is listed.
- **meanwhile:** (1) `replace` in `_hooks/useAwardPolicyChanges.ts` deletes the saved tie rule and then adds the chosen one; when the second call is refused the editor stays open with the backend's sentence, and its next save adds. (2) The screen keeps the winner rule's name to 100 characters (`winnerRuleNameProblemOf`, `_lib/wizard/award.ts`).
- **status:** open

### BF-20-26

- **found:** 2026-12-25, T20-20, two probes of `POST /api/v1/auctions/{id}/policies/preview` on a draft with open offer rules. (1) The OpenAPI document gives the 200 answer of `preview-policy` as `WriteAnswer` (`{"id", "message"}`); the backend answers the evaluations by name, `{"Soft Close Policy": {"subject", "result", "description", "details"}}`, as setup.md says ("Later edits: policies and workflow steps"). `preview-step` is given rightly, as `Evaluation`. (2) The answer's key is the policy's `name`, or the name of its kind when it carries none. A price progression whose two rules are of one kind and carry no name (`STEP_BASED_OFFER_PRICE_POLICY`, orders 1 and 2) answers two entries, the progression's and one "Step Based Offer Price Policy" holding the rule of order 2: the rule of order 1 is not in the answer. setup.md says "one entry per price rule policy, under that one's name" and says nothing of rules without a name.
- **kind:** the OpenAPI document differs from the backend (1); a call that loses a part of its answer (2).
- **change:** (1) document the answer of `preview-policy` as a map of name to `Evaluation`. (2) Key the evaluations of a preview by something every rule has, its `order`, or answer them as a list in the order sent; or say in setup.md that each price rule needs a name of its own to be previewed.
- **why:** (1) the generated type is wrong, so the call casts its answer; (2) the open auction's price rules are sent without names, and a screen that previews them as they are saved gets one description for two rules.
- **meanwhile:** (1) `previewPolicy` in `packages/api/src/auction-setup/policies.ts` casts the answer to `Record<string, Evaluation>`, with a contract test on the recorded answer. (2) Recorded as it is (`policy-preview-200-unnamed-rules-of-one-kind.json`); the price rules' descriptions are T20-20b, which names each rule by its place in the body it previews.
- **status:** open

### BF-20-27

- **found:** 2026-12-25, T20-20b, two probes of `POST /api/v1/auctions/{id}/workflow/preview` and `…/policies/preview`. (1) The preview of a payment before the auction answers `"result": 50000`, a number without its currency; the OpenAPI document and setup.md give `result` as "one line for a list". A payment after the award answers a line there ("100% of Winning Price"). (2) A payment's `description` says how the evaluation went, not what the step means: "Payment Heads evaluated" before the auction, and "Couldn't determine Payment Heads" for a valid payment after the award that takes a share of the price. What the step means is under `details`, head by head (`amount`, `type`, `terms`) with `deadlineDescription`. (3) The preview of a clock rule reads the clock's format from the saved protocol. On a draft without offer rules (forward) a clock rule answers "Price increases by ₹100 every 1 Minute until the Ceiling price of ₹5000 is reached"; on the same kind of draft saved as a first acceptance clock it answers "Price decreases by ₹100 … until the Floor price of ₹5000 is reached". The first save sends the protocol and the rules in one call, so while that form is filled in no format is saved.
- **kind:** an answer that differs from its document (1); a text that does not say what it should (2); a screen that needs something no call gives (3).
- **change:** (1) answer a line, as for the other steps (for example "₹50000.00 before the auction"), or document `result` as a number here. (2) Let `description` say what the payment means for a participant, and never "Couldn't determine" for a step that can be saved. (3) Let the preview of a price progression take the protocol it is meant for (the `protocol` of the first save beside the policy, or a preview of the whole body of `POST /{id}/offer-rules`).
- **why:** (1) and (2): the screen shows `result` and `description` as the platform's words; a bare number and a sentence about the evaluation are not words for the auctioneer, and "Couldn't determine Payment Heads" reads as an error under a step that is right. (3): before the first save a first acceptance clock would be described as rising to a ceiling while the form says it drops to a floor.
- **meanwhile:** (1), (2) `describedStep` (`apps/web/src/app/(admin)/admin/auctions/_lib/wizard/described.ts`) shows `result` only where it is a text and, for a step with heads, the heads and the deadline from `details` in place of `description`. (3) The clock rules of the first save are not sent to the preview and keep the line the screen writes ("Drops ₹500 every 10 minutes, down to a floor of ₹8,000"); a saved clock rule is described in its editor.
- **status:** open

### BF-20-28

- **found:** 2026-12-25, T20-21, a probe of `GET /api/v1/auctions/{id}/setup-summary` on a draft with the header `X-Expand: yes`. setup.md ("Screen 6: Review and publish") says "Any value but `true` or `false` is a 400". The backend answered 200 with the plain summary, as for `false`.
- **kind:** the document and the backend disagree.
- **change:** refuse a value that is neither `true` nor `false` with 400, or take the sentence out of setup.md.
- **why:** a client that misspells the value gets the short summary and no sign that its header was not understood.
- **meanwhile:** nothing depends on it: `getSetupSummary` sends `true` or no header.
- **status:** open

### BF-20-29

- **found:** 2026-12-25, the code review at the end of track 20, then a probe: `PATCH /api/v1/auctions/{id}` on a draft with `{"description": "What a watch!"}` answers 400 `method-argument-not-valid-exception` with the violation `{"field": "description", "message": "must match \"[^\`~!?^]+\""}`, and `{"referenceId": "REF~1"}`the same on`referenceId`. setup.md ("Screen 1", the table of fields) names the characters only for `title`: `description`is "5 to 256 characters",`referenceId`"up to 100 characters". The rule is`@Pattern(NON_SPECIAL_CHARS)`on all three in`AuctionCreationRQ`and`AuctionUpdationRQ`.
- **kind:** the document and the backend disagree; and the message is the validator's default text (as BF-20-07 says of the title).
- **change:** say in setup.md that `description` and `referenceId` take none of `` ` ~ ! ? ^ `` either, or lift the rule from the two (a description without "!" or "?" is a hard rule for free text); give both violations a message of their own.
- **why:** a screen built from the guide lets "Mint condition!" through and shows a regular expression beside the description.
- **meanwhile:** the Basics screen checks all three itself before it sends ("A description takes none of \` ~ ! ? ^", `validateBasics`), so the backend's text shows only if the two ever differ.
- **status:** open

### BF-20-30

- **found:** 2026-12-25, the code review at the end of track 20. Read in the code, not run: `PaymentStep.isBaseHeadsOfStep` refuses not only a `baseHead` that names no head of the step, but also heads taken of each other in a circle (a tax of a tax of the first). setup.md's table of violations says of `steps[n].baseHeadsOfStep` only "a `baseHead` must name a head of the step".
- **kind:** the document leaves a rule out.
- **change:** add the circle to the sentence in setup.md, and let the violation's message say which of the two it is.
- **why:** a screen built from the guide checks the name alone, and shows "must name a head of the step" for heads that all do.
- **meanwhile:** the step editor checks the chain itself and says at the head "Cess is itself taken of GST. Choose a head with an amount of its own." (`headProblemsOf`), so such a step is not sent.
- **status:** open

### BF-20-31

- **found:** 2026-12-26, T20-25. The points of `GET /api/v1/auctions/{id}/setup-summary` write a length of time with capitals inside the sentence: "Each late bid extends the auction by 2 Minutes from the end time, up to 5 times", "At least 4 participants, checked 1 Hour before the start and again at the start", "Accept the terms and conditions, due 1 Day before the start", "Steps of ₹1,000 (1, 2 or 5 steps), for 30 Minutes". Read in the code: `SetupPoints.Format.duration` and `tick` hand the length to `formatDurationToDaysHoursAndMinutes`, which is written for a label that stands alone.
- **kind:** wording.
- **change:** lower-case units in the points ("2 minutes", "1 hour", "1 day"), as the rest of each sentence is written.
- **why:** since T20-25 every saved row of the setup, the wizard's summary and the review show these lines as they are, so the capitals are read in the middle of every sentence that names a time.
- **meanwhile:** the lines are shown as the platform gives them. No screen rewrites them: a second wording on the screen is what T20-25 removed.
- **status:** open

## Track 30

### BF-30-01

- **found:** 2026-12-26, T30-07. `POST /auctions/{id}/invitations` with `{"loginName": "new.person@example.com", "mobileNo": "12345"}` answers 400 `method-argument-not-valid-exception` with the violation `{"message": "must match \"^[6-9]\\d{9}$\"", "details": "Invalid value for property mobileNo"}` (recorded: `packages/api/src/auction-admin/__tests__/answers/invitation-400-mobile.json`). auctioneer.md, "Invite", says of `mobileNo` only "optional, 10 digits": `5876500001` has ten digits and is refused.
- **kind:** a message that is no sentence for a person, and a document that leaves a rule out.
- **change:** give the constraint a message ("Enter a 10-digit Indian mobile number, starting with 6 to 9"), and write the rule into auctioneer.md.
- **why:** a screen that shows a violation's message at its field, as every form does, shows a regular expression to the auctioneer.
- **meanwhile:** the invite form checks the number itself with the same pattern (`MOBILE_PATTERN`) before sending, and says a refused `mobileNo` in its own words (`fieldProblemsOf` in the view's `_lib/invite.ts`).
- **status:** open

### BF-30-02

- **found:** 2026-12-26, T30-07. `POST /auctions/{id}/invitations` with a `loginName` that is neither a username nor an email (`"not a login name!"`) answers 400 with the violation "Invalid value for property loginNameUsernameOrEmailId" (recorded: `invitation-400-login-name.json`). The request has no such property: the field is `loginName`, and an empty body names it so ("Invalid value for property loginName", `invitation-400-nobody.json`). The name is that of the validating method of `InvitationRQ` (`isLoginNameUsernameOrEmailId`).
- **kind:** the backend names a field the request does not have.
- **change:** report the violation at `loginName` (the constraint's property path), as BF-00-08 asks for every violation.
- **why:** a form puts a violation at the field it names; this one would land at no field and be lost, or be shown as a general failure.
- **meanwhile:** the invite form takes both names for its "Whom to invite" field (`WHOM_FIELDS` in `_lib/invite.ts`).
- **status:** open

### BF-30-03

- **found:** 2026-12-26, T30-07. Three refusals of `POST /auctions/{id}/invitations` carry a `detail` that tells a person nothing: 409 `invitation-already-accepted` "Invitation already Accepted", 409 `invitation-not-applicable` "Invitation not Applicable", 404 `user-not-found` "User not found" (recorded: `invitation-409-already-accepted.json`, `invitation-409-not-applicable.json`, `invitation-404-user-not-found.json`). The other refusals of the same call are whole sentences (`invite-too-late`: "Invitations are sent only until 26 Dec, 2026 12:47PM IST, when the first mandatory pre-auction step is due or, without one, the auction can no longer be entered").
- **kind:** details that are no sentences for a person (UI-BACKEND-INTEGRATION.md: "show `detail`").
- **change:** word them like the others, with the person in them: "asha.rao accepted the invitation already and takes part", "asha.rao joined this Auction on their own: there is nothing to send", "No user has the username asha.rao".
- **why:** the rule of the UI is to show `detail` and never to word a refusal itself; here it has to, per code, and the wording goes stale when the backend's rule changes.
- **meanwhile:** the invite form words these three codes, and `participation-revoked`, itself (`inviteRefusalOf` in `_lib/invite.ts`); every other refusal is shown in the backend's sentence.
- **status:** open

### BF-30-04

- **found:** 2026-12-26, T30-04. `POST /auctions/{id}/cancel` counts the spaces around a reason: `{"reason": "  ab  "}` is taken (200), kept as `status.details.reason: "  ab  "` and emailed to every participant, though the reason has two characters. A reason of only spaces is refused ("Give a reason"), one of four letters too ("A reason has 5 to 255 characters").
- **kind:** a validation that can be passed with padding; the stored value is not trimmed.
- **change:** trim the reason before it is measured and kept.
- **why:** the reason is the one thing every participant reads about why the auction ended; the rule "5 to 255 characters" is there so that it says something.
- **meanwhile:** the cancel dialog of the view trims the reason and measures what is left (`reasonOf`, `reasonProblemOf` in `_lib/end-auction.ts`), so the UI never sends such a reason. The list's dialog (track 20) trims too.
- **status:** open

### BF-30-05

- **found:** 2026-12-26, T30-04. `DELETE /auctions/{id}` of an auction that is published (or cancelled, or in any later status) answers 409 `auction-setup-frozen` with the `detail` "Auction update not allowed at this stage". The person asked to delete, not to update, and is not told what stage that is or what can be done instead. The cancel call beside it says both: "Only Published or Live Auctions can be cancelled, currently it is Closed".
- **kind:** a detail that does not fit the call it answers.
- **change:** a sentence of its own for the delete, with the status in it, for example "Only an Auction that is still set up can be deleted, currently it is Published. A published Auction is cancelled instead".
- **why:** the UI shows `detail` as it comes. It is seen when a colleague publishes the auction while the delete dialog is open (journey `30-cancel-delete.spec.ts`).
- **meanwhile:** the view shows the backend's sentence and reads the auction again, so the header shows the new status and offers "Cancel auction…" in place of "Delete auction…".
- **status:** open

### BF-30-06

- **found:** 2026-12-26, T30-05. The OpenAPI document describes the answer of the four audit-log calls (`GET /auctions/{id}/audit-logs`, `/auctions/policies/{id}/audit-logs`, `/auctions/workflow/steps/{id}/audit-logs`, `/auctions/units/{id}/audit-logs`) as the schema `Changes`: an object with `changes`, `empty`, `first`, `last` and `valuePrinter` (the audit library's own class). The backend answers a bare list of changes, as the guide says (recorded: `audit-200-auction.json` and five more). The schema `Change` names only `affectedCdo`, `affectedGlobalId`, `affectedLocalId`, `affectedObject` and `commitMetadata`: `type`, `propertyName`, `left`, `right` and `changes`, which every reader needs, are not in it.
- **kind:** the document and the backend disagree; the backend is right.
- **change:** document the answer as a list, and a change with the properties it carries (`type`, `propertyName`, `left`, `right`, `changes`, `commitMetadata` with `author`, `commitDateInstant`, `commitDate`, `id`).
- **why:** the generated type is wrong, so the client has to type the answer by hand and cast (`listAuditLog` in `packages/api/src/auction-admin/audit.ts`).
- **meanwhile:** `AuditChange` is written by hand from the recorded answers, and the contract tests replay them.
- **status:** open

### BF-30-07

- **found:** 2026-12-26, T30-05. The audit-log calls are paged without saying where a page stands. `size` counts saves (commits), not changes: `size=5` answered 5 saves with 9 changes; a call without `size` answers the 16 newest saves; a page behind the end is an empty list. Nothing in the answer or its headers says how many saves there are or whether an older page exists, and the guide says only "and paging".
- **kind:** something a screen needs that no call gives (the end of a list), and a gap in the guide.
- **change:** answer a page as every other list does (`content` and `page` with the totals), or add a header that says whether an older page exists; in the guide, say that a page is counted in saves and what the default is.
- **why:** "Show older changes" has to be offered or not. The UI works it out by counting the saves of the page it got: fewer than it asked for means the end. When the history has exactly a multiple of the page size, the button is offered once more and the next read comes back empty.
- **meanwhile:** the History tab asks for 20 saves a page and counts them (`commitsIn` in `packages/api/src/auction-admin/audit.ts`, `getNextPageParam` in `_hooks/auctionViewQueries.ts`).
- **status:** open

### BF-30-08

- **found:** 2026-12-26, T30-08. `POST /auctions/{id}/participants/{participantId}/revoke` keeps the space typed around the reason: `{"comments": "  The company registration could not be verified  "}` is accepted, and the participant then reads `invitation.comments` with both pairs of spaces (recorded: `revoke-200.json`, `participant-200-revoked.json`). The same as BF-30-04 for the reason of a cancelled auction.
- **kind:** the backend looks wrong.
- **change:** trim `comments` before it is checked and stored, so that " ab " is also refused as shorter than 5 characters.
- **why:** the reason is emailed to the participant and shown in their own record as it was stored.
- **meanwhile:** the UI sends the reason trimmed (`reasonOf`), and trims what it shows of an invitation's comments.
- **status:** open

### BF-30-09

- **found:** 2026-12-26, T30-08. Three sentences of the refusals around a participant's invitation say too little or the wrong thing:
  1. `invitation-already-declined` answers "Invitation already Declined" and `invitation-already-accepted` "Invitation already Accepted" (as BF-30-03 found for inviting): neither names the person, nor says what to do instead.
  2. `participation-revoke-not-taking-part` ends "an invitation that still awaits its answer is cancelled instead" whatever the invitation's status: it says so for `Announced` (a public auction's notice, which the cancel call refuses with `public-invitation-not-cancellable`) and for `Declined` (which awaits nothing).
  3. `participant-not-found` answers "Participant not found" for a participant someone else removed a moment ago.
- **kind:** the backend's sentence does not say what happened.
- **change:** name the person and the next step ("asha.rao has accepted the invitation and takes part; revoke the participation instead"), and end the second sentence by the status ("…is cancelled instead" only for `Invited`).
- **why:** the guide says to show `detail`; these can't be shown.
- **meanwhile:** `_lib/participant-actions.ts` words eight codes itself (`WORDED_HERE`) and shows the backend's sentence for the six whose sentence says what happened.
- **status:** open

### BF-30-10

- **found:** 2026-12-26, T30-11. Which step of a winner is missed, and the instant it is due, is said only by `GET /auctions/{id}/result` (`settlements[].steps[].dueAt` and `missed`; auctioneer.md, "A missed deadline: the auctioneer decides", "How to show it"). That call needs `auctions.offers.read` beside `auctions.basic.read`: a reader without it gets 403 `authorization-denied-exception` (recorded in `packages/api/src/auction-admin/__tests__/answers/auction-result-403.json`). None of the permissions that decide on a missed step brings it along (`permissions.csv`): `auctions.basic.update.status.award` (declare default) implies `auctions.basic.read`, `listings.update` and `payments.cancel`; `auctions.participants.steps.update` (record the step) and `auctions.participants.steps.review` (accept a late payment) imply `auctions.participants.read`. `GET …/participants/{participantId}`, where the step is worked on, has neither field in `stepProgress`.
- **kind:** something a screen needs that no call gives (to that viewer).
- **change:** carry `dueAt` and `missed` on the participant's `stepProgress` of a winner's step; or let the three permissions imply `auctions.offers.read`.
- **why:** a person who may record the missed payment or end the auction is not told that the step was missed and is not offered "End the auction…"; a step's deadline shows as the rule ("within 2 days of the award") and not as the time.
- **meanwhile:** the view reads the result only for who holds `auctions.offers.read` (`_hooks/useParticipantDetail.ts`, `useMissedSteps.ts`); for anyone else the step shows without "Deadline missed" and can still be recorded.
- **status:** open

### BF-30-11

- **found:** 2026-12-26, the code review at the end of track 30. A file of a participant's step that a submission named is kept for good, also after a later submission replaced it (`ParticipantBlobService.deleteStepBlob`: `progress.files()` is every file of every transition's evidence; payments.md, "A receipt a report named is kept for good"), and its delete is refused with 409 `step-file-delete-submitted`. Which files those are, a screen can work out only for a payment: each `StepTransition.evidence` of kind `OFFLINE_PAYMENT` carries its `receipts`. For a form the transition's evidence is `FormAnswers` with a `formDataId` only, and `GET …/steps/{stepId}/form` answers the answers that stand: a file that an earlier, replaced answer named is in no answer the UI can read. The list of the step's files (`GET /blobs/auctions/{id}/participants/{participantId}/steps/{stepId}`) says of no file whether it is on the step's record.
- **kind:** something a screen needs that no call gives.
- **change:** say it on the file: a `submitted` (or `deletable`) flag on each entry of the step's file list; or carry the file ids on `FormAnswers` as `OfflinePayment` carries `receipts`.
- **why:** UI-BACKEND-INTEGRATION.md asks to hide the delete of a submitted file. For a form's file of a replaced answer the detail says "not submitted" and offers a delete that is then refused.
- **meanwhile:** the detail counts the receipts of every report in the step's history (`_lib/participant-detail.ts`, `receiptsEverReported`) and the files the standing answers of a form name; a refused delete is said in the backend's sentence and the files are read again (`_hooks/useStepFileRemoval.ts`).
- **status:** open

## Track 40

Found by lane 40 against the backend the main checkout runs (`http://localhost:8090`), from 2026-12-26 on.

### BF-40-01

- **found:** 2026-12-26, T40-01, reading the list a visitor browses. `GET /api/v1/auctions/visible?size=30` with 58 auctions to see: the latest start comes first (`Sorting.tieBreakers(sort, start time desc)`, `AuctionRepositoryImpl.java:227`), so the first pages hold the auctions that start furthest in the future, and the live ones (their start is past) are on the last page. `sort` takes `title` only (`invalid-sort-property` otherwise), and participant.md, "Discovering auctions", says "No `statuses` or `accessibility` filter". UI-DESIGN-BRIEF.md, J, asks for no order; a person who browses wants what is live now and what starts next.
- **kind:** something a screen needs that no call gives: the list in the order a visitor reads it, or a way to ask for it.
- **change:** order the visible list by what is nearest: live auctions first (the soonest close first), then the published ones by their start, the soonest first. Or let `sort` take `startTime` (and a `statuses` filter), so the UI can ask for "live" and "upcoming" itself.
- **why:** with more auctions than one page holds, the grid opens on auctions that start in weeks, and a live auction is found only by paging to the end or by searching for its title. The preview beside the page's headline ("Latest auctions") shows the same four far-off auctions.
- **meanwhile:** no workaround: the grid and the preview show the backend's order. (`tillTime` = now would answer exactly the auctions that have started, but a filter on the start time is not a filter on the status, and the grid does not use it so.)
- **status:** open

### BF-40-02

- **found:** 2026-12-26, T40-01, the card's picture. The visible list names a unit's listings by `id`, `name`, `description` and `quantity` (`Item`), and nothing says whether a listing has a picture. The picture is read at `GET /api/v1/listings/{id}/thumbnail/content`, which answers 404 (`application/problem+json`) for a listing without one (tried on a listing of a seeded auction, not signed in).
- **kind:** something a screen needs that no call gives.
- **change:** say on the item whether there is a picture, best as its address: `pictureUrl` on `Item` (with `?v=` as the profile pictures have it), left out when the listing has none.
- **why:** every card of a listing without a picture costs a request that fails, on every page of the grid, and the browser's network log fills with 404s that are no faults. With the address in the answer, the card would ask only for pictures that exist, and a changed picture would be read anew by its version.
- **meanwhile:** the card asks for the picture of the unit's first listing and shows a placeholder when the address answers none (`Picture` with its `fallback`, in `apps/web/src/components/common/auction/PublicAuctionCard.tsx`; the address is `pictureAddressOfListing` in `packages/api/src/auction-public/auctions.ts`).
- **status:** open

### BF-40-03

- **found:** 2026-12-26, T40-02, opening the auction page for each of the ten seeded statuses as a visitor, as a participant and as someone who takes part in none. `GET /api/v1/auctions/{id}/visible` answers the same 404 `auction-not-found` ("Auction not found") for an auction that has ended (a FAILED one read by a visitor), for one that is not published (a SCHEDULED one), for a private one, and for an id no auction has (`000000000000000000000000`, `not-an-id`). participant.md, "Edge cases and gotchas", and UI-DESIGN-BRIEF.md, K, ask the UI to say "This auction has ended, not a generic not-found" for the first.
- **kind:** something a screen needs that no call gives: the answer does not say which of the four it is.
- **change:** tell an ended public auction apart: `410` with a code of its own (`auction-ended`) for a **public** auction that has ended, to whoever asks. It gives nothing away (the auction was shown to everyone until its end). A private auction, a draft and an unknown id stay 404.
- **why:** a person who follows a link to an auction that ended last week reads the same page as one whose link is broken. The page cannot say "This auction has ended" without also saying it of a link that never worked.
- **meanwhile:** the page says "This auction has ended" only when it showed the auction until then (it was open on the screen at its end). A page that opens on the 404 says "This auction is not open: it has ended, or it is private", and offers someone who is not signed in to sign in, since an ended or private auction is shown to the people it concerns (`AuctionGone` in `apps/web/src/app/(main)/auctions/_components/AuctionUnavailable.tsx`).
- **status:** open

### BF-40-04

- **found:** 2026-12-26, T40-04, asking for the rules of a published public auction as a visitor and as a participant who may read it. `GET /api/v1/auctions/{id}/policies/evaluations` and `GET /api/v1/auctions/{id}/workflow/evaluations` answer 401 `insufficient-authentication-exception` to a visitor and 403 `authorization-denied-exception` to a participant. `GET /auctions/{id}/visible` carries each policy with a `name` and a `description` that are the kind's own label where the auctioneer wrote none ("Price Progression Policy", "Step Based Offer Price Policy"), and no evaluation; the header `X-Expand: true` changes nothing there.
- **kind:** something a screen needs that no call gives. ui-status.md, K, names "the rules in plain words (the `policies` the page always carries, each with its evaluation text)" and UI-DESIGN-BRIEF.md, K, "the rules in plain words (policies' descriptions)": the text exists (setup.md, "An evaluation describes a policy in words": `result`, `description`), but only for `auctions.basic.read`.
- **change:** give whoever may read `GET /auctions/{id}/visible` the evaluation of each policy and of each step it shows them: either on the view itself (`policies[].evaluation`, `workflow[].evaluation`, each `{result, description}`), or by opening the two evaluation calls to that reader, limited to the policies and steps the view shows them.
- **why:** before joining, a participant reads by how much a bid has to beat the standing one, whether a late bid moves the close, who wins and what the winner pays. The platform writes these sentences already; the UI would have to write them a second time from the policies' fields, and the two would drift.
- **meanwhile:** the page says how the auction works in the sentences the view does carry (the mechanism and the two visibilities of `protocol`, the direction, who can join) and shows no list of rules. T40-04 is blocked on this for "the rules are told in words"; everything else of the task is done.
- **status:** open

### BF-40-05

- **found:** 2026-12-26, T40-04, reading `GET /api/v1/auctions/{id}/blobs` as a visitor and as a participant. A listing's file reads `{"id", "fileName", "mediaType", "type", "classifier": "LISTING_FILE"}`: nothing names the listing it belongs to (`entityId` is not sent to them), and no `size`.
- **kind:** something a screen needs that no call gives (small).
- **change:** send `entityId` (the listing's id) with a `LISTING_FILE` and a `LISTING_PROPERTY_FILE` in this list, and `size` with every file.
- **why:** in a bundle the page cannot put a picture or a manual beside the item it belongs to; and a person on a phone does not see how large a document is before downloading it.
- **meanwhile:** the pictures of all items are one gallery, a listing's document says "About the item", and each item shows its listing's own picture (`GET /listings/{id}/thumbnail/content`, which anyone may read).
- **status:** open

### BF-40-06

- **found:** 2026-12-26, T40-07, reading the steps of a published auction as a participant (`GET /auctions/{id}/visible`, `GET /auctions/{id}/participants/me`). A step before the auction carries its `deadline` as a length ("PT30M") and no instant; `participant.md`, "Deadlines, reminders and eligibility", says so: "the backend gives no due instant on the participant's own calls: compute it". For the winner's steps after the auction the view does carry `mySettlements[].steps[].dueAt` and `missed`, with "never compare `dueAt` with the device's clock".
- **kind:** something a screen needs that no call gives.
- **change:** give the steps before the auction what the steps after it have: on the view of someone who takes part, for each of their steps, `dueAt` (start less the deadline, or the time the entry closes) and whether it has passed, worked out by the backend's clock.
- **why:** the page tells a participant until when a step can be done and closes it at that time. Today it works the instant out itself and asks the device's clock whether it has passed, so a device whose clock is wrong offers a step the backend refuses (`workflow-step-deadline-passed`), or closes one that is still open.
- **meanwhile:** the page computes start less `deadline`, and `entryClosesAt` for a step without one; a call the backend refuses is said in its sentence and the page reads again.
- **status:** open

### BF-40-07

- **found:** 2026-12-26, T40-08, a probe on a scheduled auction. The auctioneer changed the terms step with `tncText` `<p onclick="…">…</p><script>window.__pwned = 1</script><img src="x" onerror="…"><a href="javascript:…">…</a>` (`PATCH /api/v1/auctions/{id}/workflow/{stepId}`): 200. After the publish a participant read `GET /api/v1/auctions/{id}/visible`: `workflow[0].tncText` is that text, character for character. A visitor reads it too.
- **kind:** the backend looks wrong (security).
- **change:** clean `tncText` when it is written: keep what the editor writes (paragraphs, headings, bold, italic, strike, lists, quotes, code, links to `http(s)` and `mailto`), drop every other element and every attribute, or refuse a text that holds more (400 with a violation on `tncText`). The same for any other field a screen shows as written with the editor.
- **why:** the terms are written by an auctioneer and read by every participant, every visitor of a public auction, and every administrator who opens the auction. A screen that puts the text into the page as HTML runs the auctioneer's script in the reader's session. The earlier steps wizard did so until T40-08, and the admin's `WorkflowStepDetails.tsx` until it was deleted in T00-90; no screen of this UI does now. The backend is the one place that protects every client, a mail and an export included.
- **meanwhile:** the auction page never puts the text into the page as HTML. `components/common/auction/rich-text.ts` parses it apart from the page and keeps only the kinds of text the editor writes, as data; `RichText` shows that. A journey holds it (`e2e/40-terms.spec.ts`, "terms written to run code in the reader's browser…").
- **status:** open

### BF-40-08

- **found:** 2026-12-26, T40-09, a probe on a published auction with a form step. A participant sent the step with no answer at all (`POST /api/v1/auctions/{id}/participants/me/workflow`, `{ "id": …, "type": "PARTICIPATION_FORM_STEP", "answers": {} }`): 400 `method-argument-not-valid-exception`, detail "Request validation failed", one violation with the code `400` and the message "must not be empty", no field named. The same form sent with one answer and its required fields missing answers 400 `validation-exception`, "Some details are missing or invalid: check the highlighted fields", with a violation at each field in the form designer's own sentence (`metadata.property.violation.occupation`: "Enter your occupation").
- **kind:** the backend looks wrong (the words of a refusal).
- **change:** judge an empty `answers` as any other: by the form's own rules, with a violation at each required field. A form whose fields are all optional would then be sent empty, which is what its designer allowed.
- **why:** "Request validation failed" and "must not be empty" tell a participant nothing, and name no field for the form to mark. And a form with only optional fields cannot be completed without inventing an answer.
- **meanwhile:** the form does not send an empty answer: it says "Answer the form before you send it." (`_lib/step-form.ts`, `answersToSend`). So a form of only optional fields needs one answer on this page too.
- **status:** open

### BF-40-09

- **found:** 2026-12-26, T40-11, a probe on a published auction with an online and an offline payment before it, and on awarded auctions (`GET /api/v1/auctions/{id}/participants/me/workflow/{stepId}/payment`; the answers are kept in `packages/api/src/auction-public/__tests__/answers/payment-due-*.json`). The answer's `amount` and `evaluation.result` are numbers. Everything else a payer reads stands in `evaluation.details`, a free map:
  - **the heads and four other things share one map.** Each head is a key by its name (`"EMD": { description, type, amount, terms }`), beside the keys `deadline`, `deadlineDescription` and, after the award, `credited` and `payable`. A head an auctioneer names "deadline" or "credited" takes the place of that entry, and a client tells a head from the rest only by reading the step's heads again.
  - **the amounts are texts in a format of the backend's own:** `"amount": "₹10200.00"`, `"credited": "₹500.00"`, `"payable": "₹9600.00"`: a symbol, no digit grouping. No number says what one head costs, nor what was credited.
  - **the deadline is a text too:** `"deadline": "29 Dec, 2026 3:38PM IST"`, no instant. And `deadlineDescription` loses a time under a day: with the step's deadline `PT3S` (the seed's UNFULFILLED auction) it reads `Pay within  after the Award, by 26 Dec, 2026 3:24PM IST` (nothing where the time was).
  - **a paid step answers as an unpaid one.** After the auctioneer entered the payment (the step COMPLETED, the record's evidence `OFFLINE_PAYMENT`), the answer is the same to the letter: `amount` 818, no `payment`, nothing that says it is paid.
- **kind:** the backend's answer is hard to use, and wrong in one sentence (the lost duration).
- **change:** answer the heads as a list of their own, in the step's order, each with its amount as a number and its terms; `credited` and `payable` as numbers beside `amount`; the deadline as an instant (the record's step already has one for a step after the award); say in the answer what was paid and how once the step is paid or reported.
- **why:** a screen that shows money formats it once, the same way everywhere, and it cannot from a text; a head's name must not be able to collide with the answer's own fields; and "to pay ₹818.00" on a step that is paid is wrong.
- **meanwhile:** `_lib/payment-due.ts` reads a head's entry by the head's name from the step's own list, writes a text that is plainly an amount again as this app writes money (`moneyOfText`; any other text is shown as it came), and takes the sum from `amount`. The due time is the one the checklist already shows (the record's `dueAt`, or the auction's start); the answer's two deadline texts are not shown. Whether a step is paid is read from the person's record: the sum is called "Paid" or "Reported as paid" by the step's state, with the reference and the day from its evidence.
- **status:** open

### BF-40-10

- **found:** 2026-12-26, T40-11. A payment step was added with its heads in the order EMD, Bid security, Participation fee, GST (GST a percentage of the fee). `GET /auctions/{id}/visible` and the payment-due answer both give them as EMD, Bid security, GST, Participation fee: the heads are kept as a set (`PaymentStep.heads` is a `Set<PaymentHead>`), so the order an auctioneer gave is lost and a tax can stand before the head it is taken of.
- **kind:** the backend looks wrong.
- **change:** keep the heads in the order they were given (a list, their names still unique), and answer them so everywhere.
- **why:** an auctioneer orders the parts of a payment as a payer should read them: the deposit first, a tax under its fee. The auctioneer's own setup screens (track 20) show the same shuffled order.
- **meanwhile:** the auction page keeps the backend's order but puts a head taken of another directly after that head (`headsOf` in `_lib/payment-due.ts`).
- **status:** open

### BF-40-11

- **found:** 2026-12-26, T40-11. The payment-due call answers only for a participant the step is open for: a visitor gets 401, someone signed in who has not joined 404 `participant-not-found`, a participant who is not the winner 404 `workflow-step-not-found` for a step after the auction. `GET /auctions/{id}/visible` gives a step's heads as they are defined (`basis`, `value`, `baseHead`), no amount.
- **kind:** a screen needs something no call gives.
- **change:** let someone who can read the auction read what a payment before it costs before they join: the amounts of the heads and their sum, either in `/visible` or from the payment-due call without a record. (The opening price they are taken of is public.)
- **why:** what it costs to take part is the first thing a person weighs before joining, and joining is what the page asks them to do first.
- **meanwhile:** a reader who has not joined reads each head as it is defined: a fixed amount in money, "2% of the opening price", "18% of Participation fee", with the refund terms in the backend's own sentences (written again in `termsAsDefined`, since only the payment-due answer carries them), and no sum. The page works nothing out itself.
- **status:** open

### BF-40-12

- **found:** 2026-12-26, T40-06, reading the mail sink. The auctioneer told a registered user about a public auction (`POST /api/v1/auctions/{id}/invitations` with their `loginName`). The mail "You're invited to an auction on Oxneer" says "No code needed: you can join this auction directly", lists the steps "on the auction page", and carries no link to that page: its only links lead to the site's front page. Its first sentence still reads "Review the details, then accept or decline the invitation", though there is nothing to accept or decline. The same mail for a private auction carries both its links (`/auctions/invitations/{auctionId}/{code}/accept` and `…/{emailId}/{code}/decline`).
- **kind:** the backend looks wrong (a mail).
- **change:** give the mail about a public auction the link every other auction mail has (`/auctions/{auctionId}`, as Base64), on a button "View the auction", and drop "accept or decline" from its text.
- **why:** the mail invites a person to an auction and gives them no way to it; they would have to search the site for its title.
- **meanwhile:** nothing on the UI's side: the landing route follows `/auctions/{auctionId}` as soon as a mail carries it.
- **status:** open

### BF-40-13

- **found:** 2026-12-26, T40-05, with a private auction whose invitations stand for 25 seconds (a mandatory step due that long from the invitation). Three things about an invitation past its `expiresAt`. (1) participant.md, "Accepting a private invitation", says of `invitation-expired`: "ask the auctioneer to invite you again", and the brief's accept refusals (K) repeat it. Seen: after that time `POST /api/v1/auctions/{id}/invitations` answers 409 `invite-too-late` for the same person and for anyone else ("Invitations are sent only until …, when the first mandatory pre-auction step is due or, without one, the auction can no longer be entered"), as the brief's own section on inviting says ("an expired one can't"). (2) `POST /api/v1/auctions/{id}/invitations/decline` answers 200 for such an invitation, and the person's record then reads `DECLINED` with the comment; participant.md names `invalid-invitation-status-to-decline` (409) for "accepted, expired". (3) Until the hourly housekeeping the person's own record (`GET …/participants/me`) reads `INVITED` with an `expiresAt` in the past, while `GET …/visible` already answers 404; participant.md says this of `/visible` only (`packages/api/src/auction-public/__tests__/answers/own-participant-200-invited-expired.json`, `invitation-accept-409-expired.json`).
- **kind:** two documents that disagree with each other and with the backend (1); the backend differs from its document (2); a document that is silent (3).
- **change:** (1) in participant.md and the brief, say of `invitation-expired` that nothing can be done: invitations to that auction are no longer sent. (2) Refuse a decline past `expiresAt` (with `invitation-expired`), or say in participant.md that it is taken until the housekeeping. (3) Say in participant.md that the own record reads `INVITED` until the housekeeping and that `expiresAt` decides, or answer `EXPIRED` from the moment it has passed.
- **why:** (1) a page built from the document sends the person to ask for what the auctioneer cannot do. (2) The auctioneer's list shows "Declined" with a comment for an invitation that had run out. (3) A client that trusts the status alone shows "invited" for an auction it cannot open.
- **meanwhile:** the page says "Your invitation to this auction has expired. Invitations to this auction are no longer sent." and reads an `INVITED` past its `expiresAt` as expired (`endingOf` in `apps/web/src/app/(main)/auctions/_lib/viewer-state.ts`); the decline page shows what the backend answers.
- **status:** open

### BF-40-14

- **found:** 2026-12-26, T40-05, building the page the decline link of an invitation mail lands on (brief Q: "a small page, no sign-in: comment and Decline"). No call gives someone who is not signed in anything about the invitation the link names: `GET /api/v1/auctions/{id}/visible` answers 404 for a private auction, and only `POST …/invitations/decline` itself reads the address and the code. So the page cannot name the auction that is declined (the mail does, the page does not), and it learns that the invitation was cancelled, sent again, accepted or declined before only after the person has written a reason and sent it.
- **kind:** a screen needs something no call gives.
- **change:** a read for the link's holder, proven as the decline is: for instance `GET /api/v1/auctions/{id}/invitations/{emailId}/{code}`, answering the auction's title, its start and the invitation's status and `expiresAt`, and `invitation-code-wrong` for anything that does not match (one answer, as on the decline).
- **why:** a person who declines should read what they decline, and should not be asked for a reason that is then refused.
- **meanwhile:** the page names the invited address ("You were invited to an auction on Oxneer at …") and says each refusal in its own sentence once the decline is sent (`declineRefusalOf` in `apps/web/src/app/(main)/auctions/_lib/decline-invitation.ts`). Nothing is blocked.
- **status:** open

## Track 50

Found against the backend the main checkout runs (`http://localhost:8090`), from 2026-12-26 on.

### BF-50-01

- **found:** 2026-12-26, T50-01. Three things about `POST /api/v1/roles` and `PATCH /api/v1/roles/{id}` that ui-status A3 ("the calls match") does not say or says otherwise. (1) A3.1 names `400 role-permissions-required` for a role without a permission, "also when all sent ones are unknown". Seen: `permissions: []` on `POST` answers 400 `method-argument-not-valid-exception` with the violation `permissions`: "Choose at least one permission"; an id that is no permission answers 404 `permission-not-found` on both calls; `permissions: []` on `PATCH` answers 400 `empty-update-request` (an empty list counts as not sent). The code `role-permissions-required` was never answered. (2) `description` is required on `POST` (3 to 255 characters, `RoleCreationRQ`), and an empty one on `PATCH` counts as not sent, so a description cannot be taken away; A3 and the brief (S2) say nothing of it, and the old form marked it optional. (3) A `name` with a digit or a space is refused with the regular expression as the message: `"must match \"^[A-Za-z._-]+$\""` (as BF-00-21 for a person's name). Recorded: `packages/api/src/roles/__tests__/answers/`.
- **kind:** a document that is wrong (1) and silent (2); a message no person can read (3).
- **change:** in ui-status A3 name the real codes and that a description is required; give `name` and `label` of `RoleCreationRQ` and `RoleUpdationRQ` a message in words ("Use letters, dots, hyphens and underscores").
- **why:** a form built from A3 lets a person leave the description empty and type `manager2` as a name, and then shows a regular expression.
- **meanwhile:** the form says each rule in a sentence before anything is sent (`roleRules` in `apps/web/src/app/(admin)/admin/roles/_lib/role-form.ts`), and derives a name of letters and dots from the label (`nameFromLabel`).
- **status:** open

### BF-50-02

- **found:** 2026-12-26, T50-01. It is BF-00-45 on the Roles form, with its workaround: a `name`, a `label` or a `description` another role has answers 409 `conflict`, "The request conflicts with existing data", with no field (`packages/api/src/roles/__tests__/answers/role-create-409-conflict.json`).
- **kind:** a bug (the description is unique), and a refusal that names no field.
- **change:** as BF-00-45: drop the unique index of `description`; name the field on the Problem for `name` and `label`.
- **why:** the person is not told which of three fields to change.
- **meanwhile:** the form compares the three fields with the roles it has read and refuses a duplicate at its field before sending (`takenFields` and `roleRules` in `roles/_lib/role-form.ts`); on a 409 `conflict` all the same it reads the roles again and names the taken field (`namingWhatIsTaken` in `roles/_hooks/roleDuplicates.ts`). Both go when the Problem names the field; the check of the description goes when its index does.
- **status:** open

### BF-50-03

- **found:** 2026-12-26, T50-02. `PATCH /api/v1/permissions/{id}`. (1) A label with a character it does not take is answered with the regular expression as the message: `must match "^[a-zA-Z0-9 .,&()/\-_]+$"` (as BF-50-01 (3) for a role). (2) That pattern takes no apostrophe, while the label of a role does (`^[a-zA-Z0-9 .,&()'/\-_]+$`): "Buyer's Offers" is a label for a role and not for a permission. (3) `description: ""` counts as not sent, so a description cannot be taken away (alone it answers 400 "size must be between 3 and 255"). (4) A permission is answered without `ETag` and changed without `If-Match`: of two administrators the last one wins, silently. ui-status A4 says none of the four.
- **kind:** a message no person can read (1); two rules for one kind of text (2); a document that is silent (3, 4).
- **change:** give `label` of `PermissionUpdationRQ` a message in words and the pattern of a role's label; say in A4 that a description is required and that a permission has no version (or give it one, as a role has).
- **why:** the form has to repeat the pattern to say it in words, and a rule copied from the role form was wrong by one character.
- **meanwhile:** the form says each rule in a sentence before anything is sent (`permissionRules` in `apps/web/src/app/(admin)/admin/permissions/_lib/permission-form.ts`) and asks for a description.
- **status:** open

### BF-50-04

- **found:** 2026-12-26, T50-03. The `icon` of a category and of a sub-category (`CategoryCreationRQ`, `CategoryUpdationRQ`, `SubCategoryCreationRQ`, `SubCategoryUpdationRQ`: `@Size(min = 2, max = 255)`). (1) An icon cannot be taken away: `PATCH` with `icon: null` changes nothing (200, the icon stays), with `icon: ""` it answers 400 "size must be between 2 and 255". (2) An emoji that is one UTF-16 character is refused with the same sentence (`packages/api/src/master/__tests__/answers/category-create-400.json`, sent `"icon": "⌚"`). The UI's picker offers seven such: ⭐ ✨ ⌚ ⛵ ⚽ ⚾ ☕, the star first of all.
- **kind:** a bug (2), and a change no call makes (1).
- **change:** take an icon of one character (`min = 1`), and let an empty `icon` on `PATCH` remove it.
- **why:** a person picks the star and is told a size; a person who picked a wrong icon can replace it and never have none.
- **meanwhile:** the form refuses both with a sentence before anything is sent ("This icon can’t be saved. Pick another.", "An icon can be replaced, not removed"; `categoryRules` in `apps/web/src/app/(admin)/admin/master/categories/_lib/category-form.ts`).
- **status:** open

### BF-50-05

- **found:** 2026-12-26, T50-03. `DELETE /api/v1/master/sub-categories/{id}` and `DELETE /api/v1/master/categories/{id}` (which deletes the category's sub-categories with it, `CategoryService.deleteCategory`) answer 200 also when listings use the sub-category. Seen with a listing made for it: after the delete of its sub-category and of its category the listing is read as before, with `category` and `subCategory` by the names it was saved with, both ids pointing at nothing. Nothing tells the person who deletes that anything used it, and no call says how many listings or auctions use a sub-category.
- **kind:** a question of design, and a call the screen needs.
- **change:** refuse the delete of a sub-category that listings or auctions use (409 with the count), or answer the count so that the screen can say it before the delete.
- **why:** such a listing cannot be found by its sub-category any more (the filter offers only the ones that exist), and an edit of it has no sub-category to keep.
- **meanwhile:** the confirmation says what is true in every case: the sub-categories go with their category, and "Listings and auctions that use it keep the name they were saved with" (`_lib/category-actions.ts`).
- **status:** open

### BF-50-06

- **found:** 2026-12-26, T50-04. `POST /api/v1/master/states` takes a name another state has (201 for "lane fifty probe" beside "Lane Fifty Probe"; only the code is unique), and `POST /api/v1/master/states/{id}/cities` takes a second city of the same name in the same state (201). Both show twice wherever a state or a city is picked. And the two paged lists, `GET /api/v1/master/cities` and `GET /api/v1/master/areas`, sort by `name` only (`id` is refused: "Invalid sort property: id, allowed values are name"; for areas "name, pinCode"), while 165,243 areas share many names: the order of rows of one name is not fixed, so a row can show on two pages or on none (BF-00-38 for these two lists).
- **kind:** a missing rule, and a bug of paging.
- **change:** keep a state's name unique whatever the case, and a city's name within its state (409 `conflict` with the field, BF-00-45); let both lists be ordered by `id` after the name, or do it in the backend.
- **why:** a person picking "Pune" cannot tell two of them apart; a person paging through areas of one name misses some.
- **meanwhile:** the state form refuses a name another state has (every state is read), and the city form reads the cities of the state before it sends and refuses a name one of them has (`useCityForm`, `nameTakenIn`). Two people adding the same city at the same moment still make two. The lists are ordered by name.
- **status:** open

### BF-50-07

- **found:** 2026-12-26, T50-04. The coordinates of an area (`AreaCreationRQ`, `AreaUpdationRQ`). (1) Any number is taken: `latitude: 200, longitude: -500` is saved and answered (the limits are commented out in both records). (2) They cannot be removed: `PATCH` with `latitude: null, longitude: null` answers 200 and both stay. (3) One alone is taken (`{"latitude": 12.5}` changes only the latitude), so an area can have a latitude of one place and a longitude of another. (4) The OpenAPI document marks `pinCode` as required in `AreaUpdationRQ`; the backend takes a change without it (`{"name": "…"}` answers 200).
- **kind:** a bug (1, 3), a change no call makes (2), a document that disagrees with the backend (4).
- **change:** limit the latitude to -90…90 and the longitude to -180…180; take both or neither; let a `PATCH` remove them; and make `pinCode` optional in the document, or required in the backend.
- **why:** a point that is not on the globe breaks whatever draws the area on a map; a wrong point can be replaced and never taken away.
- **meanwhile:** the form refuses a point off the globe and one coordinate alone, says "Coordinates can be replaced, not removed", and sends the PIN code with every change (`areaRules`, `areaChangeOf` in `apps/web/src/app/(admin)/admin/master/_locations/_lib/location-forms.ts`).
- **status:** open

### BF-50-08

- **found:** 2026-12-26, T50-05. `DELETE /api/v1/master/banks/{id}` deletes a bank that saved bank accounts are at (`BankService.deleteBank` deletes without asking; `BankDetail.bank` is a `@DocumentReference`). After it `GET /api/v1/users/me/bank-details` and `GET /api/v1/users/{username}/bank-details` answer the account with `"bank": null`, though `BankDetailVM.bank` is required in the document. Seen with a bank and a participant of this lane's own: account saved at the bank, bank deleted (200), the account answered with `bank: null`. No call says whether a bank is used. Two smaller things of the same calls: (2) `BankUpdationRQ` marks `name` and `ifscPrefix` as required in the document, and the backend takes a change of one (`{"name": …}` → 200); (3) a refused prefix answers the message `must match "^[A-Z]^[A-Z]{4}$$"`: the `{4}` of the pattern is filled in a second time (`packages/api/src/master/__tests__/answers/bank-create-400.json`).
- **kind:** a bug (1, 3), a document that disagrees with the backend (2).
- **change:** refuse the delete of a bank that an account is at (409 with a code of its own, as a category in use would be), or keep the bank's name and prefix on the account; mark the two fields of `BankUpdationRQ` optional; quote the pattern in the message.
- **why:** `bankOf` in `packages/api/src/account/bank-details.ts` reads `bank.id` and throws on `null`, so a person with an account at a deleted bank can open none of their bank accounts (Profile, the bank step of an auction), and an administrator none of that person's.
- **meanwhile:** the delete asks for the bank's name to be typed and says "Delete only a bank that no saved account is at: nothing checks it, and a person with an account at a deleted bank can no longer open their bank accounts" (`deleteWarning` in `apps/web/src/app/(admin)/admin/master/banks/_lib/bank-actions.ts`). The screen cannot check it itself. `updateBank` sends one field against the document's type.
- **status:** open

### BF-50-09

- **found:** 2026-12-26, T50-06. The component calls (`/api/v1/meta-data/components`), each seen on the running backend with components of this lane's own. (1) A name another component has is 409 `conflict` "A component with this name already exists" with no field, and a description another component has (a unique index, `InitMetadataSchema`) is 409 `conflict` "The request conflicts with existing data", which names neither the field nor the reason (BF-00-45 again; the document says of neither that it is unique). (2) `PATCH` with `{"tags": []}` alone is 400 `empty-update-request`; the tags are taken away only when another field is sent with them. (3) A description cannot be taken away: `""` is 400 (5 to 255 characters) and no value means "unchanged". (4) A `REGEX_PATTERN` rule whose pattern is not a regular expression is 400 `http-message-not-readable-exception` "Malformed request body", with no field. (5) A `SIZE` rule without `max` is taken, though the document requires it, and is stored with `max: 2147483647`; the same rule twice on one property is taken. (6) `defaultValue` is kept as sent and never checked against the data type or the rules. (7) The document's request form of a definition (`PropertyDefinitionInput` and the `…ValidatorInput` schemas) requires a `message` on every rule, though the backend takes a rule without one and writes its own sentence, and lists `required`, which is a field of the answer.
- **kind:** a refusal the UI cannot put at a field (1, 4), a change no call makes (2, 3), a document that disagrees with the backend (5, 7), a missing check (5, 6).
- **change:** answer a taken name and a taken description with a violation at `name` and at `description`; take `tags: []` alone as "no tags" and `description: null` or `""` as "no description"; refuse an unreadable pattern with a violation at `properties[i].validators[j].regex`; make `max` of `SIZE` optional in the document or required in the backend, and refuse a rule twice; check a default value; and make `message` optional in the document's rule inputs and take `required` out of `PropertyDefinitionInput`.
- **why:** an administrator who saves a second component with a description like "Dimensions of the item" is told only that the request conflicts with existing data; tags and a description once given stay for good; a client generated from the document sends what the backend refuses.
- **meanwhile:** on a 409 `conflict` the form searches the backend and names the taken field itself, the name when another component has it, the description when another has that, and tells the refusal as it came when it finds neither (`namingWhatIsTaken` in `apps/web/src/app/(admin)/admin/metadata/_hooks/templateRefusals.ts`, since T50-08 for components and managed types alike); a change that takes the tags away sends the name with it (`componentChangeOf`); the form refuses a description taken away ("A description can be replaced, not removed"), a pattern JavaScript cannot read, a `SIZE` without bounds in order and a rule's missing number before sending (`draftProblems` in `metadata/_lib/property-problems.ts`); the request is typed by hand as the backend takes it, with the message optional (`packages/api/src/metadata/definition-requests.ts`), and the calls cast to the generated types.
- **status:** open

### BF-50-10

- **found:** 2026-12-26, T50-08. The managed-type calls (`/api/v1/meta-data/managed-types`), each seen on the running backend with types of this lane's own. (1) `DELETE /{id}` removes a type nothing was ever saved with, and only marks one a listing or an auction step was ever saved with (`deleted: true`). The marked one stays for good: it is still marked after the listing that used it is deleted, a second `DELETE` and a `PATCH` are 409 `managed-type-deleted`, and no call removes it. Its name and its description stay taken, for both kinds: a new type under that name is 409 `conflict` "A managed type with this name already exists", though no list and no summary shows a type of that name. (2) As for components (BF-50-09): a name another type has is 409 `conflict` without a field, a description another type has is 409 `conflict` "The request conflicts with existing data", which names neither the field nor the reason, and `PATCH` with `{"tags": []}` alone is 400 `empty-update-request`, so the tags cannot be taken away on their own. (3) `PUT /{id}/properties` decides by itself whether the change is made in the latest revision or makes the next one, and says which only afterwards, in the `Location` header. Nothing a client can read before says whether a record was saved with the latest revision: the type's answer has no such field.
- **kind:** a record that cannot be removed and holds a name nobody sees (1), a refusal the UI cannot put at a field (2), something a screen needs that no call gives (3).
- **change:** keep the name and the description unique among the types that are not deleted (or delete for good a marked type once nothing uses it), and where a deleted type holds the name say so in the refusal; answer a taken name and a taken description with a violation at `name` and at `description`; take `tags: []` alone as "no tags"; give the type a field that says whether its latest revision is in use (`latestRevisionInUse`), or let `PUT /{id}/properties` be asked what it would do.
- **why:** an administrator who deletes the catalogue "Mobile phones" to build it anew cannot name the new one "Mobile phones" and is told that a type with this name exists, in a list that shows none; a journey test that lets a listing take a catalogue leaves one marked type in the database with every run; and the form cannot say before the save whether "Save fields" will make revision 3 or change revision 2, which is what the person wants to know before pressing it.
- **meanwhile:** the delete dialog says that a type something was saved with is only marked deleted and that its name stays taken (`deleteConsequence` in `apps/web/src/app/(admin)/admin/metadata/managed-types/_lib/kinds.ts`); on a 409 `conflict` the form searches the types of both kinds and names the taken field, and tells the backend's own sentence where the search finds no holder, which is the case of a deleted type (`namingWhatIsTaken`); a change that takes the tags away sends the name with it (`detailsChangeOf`); the fields' form says the rule in words before the save ("makes revision 3 once a listing was saved with revision 2") and what happened after it, read from the `Location` header ("Saved as revision 3" or "Saved in revision 2").
- **status:** open

### BF-50-11

- **found:** 2026-12-26, T50-09. `GET /api/v1/listings`, on the running backend. (1) `sort=createdAt,desc` is 400 `invalid-sort-property` "Invalid sort property: createdAt, allowed values are name": the list is ordered by the name and by nothing else, and a listing answers no time it was created or changed at. (The order by name is a fixed one: no two listings share a name, seen in T50-10.) (2) A row says which picture stands for the listing only when one was chosen (`thumbnailId`); a listing whose first picture stands for it, and one without any picture, answer the same row. The list therefore asks `GET /listings/{id}/thumbnail/content` for every row, and each listing without a picture answers 404 `listing-thumbnail-not-found`: up to 20 refused requests for a page.
- **kind:** something a screen needs that no call gives (1, 2).
- **change:** let the list be ordered by the time of creation and of the last change (and answer both on a listing); answer in a row the picture that stands for the listing whether chosen or not (`thumbnailId` as `GET /{id}/thumbnail` resolves it, `null` without a picture).
- **why:** an administrator who has just added a listing finds it only by searching its name, in a list of over two thousand; and the browser's network log of the list is a column of 404s that mean "no picture".
- **meanwhile:** the list is ordered by the name, ascending (`listingsListQuery` in `apps/web/src/app/(admin)/admin/listings/_lib/listings-list.ts`), and is searched and filtered; a row's picture is asked for and a box is shown when the backend answers none (`ListingPicture.tsx`).
- **status:** open

### BF-50-12

- **found:** 2026-12-26, T50-10. `POST /api/v1/listings` and `PATCH /api/v1/listings/{id}`, with listings of this lane's own. (1) No call changes the quantity of a listing: `PATCH` with `{"quantity": 5}` alone is 400 `empty-update-request`, and beside another field it is not read (the listing kept its 3 after `{"name": …, "quantity": 5}`, 200). A10.7 says so; what is missing is the call. (2) A description, once given, cannot be taken away: `{"description": ""}` is 400 "size must be between 2 and 256" and `{"description": null}` is 400 `empty-update-request`, while a listing may be created without one. (3) A name another listing has (in whatever letters) is 409 `conflict` "A listing with this name already exists", a description another listing has 409 `conflict` "The request conflicts with existing data", which names nothing; neither carries a violation with its field (as BF-50-09 for the templates). A sub-category that was deleted meanwhile is 404 `sub-category-not-found`, also without a field.
- **kind:** something a screen needs that no call gives (1), the backend looks wrong (2), a refusal the UI cannot put at a field (3).
- **change:** a call that sets the stock that is free (`PATCH /listings/{id}/quantity` with the new free quantity and `If-Match`, refused below what auctions hold), or the quantity in the `PATCH`; take an empty or `null` description as "none"; answer a taken name, a taken description and an unknown sub-category with a violation at `name`, `description` and `subCategory`.
- **why:** an administrator who received ten more phones, or typed 5 for 50, has to create a second listing under another name and another description, since both are unique; a description typed by mistake stays for good; and "The request conflicts with existing data" under a form of five fields tells the person nothing.
- **meanwhile:** the quantity is a field only of the form that creates, which says it is set once; the edit page shows the stock read-only (`ListingEditForm.tsx`, `StockFigures`). A listing saved with a description must keep one, said at the field before sending (`descriptionRule` in `apps/web/src/app/(admin)/admin/listings/_lib/listing-form.ts`). On a 409 `conflict` the form searches the listings for the name and the description and names the taken field (`namingTheRefusedField` in `_hooks/listingRefusals.ts`, on `namingWhatIsTaken` of the templates); a 404 `sub-category-not-found` is put at the sub-category.
- **status:** open

### BF-50-13

- **found:** 2026-12-26, T50-11. A listing's thumbnail, on the running backend. (1) `GET /api/v1/listings/{id}/thumbnail/content` answers `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` and no `ETag`: the picture is fetched whole every time a screen shows it. (2) `PATCH /api/v1/listings/{id}` takes `{"thumbnailId": null}` (200, the choice is gone; `setup.md` says so), but the OpenAPI document gives `thumbnailId` as a string that may be left out, not as one that may be `null`.
- **kind:** something a screen needs that no call gives (1), a document that is wrong (2).
- **change:** send the picture with an `ETag` (the file's id) and `Cache-Control: private, no-cache`, so that the browser asks again and is answered 304, or give the address a version (`?v=<blobId>`) that may be kept for long; mark `thumbnailId` nullable in `ListingUpdationRQ`.
- **why:** a list of 20 listings loads 20 pictures again on every visit, and so does the public catalogue; and the generated type refuses the one value that takes a choice back.
- **meanwhile:** the pictures are loaded only when they are seen (`loading="lazy"` in track 00's `Picture`); `chooseListingThumbnail` in `packages/api/src/listings/files.ts` sends `null` past the generated type, with a comment. The screen has no "take the choice back": choosing another picture replaces it.
- **status:** open

### BF-50-14

- **found:** 2026-12-26, T50-12. A listing's catalogue values (`PATCH /api/v1/listings/{id}` with `properties`), on the running backend. (1) No call takes the values off a listing: `{"properties": null}` alone is 400 `empty-update-request`, and `properties` must name a catalogue. A listing that was once described by a catalogue can be given another, never none. (2) `PropertyValuesRQ.revision` is described as "the latest for something new, else the one the record already uses or a newer one the user moves it to"; the backend also takes an older one: a listing saved with revision 2 was saved again with revision 1 (200), and the file its revision-2 value named was deleted.
- **kind:** something a screen needs that no call gives (1), a document and the backend disagree (2).
- **change:** read `"properties": null` as "no catalogue values" (as `"thumbnailId": null` is read); and either refuse a revision older than the one the listing uses (409) or say in the document that any revision of the catalogue is taken.
- **why:** a catalogue chosen by mistake stays on the listing for good, with whatever its fields require; and a screen that trusted the document would not expect a record to go back.
- **meanwhile:** the catalogue form of a listing offers no "no catalogue": a chosen one can be replaced by another, and before the first save the choice is dropped with "Discard". The form only ever sends the revision the listing has or the latest one.
- **status:** open

### BF-50-15

- **found:** 2026-12-26, the code review at the end of track 50. `GET /api/v1/permissions` lists `platform.system` to the superadmin, and `PATCH /api/v1/permissions/{id}` refuses every change of it and of `platform.superadmin` with 409 `platform-permission-update-not-allowed` ("The platform permission platform.system can't be changed"; `UserService.updatePermission`). Nothing in `PermissionVM` says so.
- **kind:** something a screen needs that no call gives.
- **change:** a flag on `PermissionVM` (`editable`, as a listing has), or the two left out of what is listed for editing.
- **why:** a screen cannot know which permissions it may offer to edit; it would offer a form whose save can only fail.
- **meanwhile:** the Permissions screen knows the two names (`permissions/_lib/permission-actions.ts`, `NEVER_CHANGED`) and offers them to look at, with a sentence that nobody can change them.
- **status:** open

## Track 60

(none yet)
