// Signing in and out, and the signed-in person's profile. One function per route; safe for client components.
import { call, get, postJson } from "./core";
import type { LoginRequest, LoginResponse, MeNotFoundResponse, MeResponse, ProfileRequest, RefreshRequest, RegisterRequest, ResendRequest, TokenResponse, VerifyRequest, VerifyResponse } from "./types/auth";
import type { ErrorResponse, SuccessResponse } from "./types/common";

export const authApi = {
  /** 404 with `needsProfile` when the person has no profile yet. */
  getMe: (token: string) =>
    call<MeResponse, MeNotFoundResponse | ErrorResponse>(
      "/api/auth/me",
      get(token),
    ),

  saveProfile: (token: string, body: ProfileRequest) =>
    call<SuccessResponse>("/api/auth/profile", postJson(body, token)),

  googleSignIn: (code: string) =>
    call<TokenResponse>("/api/auth/google", postJson({ code })),

  login: (body: LoginRequest) =>
    call<LoginResponse>("/api/auth/login", postJson(body)),

  register: (body: RegisterRequest) =>
    call<SuccessResponse>("/api/auth/register", postJson(body)),

  verify: (body: VerifyRequest) =>
    call<VerifyResponse>("/api/auth/verify", postJson(body)),

  resendCode: (body: ResendRequest) =>
    call<SuccessResponse>("/api/auth/resend", postJson(body)),

  /** Uses the httpOnly refresh cookie. */
  refresh: (body: RefreshRequest) =>
    call<TokenResponse>("/api/auth/refresh", postJson(body)),

  logout: () => call<SuccessResponse>("/api/auth/logout", { method: "POST" }),
};
