// Signing in and out, and the signed-in person's profile. One function per route; safe for client components.
// The sign-in routes set the session cookies themselves and answer only who signed in.
import { call, postJson } from "./core";
import type { LoginRequest, MeNotFoundResponse, MeResponse, ProfileRequest, RegisterRequest, ResendRequest, SignInResponse, VerifyRequest, VerifyResponse } from "./types/auth";
import type { ErrorResponse, SuccessResponse } from "./types/common";

export const authApi = {
  /** 404 with `needsProfile` when the person has no profile yet. */
  getMe: (signal?: AbortSignal) => call<MeResponse, MeNotFoundResponse | ErrorResponse>("/api/users/me", { signal }),

  /** A profile that already exists counts as saved. */
  saveProfile: (body: ProfileRequest) =>
    call<SuccessResponse>("/api/users/me/profile", postJson(body)),

  googleSignIn: (code: string) =>
    call<SignInResponse>("/api/auth/google", postJson({ code })),

  login: (body: LoginRequest) =>
    call<SignInResponse>("/api/auth/login", postJson(body)),

  register: (body: RegisterRequest) =>
    call<SuccessResponse>("/api/auth/register", postJson(body)),

  verify: (body: VerifyRequest) =>
    call<VerifyResponse>("/api/auth/verify", postJson(body)),

  resendCode: (body: ResendRequest) =>
    call<SuccessResponse>("/api/auth/resend", postJson(body)),

  /** Revokes the refresh token and deletes the session cookies. keepalive: it still goes out if the page is leaving. */
  logout: () => call<SuccessResponse>("/api/auth/logout", { method: "POST", keepalive: true }),
};
