// Cognito's refusal codes → the copy a person reads, and where the flow goes next.
//
// Until ticket 1.1 the register, resend and verify routes answered with Cognito's own message text
// (web-rules.md § Known pre-existing issues), and login mapped only one code. This module replaces
// that: every route branches on the error **code**, and an unmapped code falls back to the route's
// own wording, never Cognito's.
//
// The copy is iOS's wherever iOS has any. iOS reaches these states through the backend, which
// flattens Cognito's error into one `message` string (AuthService.swift:536-541 → errorHandler
// :721-739), so for the code-entry failures there is no iOS string to port and ours is marked.
//
// Pure: no React, no server imports. The routes import it; the browser branches on the `code` it
// returns, never on the message.
import { PASSWORD_RULES_MESSAGE } from "~/lib/validation/password";

/** What a route answers when Cognito refuses. `null` means "use the route's own fallback". */
export type AuthRefusal = {
  /** A stable code of ours. The browser branches on this. */
  code: string;
  /** What the person reads. */
  message: string;
  /** Where the refusal really leads, when it is a redirect rather than a dead end. */
  next?: "verify" | "login";
};

/** iOS `LoginView.swift:158`. */
const NOT_CONFIRMED = "Email is not confirmed.";
/** iOS `LoginView.swift:162`. No full stop, as iOS. */
const WRONG_CREDENTIALS = "Incorrect email or password";
/** iOS `LoginView.swift:164`. */
const BLOCKED = "This user is blocked: contact us at info@togeda.net";
/** iOS `RegistrationView.swift:193`. */
const ALREADY_EXISTS = "User already exists.";

// Web-only copy (SPEC §11): iOS forwards the backend's message in these states.
const CODE_WRONG = "That code isn't right. Check it and try again.";
const CODE_EXPIRED = "That code has expired. Ask for a new one.";
const ALREADY_CONFIRMED = "This email is already confirmed. Please log in.";
const RATE_LIMITED = "Too many attempts. Please wait a moment and try again.";
const NEEDS_RESET = "This password needs resetting. Use Forget Password? to set a new one.";

/** Cognito's own throttling, on any action. iOS shows a developer string here, so this is ours. */
function throttled(code: string): AuthRefusal | null {
  return code === "LimitExceededException" || code === "TooManyRequestsException"
    ? { code: "RateLimited", message: RATE_LIMITED }
    : null;
}

/**
 * The one place in this ticket that looks at Cognito's message text, and the only one.
 *
 * Cognito answers `NotAuthorizedException` for **both** a wrong password ("Incorrect username or
 * password.") and a disabled account ("User is disabled."). The code cannot tell them apart, so iOS's
 * blocked copy is only reachable by testing the message, exactly as iOS does at
 * `LoginView.swift:163` (`hasPrefix("user is disabled")`).
 *
 * **This exists because backend ticket B7 is not on prod.** B7 would have the web sign in through
 * `/cognito/login`, which applies the backend's own ban checks and answers a typed
 * `AuthBlockedError` with an `errorCode` and a `caseId` — a code, not a sentence. Once B7 lands and
 * sign-in moves to it, delete this function.
 *
 * It degrades safely: if AWS ever rewords the string, the test stops matching and the person is told
 * "Incorrect email or password" instead. Nothing breaks, and the blocked explanation is simply lost
 * until B7. It runs on the server only; the message never reaches the browser.
 */
function isDisabledAccount(message: string): boolean {
  return message.trim().toLowerCase().startsWith("user is disabled");
}

/** `POST /api/auth/login` — iOS `LoginView.swift:157-167`. */
export function loginRefusal(code: string, message: string): AuthRefusal | null {
  switch (code) {
    case "UserNotConfirmedException":
      // iOS pushes the code screen (`LoginView.swift:204-206`); the web goes to /verify.
      return { code, message: NOT_CONFIRMED, next: "verify" };
    case "NotAuthorizedException":
      return isDisabledAccount(message)
        ? { code: "UserDisabled", message: BLOCKED }
        : { code, message: WRONG_CREDENTIALS };
    case "UserNotFoundException":
      // Deliberately the same answer, and the same code, as a wrong password. iOS falls through to
      // Cognito's "User does not exist." (`LoginView.swift:166`), which tells a stranger whether an
      // email has a Togeda account. SPEC §10.
      return { code: "NotAuthorizedException", message: WRONG_CREDENTIALS };
    case "PasswordResetRequiredException":
      return { code, message: NEEDS_RESET };
    default:
      return throttled(code);
  }
}

/** `POST /api/auth/register` — iOS `RegistrationView.swift:192-199`. */
export function registerRefusal(code: string): AuthRefusal | null {
  switch (code) {
    case "UsernameExistsException":
      // iOS pushes Login with the email and password prefilled (`:248`); the web prefills the email
      // only (SPEC §10).
      return { code, message: ALREADY_EXISTS, next: "login" };
    case "InvalidPasswordException":
      return { code, message: PASSWORD_RULES_MESSAGE };
    default:
      return throttled(code);
  }
}

/** `POST /api/auth/verify` — the confirm step, iOS `RegistrationCodeView.swift:94-120`. */
export function verifyRefusal(code: string): AuthRefusal | null {
  switch (code) {
    case "CodeMismatchException":
      return { code, message: CODE_WRONG };
    case "ExpiredCodeException":
      return { code, message: CODE_EXPIRED };
    case "NotAuthorizedException":
      // Cognito's answer for a user who is already CONFIRMED.
      return { code: "AlreadyConfirmed", message: ALREADY_CONFIRMED, next: "login" };
    default:
      return throttled(code);
  }
}

/** `POST /api/auth/resend` — iOS `RegistrationCodeView.swift:71-79`. */
export function resendRefusal(code: string): AuthRefusal | null {
  return throttled(code);
}

/** `POST /api/auth/password/reset` — iOS `ConfirmForgottenPasswordView.swift:141-153`. */
export function passwordResetRefusal(code: string): AuthRefusal | null {
  switch (code) {
    case "CodeMismatchException":
      return { code, message: CODE_WRONG };
    case "ExpiredCodeException":
      return { code, message: CODE_EXPIRED };
    case "InvalidPasswordException":
      return { code, message: PASSWORD_RULES_MESSAGE };
    default:
      return throttled(code);
  }
}

// Web-only copy for the change-password screen (ticket 1.10). iOS forwards the backend's flattened
// sentence for every one of these (`ChangePasswordView.swift:139-157`), so there is no iOS string to
// port, exactly as for the code-entry failures above.
const WRONG_CURRENT_PASSWORD = "Your current password isn't right.";
const PASSWORD_REUSED = "You've used that password before. Please choose a different one.";

/**
 * `POST /api/users/me/password`, which calls Cognito's `ChangePassword` directly rather than the
 * backend's query-string endpoint (see `cognitoChangePassword` for why).
 *
 * `NotAuthorizedException` is ambiguous: Cognito answers it for a wrong `PreviousPassword`, for an
 * invalid access token, and for an account that has no password at all (a Google or Apple one, which
 * iOS also offers this screen to). A wrong password is the overwhelmingly likely reading — the JWT
 * was just verified and the middleware keeps it fresh — so that is what the person is told.
 */
export function changePasswordRefusal(code: string): AuthRefusal | null {
  switch (code) {
    case "NotAuthorizedException":
      return { code, message: WRONG_CURRENT_PASSWORD };
    case "InvalidPasswordException":
      return { code, message: PASSWORD_RULES_MESSAGE };
    case "PasswordHistoryPolicyViolationException":
      return { code, message: PASSWORD_REUSED };
    case "PasswordResetRequiredException":
      return { code, message: NEEDS_RESET };
    default:
      return throttled(code);
  }
}
