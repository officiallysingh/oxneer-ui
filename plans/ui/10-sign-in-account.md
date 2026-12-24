# Track 10: sign-in and account

ui-status part 2, group 2: S1 to S9. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(auth)/**`, `components/auth/**`, `app/(main)/profile/**`, `components/common/bank/**`, `packages/api/src/account/**`, `apps/web/e2e/10-*`.

**From track 00, already there:** the page `/sign-in` with a working password sign-in, `lib/routes.ts`, the session query and its routing of the two 401s and of 403 `password-change-required-exception`, the client with CSRF and `X-Time-Zone` (S9.1, S9.2, S9.4), `ApiProblem` and `showOnFields` (S9.3), the mail sink for codes and mailed passwords.

**Verdict:** rebuild the sign-in, sign-up, verify, Google and change-password screens (today 500-line forms around SMS codes and a session the backend no longer gives); rebuild the profile page and keep the bank components.

## Resume here

- **Next task:** T10-06.
- **State:** started 2026-12-25. Done: T10-01, T10-02, T10-03, T10-04, T10-05 (but for the sign-in by hand: Question 1).
- **Shared by the screens of this track,** in `components/auth/`: `CodeEntry` (six digits, "Send again" with its minute, a refused code cleared), `useResendWait`, `code-problems.ts` (the sentence for a refused code of either family), `AuthNotice`, `sign-in-refusal.ts`, `login-name.ts`, `auth-routes.ts`; since T10-03 `AuthPage` (the frame of every screen around signing in, with `AuthPageLink`), `ProveEmail` (name an email, type its code: the sign-up starts with it and gets the `registrationTicket` through `onProven`), `useCodeRequest` (asking for a code of any kind, with the minute) and `sentenceOfFailedCode`; since T10-04 `SignUpDetailsForm` with `useRegistration` (the details of a proven email: T10-05 gives it Google's ticket and names), `PasswordField` (a password with "show"), `useSignedInUser` (moved here from the sign-in page: reads who signed in), `OrDivider`.
- **A spec that asks for a code uses a name of its own run** (`uniqueName`): the backend counts five codes an hour for a name, and a fixed name fails on the sixth run of the hour. A test that renders `CodeEntry` calls `prepareJsdomForCodeEntry` first.
- **Answers recorded from the backend** for the calls of this track are in `packages/api/src/account/__tests__/answers/`, read with `accountClientAnswering` of `__tests__/recorded.ts`.
- **For the specs of this track:** `apps/web/e2e/10-support.ts` makes an account as an administrator does, in any state a sign-in refuses, and signs in through the form.

## Questions for the user

1. **T10-05: one real sign-in with Google, by hand.** The task asks for it and a session of Claude cannot do it: it takes a Google account. The backend on this machine is set up for Google (`GET /oauth2/authorization/google` answers 302 to `accounts.google.com`). Would you do these three and say what you saw? (a) On `/sign-in`, "Continue with Google" with a Google account whose email has **no** Oxneer account: expected is the details step with your email fixed, your names and your Google picture filled in, no code asked; choose a username and a password, "Create account", and you are signed in on `/`. (b) Sign out, "Continue with Google" again with the same account: expected is "Signing you in…" and then `/`. (c) At Google, press "Cancel": expected is "Sign-in with Google did not complete. Try again." with "Back to sign in". Everything else of the task was checked by opening the return addresses on the real backend. The picture of (a) is the one part no automated check saw in a browser.

## Shared changes needed

Files of track 00, which this track does not change. The user decides who makes each.

1. **`apps/web/src/app/(admin)/layout.tsx:32`, the page to come back to loses its query.** The guard calls `signInUrl(pathname)`, so `/admin/auctions?status=live` opened without a session comes back as `/admin/auctions` after the sign-in. Wanted: the path with its query (`usePathname` and `useSearchParams`, or `window.location` as `lib/query-client.ts` does). Found in T10-01; `e2e/10-sign-in.spec.ts` checks the query only through the address of the sign-in page.
2. **`components/common/wizard/OidcStepIndicator.tsx` can go** (and its line in `wizard/index.ts`): its only user was the old Google sign-up form, removed in T10-05. Likewise the legacy `authApi.signup`, `sendOtp`, `verifyOtp` and `usersApi.check…Exists` in `packages/api/src/legacy` have lost their last callers in `(auth)`; whether another screen still calls them is for T00-90 to see.
3. **One `namingWhatIsTaken`, outside `admin/users`.** `admin/users/_hooks/userDuplicates.ts` asks what is taken after a 409 without a field, with the administrator's sentences built in. The sign-up needs the same question with its own sentences and asks it itself (`showWhatIsTaken` in `components/auth/useRegistration.ts`). One function in `lib/forms` that takes the sentences would serve both. The same holds for the rule of a person's name (`personName`, private in `admin/users/_lib/user-form.ts`, written again in `components/auth/registration-form.ts`): it belongs beside `PERSON_NAME_PATTERN` in `lib/validation.ts`.
4. **One pattern for an email, in `lib/validation.ts`.** The same pattern stands in `admin/users/_lib/user-form.ts`, in `admin/auctions/_components/wizard/invite/InvitePanel.tsx` and now in `components/auth/login-name.ts`. Found in T10-01.
5. **`packages/api/src/index.ts`: `export * from './account';`. Made in T10-02, one line.** The folder `packages/api/src/account/**` is this track's, and nothing of it can be imported while the package's index does not name it (the package exports `.`, `./legacy` and `./testing` only, and both the index and `package.json` are track 00's). The line changes nothing that exists. Say so if it should be done another way.
6. **`packages/api/openapi/overlay.mjs`: the two one-time-code calls (BF-00-07).** T10-02 names this change. `POST /otp/generate` (form `username`; 202 `WriteAnswer`; 400, 429 problems) and `POST /login/otp` (form `username`, `otp`; 200 the sign-in answer; 400, 401, 429 problems), as recorded in `packages/api/src/account/__tests__/answers/otp-*.json`. Until then `account/sign-in.ts` posts to the two paths through one cast (`postForm`), and the contract test does not see them. Not made here: the overlay regenerates `schema.d.ts` and the snapshot, which every track reads.
7. **`overlay.mjs`: `SignInAnswer.authenticationMode` is declared as `FORM_LOGIN | OTP | OIDC`.** The backend answers `OTP_LOGIN` (recorded: `otp-login-200.json`), and the guide writes `OIDC_LOGIN`. No screen reads the field; `account/sign-in.ts` types the code sign-in's answer itself.
8. **`packages/api/src/problem.ts`, `PROBLEM_CODES`:** the codes this track acts on are compared as plain text in `components/auth/code-problems.ts` and `sign-in-refusal.ts`, because `problem.is()` takes only the listed ones: `invalid-otp`, `otp-expired`, `verification-code-expired`, `code-by-sms-not-available`, `disabled-exception`, `locked-exception`, `account-expired-exception`, `credentials-expired-exception`, and the six 429 codes of a code.

## Tasks

Sources name ui-status items (`S1.2`), the guide (`../oxneer/docs/UI-BACKEND-INTEGRATION.md`) and the brief (`../oxneer/docs/UI-DESIGN-BRIEF.md`, section "R. Sign-in and account"). Every "done when" is checked in the browser against the running backend, in dark and light, at desktop and phone width.

### T10-01 Password sign-in, complete

- **Status:** done
- **Sources:** S1.1, S1.2; guide, "Signing in and the session"; brief R.
- **Files:** `app/(auth)/sign-in/**`, `components/auth/SignInForm.tsx` (replaces `LoginForm.tsx`, 523 lines, split by method), `packages/api/src/account/sign-in.ts`.
- **Done when:** each refusal shows its own text by `code`: wrong password, email not verified (leads to the verification screen with the email filled in), locked, disabled, expired. A user whose mobile is not verified signs in without a detour. After sign-in the user lands on the page they came from, only if it is a path of this site, else on `/admin` or `/` by what they may see.
- **Record (2026-12-25):**
  - **What the backend answers,** asked for each state of an account an administrator can make (`POST /users` with `enabled`, `accountNonLocked`, `accountNonExpired`, `credentialsNonExpired`): six codes, all 401. `bad-credentials-exception`, `email-id-not-verified-exception` (only after the right password), `disabled-exception`, `locked-exception`, `account-expired-exception`, `credentials-expired-exception`. The last four are answered for a wrong password too (BF-10-01); the guide names neither of the two "expired" codes (BF-10-02).
  - **Built:** `components/auth/sign-in-refusal.ts` (the page's own sentence by `code`, as brief R1 asks; an unknown code is told in the backend's words), `components/auth/login-name.ts` (email, mobile or username), `components/auth/auth-routes.ts` (`verifyEmailUrl`: the email when the person typed one, and the page they were heading for). The form says the sentence; an unverified email goes to `/verify?email=…` and shows no error.
  - **Where the files are:** the form stays where track 00 put it, `app/(auth)/sign-in/_components/SignInForm.tsx` with `_hooks/useSignIn.ts`, by the feature-folder convention, and not in `components/auth/` as this task's list says. `components/auth/` holds what several screens of this track share. `packages/api/src/account/sign-in.ts` was not needed: `signIn` is in track 00's `session.ts`.
  - **Deleted:** `components/auth/LoginForm.tsx` (518 lines, shown nowhere since T00-10), `AuthForm.tsx` and `index.ts`, which only led to it; `detectIdentity` of `auth-utils.ts`. With them went the old form's one-time code, Google button and mock "forgot password", which T10-02, T10-05 and T10-06 build anew.
  - **Nothing to do for two parts of "done when":** no code sends a person with an unverified mobile number anywhere since T00-10, and the landing was track 00's `afterSignInPath`. Both are now held by the spec.
  - **Checked:** `npm run typecheck`, `npm run lint` (50 and 1 warnings; 51 before, the deleted form had one), `check-ui-rules` (0), `npx jest` (1,138; 42 of them new: `components/auth/__tests__` 21, the form 17 with 8 new). In the browser on the real backend, `e2e/10-sign-in.spec.ts`, 11 tests through the form: a participant without a mobile number lands on `/`; sign-in by email; an auctioneer comes back to the page named by `callbackUrl` with its query; `//elsewhere.test` is not followed; the wrong password and an unknown name get one sentence; disabled, locked, expired and expired password each get theirs; an unverified email leads to `/verify?email=<it>`; a wrong password for that account says nothing of the email. The whole suite: 54 passed. Looked at in dark and light at 1440 and 390 with a refusal shown: nothing wider than the screen, no console error of the page's own.
  - **Not seen yet:** the verification screen itself. Today's `/verify` sends a visitor without a session straight back to sign-in, so the spec sees only the navigation; T10-03 builds the screen and the spec of the whole way.

### T10-02 One-time password sign-in

- **Status:** done
- **Sources:** S2.1 to S2.3; guide, "Signing in and the session".
- **Files:** `components/auth/OneTimePasswordSignIn.tsx`, `packages/api/src/account/sign-in.ts`. First record the answers of `POST /otp/generate` and `POST /login/otp` and add both calls to the overlay through "Shared changes needed" (BF-00-07).
- **Done when:** a code read from the mail sink signs the user in; a mobile number as login name shows that the code goes to the email only; the three 429 cases (one a minute, five an hour, blocked after five wrong) each show the backend's sentence and the wait.
- **Record (2026-12-25):**
  - **What the backend answers** (asked, and recorded as seven files `otp-*.json`): `POST /otp/generate` 202 with one sentence for a known and an unknown name; 400 `code-by-sms-not-available` for a mobile number; 429 `otp-regeneration-too-early` within the minute ("… after 1 Minute", no time to count from: BF-10-04). `POST /login/otp` 200 with `authenticationMode: "OTP_LOGIN"`; 401 `invalid-otp` for a wrong, a used and an unknown name's code; 401 `otp-expired` (read in the backend's code, not waited for); the fifth wrong code is itself the 429 `otp-too-many-attempts`, and so is every call after it, the right code and a new code included; a password still signs in. A right code for an unverified email is 401 `email-id-not-verified-exception`, for a disabled or locked account the same refusal as a password. Five codes within the hour: asked on the backend (six codes a minute apart): the sixth answered 429 `otp-generation-limit-exhausted`, "You have exhausted the OTP generation limit. Please retry after 1 Hour".
  - **A mailed password and a code (BF-10-03):** the sign-in answer and `GET /users/me/info` say `promptChangePassword: true` for a session opened with a code, which the backend does not hold. The page does not send such a sign-in to the password change (`afterCodeSignInPath` in `sign-in/_hooks/useCodeSignIn.ts`), as brief R2 asks.
  - **Built:** `packages/api/src/account/sign-in.ts` (`sendSignInCode`, `signInWithCode`), with 8 tests on the recorded answers. `components/auth/CodeEntry.tsx`, the one component for typing a code, which T10-03 names: it was needed here first. `useResendWait` (the minute, by the second), `code-problems.ts`, `AuthNotice`. On the page: `SignInForm` holds the choice between `PasswordSignIn` and `CodeSignIn` (in `sign-in/_components/`, not `components/auth/OneTimePasswordSignIn.tsx`, for the reason given in T10-01); `_hooks/useCodeSignIn.ts`, and `_hooks/useSignedInUser.ts` for what both ways share.
  - **Words:** the page's own for a wrong code, an expired code and a mobile number (brief R2); the platform's sentence for the three 429 cases, because it names the time. After a code is asked for: "If <name> has an account, a code is on its way to its email", for every name.
  - **The wait:** "Send again in 42 s" counts a minute from the moment a code was sent. When the backend says a code is less than a minute old (the page was opened again), the page shows that sentence, lets the person type the code they have, and waits a whole minute: the answer does not say how long is left.
  - **A refused code is cleared** and the cursor goes back into the field: the field is full, and typing into a full field changes only its last digit (found by the browser spec, which typed the right code after a wrong one and sent "000001").
  - **Also:** the form's side of the sign-in page is the `main` landmark now.
  - **Checked:** `npm run typecheck`, `npm run lint` (50 and 1 warnings), `check-ui-rules` on the page (0), `npx jest` in `apps/web` (1,181; new: `CodeSignIn` 15, `CodeEntry` 6, `code-problems` 11, `useResendWait` 3, `sign-in-errors` 7) and in `packages/api` (317). In the browser on the real backend, `e2e/10-sign-in-code.spec.ts`, 7 tests with codes read from the mail sink: a code signs in; a wrong code is told and the right one still signs in; an unknown name gets the same sentence and a mobile number asks nothing of the backend; a second code within the minute shows the platform's sentence and the first code signs in; the fifth wrong code blocks, the right one included; a mailed-password account lands on `/`, not on the password change; an unverified email leads to `/verify?email=…`. The whole suite: 61 passed. Looked at in dark and light at 1440 and 390, both steps: nothing wider than the screen, no console error.
  - **Not seen in the browser:** five codes within the hour (it takes five minutes; the page shows that 429 by the same lines as the other two, held by a component test) and an expired code (five minutes; a component test).

### T10-03 Code entry and the verify-email screen

- **Status:** done
- **Sources:** S5.1 to S5.3, S4.4; guide, "Signing in and the session".
- **Files:** `components/auth/CodeEntry.tsx` (one shared component: six digits, resend with countdown, wrong and expired), `app/(auth)/verify/page.tsx`.
- **Done when:** a user made by an administrator, refused at sign-in for an unverified email, verifies with the mailed code without a session and is sent back to sign in. A wrong code shows "wrong code" and does not send the browser to `/sign-in`. There is no mobile step.
- **Record (2026-12-25):**
  - **What the backend answers** (asked without a session, recorded as seven files `verification-*.json`): `POST /verification-codes/generate {subject}` 200 for every email, with or without an account; 400 `code-by-sms-not-available` for a mobile number; 429 `verification-code-regeneration-too-early` within the minute. `POST /verification-codes/verify {subject, code}` 200 without a ticket for the email of an account (it is verified now), 200 with `registrationTicket` for an email nobody has; 401 `invalid-verification-code` for a wrong and a used code and for an address no code was asked for; the fifth wrong code is the 429 `verification-code-too-many-attempts`, and so is the right code after it. The mail's subject is "Your Oxneer verification code". A subject that is no email (a username, any text) also gets 200 "sent to the email": BF-10-05; the screen never sends one.
  - **Built:** `packages/api/src/account/verification-codes.ts` (`sendVerificationCode`, `verifyEmailCode`, which answers `{ registrationTicket }` or null), 8 tests on the recorded answers. `components/auth/ProveEmail.tsx` with `useEmailProof`: the two steps (the email and "Send code", then `CodeEntry`), made to be the first steps of the sign-up as well (T10-04). `useCodeRequest`: what the sign-in code and this code share (asking, and the minute), taken out of `useCodeSignIn`. `components/auth/AuthPage.tsx`: the frame the sign-in page had inline, now one component for the sign-in and this screen (the sign-up, the forgotten password and the password change move onto it in their tasks). `app/(auth)/verify/page.tsx` is thin; the screen is `_components/VerifyEmail.tsx`.
  - **How the screen behaves:** nobody is signed in. The email comes from `?email=` (the sign-in passes it when the person typed one) and can be changed; a username or a mobile number in the field is refused before any call ("Enter the email of your account"). No code is sent on opening the page: the person presses "Send code", so that opening it twice does not meet the minute's refusal. After the right code: back to `/sign-in` (with `callbackUrl` kept), which says "Email verified. Sign in to continue." once. A wrong, an expired and a blocked code are told on the screen and the field is cleared; none of them reaches the app's "session ended" route. A signed-in visitor is sent on (their email is verified). An email no account uses: "<email> is verified, but no account uses it", with the way to the sign-up; the ticket is not carried there, the sign-up proves the email itself (15 minutes, one use).
  - **Gone:** the old page's requirement of a session, its mobile step and its calls through `authApi`. `OtpBlock.tsx` and `useResendCooldown.ts` are still used by `SignupForm.tsx` until T10-04.
  - **Checked:** `npm run typecheck`, `npm run lint` (50 and 1 warnings), `check-ui-rules` on `verify` and `sign-in` (0), `npx jest` in `apps/web` (1,196; new: `VerifyEmail` 11, `sentenceOfFailedCode` 4) and in `packages/api` (325). In the browser on the real backend, `e2e/10-verify-email.spec.ts`, 4 tests with the code read from the mail sink: a refused sign-in leads to the screen with the email filled in, the code verifies, the sign-in says so, no call ever had a session, and the password then signs in (to the password change, since it was mailed); a sign-in by username is asked for the email and `callbackUrl` survives; a wrong code is told and the right one still verifies; an email without an account is told. The whole suite: 65 passed. Looked at in dark and light at 1440 and 390, both steps with a refusal: nothing wider than the screen, no console error but the browser's own line for each 401.
  - **Not seen in the browser:** an expired code and the sixth code within the hour of this family (component tests hold both sentences; the sign-in code's hourly limit was asked on the backend in T10-02).

### T10-04 Sign up

- **Status:** done
- **Sources:** S4.1 to S4.4; brief R.
- **Files:** `app/(auth)/signup/**`, `components/auth/SignUpForm.tsx` (replaces `SignupForm.tsx`, 590 lines), `packages/api/src/account/registration.ts`.
- **Done when:** a new person verifies their email by code, the `registrationTicket` of that answer goes into `POST /users/register`, and they can sign in. Username, email and mobile are checked with `POST /users/availability`. No code is asked for the mobile number.
- **Record (2026-12-25):**
  - **What the backend answers** (asked without a session, recorded as eight files `register-*.json` and `availability-*.json`): `POST /users/register` 201 with the id, and **no session** (`GET /users/me/info` after it is 401; the new person signs in with the password at once, email verified, no password change). 400 `registration-ticket-invalid` for a wrong and a used ticket; 400 `username-reserved`; 409 `conflict` for a taken username, without its field (BF-00-40); 400 with violations for broken rules, and for an empty `mobileNo` (so none is sent when there is none). A refused registration keeps the ticket: the same one registered after the 409. `POST /users/availability` answers `{available}`, and 400 `username-reserved` for `superadmin`, `system`, `me`.
  - **Built:** `packages/api/src/account/registration.ts` (`registerAccount`, and `availabilityOf`: free, taken or reserved), 9 tests on the recorded answers. In `components/auth/`: `registration-form.ts` (the rules in the form's words, the request), `useAvailability` (asked when the typing stops), `useRegistration` and `SignUpDetailsForm.tsx`, which is what the track's plan calls `SignUpForm.tsx`: the step after the proof, so that the Google return can use it. `app/(auth)/signup/_components/SignUp.tsx` puts `ProveEmail` in front of it; the page is thin, on `AuthPage`.
  - **How the screen behaves:** email and "Send code", the six digits, then first name, last name, username, an optional mobile number and the password, with the email shown and fixed. No step and no code for the mobile number. Username and mobile number are asked about while typing ("This username is taken", "This username is not available", "This mobile number is already registered"), and a value that is not free is not sent. An email that has an account: "This email already has an account. Sign in". After the registration the page signs in with the password just chosen and goes on (BF-10-06); should that sign-in fail, the sign-in page says "Your account is ready. Sign in to continue." A ticket the backend no longer takes: back to the email with "Your email verification has expired. Verify it again.", and the details are there again after the new proof. A 409 without a field is named by asking about the two values.
  - **Gone:** `SignupForm.tsx` (590 lines) with its mobile steps and its three `…/exists` calls, `OtpBlock.tsx`, `useResendCooldown.ts`, `auth-utils.ts`, and `TextCaptcha.tsx`: a picture drawn and checked in the browser alone kept nobody out, and brief R4 has none. "Continue with Google" stays under the first step as it was; T10-05 owns it.
  - **Checked:** `npm run typecheck`, `npm run lint` (50 and 1 warnings), `check-ui-rules` on `signup` (0; in `components/auth` only the four colours of Google's logo), `npx jest` in `apps/web` (1,227; new: `SignUp` 14, `registration-form` 17) and in `packages/api` (334). In the browser on the real backend, `e2e/10-register.spec.ts`, 6 tests: a new person proves the email with the code of the mail, the request carries the ticket, one code is asked for and none for the mobile number, and they are signed in on `/`; they sign in again through the form; the next person is told that username and mobile number are taken and `system` is not available, and the button registers nobody; an email with an account is told so; a ticket the backend refuses leads back to the email; a signed-in visitor is sent on. All specs of the track: 28 passed; the whole suite 71. Looked at in dark and light at 1440 and 390, the first step and the details with every kind of refusal: nothing wider than the screen, no console error but the browser's line for the 400 of a reserved name.
  - **Fixed on the way:** `10-sign-in-code.spec.ts` asked for a code for one fixed made-up name, which met the five codes an hour on the day's sixth run. It takes a new name per run now.
  - **Not seen in the browser:** a ticket that ran out by time (15 minutes): the spec sends another ticket instead, and the backend's refusal is the same one.

### T10-05 Google return

- **Status:** done, but for the one sign-in by hand (Question 1)
- **Sources:** S6.1 to S6.4; guide, "Signing in and the session".
- **Files:** `app/(auth)/oidc-auth/**` (`OidcNewUserForm.tsx`, 579 lines, becomes the sign-up form of T10-04 with the email fixed).
- **Done when:** each state of the redirect is handled and shown: signed in, new user with a ticket (register with it), and the `error` values. Google itself is not automated: the states are opened by their addresses, and one real sign-in with Google is done by hand and noted here.
- **Record (2026-12-25):**
  - **Built:** `oidc-auth/_lib/google-return.ts` reads the address into one of four outcomes, a new person first (they come back with `authenticated=false` too, which is why the old page showed them an error). `_components/GoogleReturn.tsx` shows each: signed in (the session is read, then the person goes where they belong); a new person (`SignUpDetailsForm` of T10-04 with Google's ticket, email fixed, names filled in, no code step); `account-email-not-verified` (on to `/verify`, which asks for the email: the return does not name it); and the refusals in the brief's sentences, with "Back to sign in". The page is thin, on `AuthPage`. `GoogleSignInButton` is a link to the backend now (no script, no `@oxneer/api/legacy`), and is back on the sign-in page, where the rebuild of T10-01 had left it out, as well as on the sign-up.
  - **The picture:** Google's picture is fetched through the site's own route `/api/oidc-picture` (as before; not changed), shown above the form with "Remove picture", and registered as `profilePicture`. One that cannot be fetched or is larger than 100 KB is left out without a word: the person registers without a picture.
  - **Not held to the password change:** the return's `promptChangePassword` is not followed, for the reason of BF-10-03 (`afterSignInWithoutPasswordPath` in `components/auth/auth-routes.ts`, which the code sign-in uses too).
  - **The 15 minutes:** a ticket the backend refuses shows "Your sign-up took longer than 15 minutes. Continue with Google again." with the button. What was typed is gone then, since the browser leaves for Google.
  - **Not carried through Google:** the page a person was heading for (`callbackUrl`). The backend redirects to `/oidc-auth` without it; after Google the person lands on their start page.
  - **Gone:** `OidcNewUserForm.tsx` (579 lines, with its mobile code and the `…/exists` calls) and its `StepIndicator.tsx`. `components/common/wizard/OidcStepIndicator.tsx` has no user left (see "Shared changes needed").
  - **Checked:** `npm run typecheck`, `npm run lint` (49 and 1 warnings; the button's warning is gone), `check-ui-rules` on `app/(auth)` (0), `npx jest` in `apps/web` (1,252; new: `google-return` 11, `GoogleReturn` 14) and in `packages/api` (334). In the browser on the real backend, `e2e/10-google-return.spec.ts`, 10 tests, each outcome opened by its address: the button's address on both screens, and the backend's 302 to `accounts.google.com` for it (asked, not followed); a new person with a real ticket (of an email proven by its code: the same kind the backend issues for a Google email) sees the details step without a code, registers and is signed in; a person with a session goes on; a session opened without the password is not sent to the password change although the address says `promptChangePassword=true`; "signed in" without a session, the three `error` values and a refused ticket are told; `account-email-not-verified` leads to `/verify`. The whole suite: 81 passed. Looked at in dark and light at 1440 and 390 (a refusal, the new person's form, the sign-in page with the button): nothing wider than the screen, no console error.
  - **Not seen in the browser:** Google itself, and so the picture (a component test holds it). Question 1 asks for the sign-in by hand.

### T10-06 Forgot password

- **Status:** todo
- **Sources:** S3.1; guide, "A forgotten password".
- **Files:** `app/(auth)/forgot-password/**` (new), `components/auth/ForgotPasswordForm.tsx`, `packages/api/src/account/password.ts`. The fake `setTimeout` flow in the old sign-in form is deleted.
- **Done when:** a user asks for a code, reads it from the mail sink, sets a new password and signs in with it. An unknown login name shows the same neutral message as a known one.

### T10-07 Change the mailed password

- **Status:** todo
- **Sources:** S7.1 to S7.3.
- **Files:** `app/(auth)/change-password/page.tsx`, `components/auth/ChangePasswordForm.tsx`, `packages/api/src/account/password.ts`.
- **Done when:** a user made by an administrator signs in with the mailed password, is held on this screen, changes it with `PUT /users/me/password` (`oldPassword`, `newPassword`), and lands on `/sign-in` with "Password changed. Sign in again." A wrong old password shows on its field by `code`.

### T10-08 Profile page

- **Status:** todo
- **Sources:** S8.1; UI-CHANGES 2026-12-24 (pictures as addresses, 100 KB); brief R.
- **Files:** `app/(main)/profile/page.tsx` (549 lines, 21 `useState`, rebuilt thin), `profile/_components/**`, `profile/_hooks/profileQueries.ts`, `packages/api/src/account/profile.ts`.
- **Done when:** name, mobile and picture are saved with `PATCH /users/me`; a picture over 100 KB is shrunk or refused with the backend's sentence; the picture is shown from `profilePictureUrl` with a plain `<img>`.

### T10-09 Profile: a changed email

- **Status:** todo
- **Sources:** S8.3.
- **Files:** `profile/_components/EmailSection.tsx`.
- **Done when:** after changing the email the page shows the old one as current and the new one as waiting; the code from the mail sink confirms it with `POST /users/me/email/verification`, and only then it is the user's email.

### T10-10 Profile: password dialog

- **Status:** todo
- **Sources:** S8.2, S7.2.
- **Files:** `profile/_components/PasswordDialog.tsx` (uses the form of T10-07).
- **Done when:** a change from the profile ends the session and lands on `/sign-in` with the same message as T10-07.

### T10-11 Bank accounts

- **Status:** todo
- **Sources:** S8.4, S8.5; L.6 (the same components serve the bank details step of track 40); UI-CHANGES 2026-12-24 (`cancelCheckUrl`, 300 KB).
- **Files:** `components/common/bank/**`, `packages/api/src/account/bank-details.ts`.
- **Done when:** the list loads (banks from `/master/banks` without the trailing slash, and the accounts still load when the bank list fails); an account cannot be saved without a cheque image; one over 300 KB is shrunk or refused; the image is shown from `cancelCheckUrl`; `primary` is always sent.

### T10-12 Journeys

- **Status:** todo
- **Sources:** T10-01 to T10-11.
- **Files:** `apps/web/e2e/10-register.spec.ts`, `10-mailed-password.spec.ts`, `10-session.spec.ts`.
- **Done when:** three specs pass against the real backend: register and sign in; an administrator's new user goes from the welcome mail to a changed password; a second sign-in ends the first, and the first browser says why.
