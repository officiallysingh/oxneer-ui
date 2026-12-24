# Track 10: sign-in and account

ui-status part 2, group 2: S1 to S9. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(auth)/**`, `components/auth/**`, `app/(main)/profile/**`, `components/common/bank/**`, `packages/api/src/account/**`, `apps/web/e2e/10-*`.

**From track 00, already there:** the page `/sign-in` with a working password sign-in, `lib/routes.ts`, the session query and its routing of the two 401s and of 403 `password-change-required-exception`, the client with CSRF and `X-Time-Zone` (S9.1, S9.2, S9.4), `ApiProblem` and `showOnFields` (S9.3), the mail sink for codes and mailed passwords.

**Verdict:** rebuild the sign-in, sign-up, verify, Google and change-password screens (today 500-line forms around SMS codes and a session the backend no longer gives); rebuild the profile page and keep the bank components.

## Resume here

- **Next task:** T10-02.
- **State:** started 2026-12-25. Done: T10-01.
- **For the specs of this track:** `apps/web/e2e/10-support.ts` makes an account as an administrator does, in any state a sign-in refuses, and signs in through the form.

## Questions for the user

(none yet)

## Shared changes needed

Files of track 00, which this track does not change. The user decides who makes each.

1. **`apps/web/src/app/(admin)/layout.tsx:32`, the page to come back to loses its query.** The guard calls `signInUrl(pathname)`, so `/admin/auctions?status=live` opened without a session comes back as `/admin/auctions` after the sign-in. Wanted: the path with its query (`usePathname` and `useSearchParams`, or `window.location` as `lib/query-client.ts` does). Found in T10-01; `e2e/10-sign-in.spec.ts` checks the query only through the address of the sign-in page.
2. **One pattern for an email, in `lib/validation.ts`.** The same pattern stands in `admin/users/_lib/user-form.ts`, in `admin/auctions/_components/wizard/invite/InvitePanel.tsx` and now in `components/auth/login-name.ts`. Found in T10-01.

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

- **Status:** todo
- **Sources:** S2.1 to S2.3; guide, "Signing in and the session".
- **Files:** `components/auth/OneTimePasswordSignIn.tsx`, `packages/api/src/account/sign-in.ts`. First record the answers of `POST /otp/generate` and `POST /login/otp` and add both calls to the overlay through "Shared changes needed" (BF-00-07).
- **Done when:** a code read from the mail sink signs the user in; a mobile number as login name shows that the code goes to the email only; the three 429 cases (one a minute, five an hour, blocked after five wrong) each show the backend's sentence and the wait.

### T10-03 Code entry and the verify-email screen

- **Status:** todo
- **Sources:** S5.1 to S5.3, S4.4; guide, "Signing in and the session".
- **Files:** `components/auth/CodeEntry.tsx` (one shared component: six digits, resend with countdown, wrong and expired), `app/(auth)/verify/page.tsx`.
- **Done when:** a user made by an administrator, refused at sign-in for an unverified email, verifies with the mailed code without a session and is sent back to sign in. A wrong code shows "wrong code" and does not send the browser to `/sign-in`. There is no mobile step.

### T10-04 Sign up

- **Status:** todo
- **Sources:** S4.1 to S4.4; brief R.
- **Files:** `app/(auth)/signup/**`, `components/auth/SignUpForm.tsx` (replaces `SignupForm.tsx`, 590 lines), `packages/api/src/account/registration.ts`.
- **Done when:** a new person verifies their email by code, the `registrationTicket` of that answer goes into `POST /users/register`, and they can sign in. Username, email and mobile are checked with `POST /users/availability`. No code is asked for the mobile number.

### T10-05 Google return

- **Status:** todo
- **Sources:** S6.1 to S6.4; guide, "Signing in and the session".
- **Files:** `app/(auth)/oidc-auth/**` (`OidcNewUserForm.tsx`, 579 lines, becomes the sign-up form of T10-04 with the email fixed).
- **Done when:** each state of the redirect is handled and shown: signed in, new user with a ticket (register with it), and the `error` values. Google itself is not automated: the states are opened by their addresses, and one real sign-in with Google is done by hand and noted here.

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
