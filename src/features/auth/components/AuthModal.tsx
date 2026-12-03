"use client";

import { useGoogleLogin } from "@react-oauth/google";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Cropper from "react-easy-crop";
import { useSession } from "~/lib/session/SessionProvider";
import { authApi } from "~/lib/app-api/auth";
import type { ProfileRequest, SessionUser } from "~/lib/app-api/types/auth";
import { useCityAutocomplete } from "../hooks/useCityAutocomplete";
import { usePhotoCrop } from "../hooks/usePhotoCrop";
import { BrandIcon } from "~/components/ui/BrandIcon";
import { Spinner } from "~/components/ui/Spinner";
import { Icon } from "~/components/ui/Icon";
import {
  hasAge18,
  isValidEmail,
  isValidName,
  isValidPassword,
  passwordChecks,
  validAge,
  validDate,
} from "../logic/validation";

/** No gender picked yet; the form requires one before it submits. */
const NO_GENDER: ProfileRequest["gender"] | "" = "";

type Screen =
  | "welcome"
  | "login"
  | "register"
  | "registerDetails"
  | "verify"
  | "googleProfile"
;

interface Props {
  type?: "event" | "club";
  id?: string;
  onClose: () => void;
  onProfileCreated?: () => void;
  initialScreen?: Screen;
  required?: boolean;
}

// ── Shared form input styles ─────────────────────────────────────────────────

const inputCls =
  "w-full rounded-xl bg-fill border border-hairline px-4 py-3 text-sm text-fg placeholder-fg-faint outline-none focus:border-fg/30 focus:bg-fill-strong transition-colors";

const labelCls = "block text-xs font-medium text-fg-muted mb-1.5";

const errorCls = "mt-1 text-xs text-red-400";

// ── Main component ────────────────────────────────────────────────────────────

export default function AuthModal({
  type,
  id,
  onClose,
  onProfileCreated,
  initialScreen,
  required = false,
}: Props) {
  const session = useSession();
  const { signedIn, signOut } = session;
  const noun = type === "event" ? "event" : "club";
  const hasJoinContext = !!type && !!id;

  const loginWithGoogle = useGoogleLogin({
    flow: "auth-code",
    onSuccess: (codeResponse) => void handleGoogleCode(codeResponse.code),
    onError: () => {
      setLoading(false);
      setError("Google sign-in failed. Please try again.");
    },
    onNonOAuthError: () => {
      setLoading(false);
    },
  });

  const [screen, setScreen] = useState<Screen>(initialScreen ?? "welcome");
  // Who the sign-in route said signed in. The cookies are set already, but the person counts as
  // signed in (signedIn) only once their profile is complete, as before.
  const [signInUser, setSignInUser] = useState<SessionUser | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const regMonthRef = useRef<HTMLInputElement>(null);
  const regYearRef = useRef<HTMLInputElement>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [regForm, setRegForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
    day: "",
    month: "",
    year: "",
    gender: NO_GENDER,
    visibleGender: true,
    occupation: "Work",
    phoneNumber: Array.from({ length: 15 }, () => Math.floor(Math.random() * 10)).join(""),
    photoUrl: "",
    subToEmail: true,
    referralCode: "",
  });
  const [regErrors, setRegErrors] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: "",
    day: "",
    month: "",
    year: "",
    gender: "",
    occupation: "",
    city: "",
  });
  const [showRegPw, setShowRegPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [verifyCode, setVerifyCode] = useState("");

  const { cityInput, citySuggestions, cityDropdownOpen, setCityDropdownOpen, regLocation, cityInputRef, handleCityInput, handleCitySelect } =
    useCityAutocomplete(screen);
  const {
    photoInputRef,
    cropSrc,
    setCropSrc,
    crop,
    setCrop,
    zoom,
    setZoom,
    setCroppedAreaPixels,
    uploadingPhoto,
    handlePhotoChange,
    confirmCrop,
  } = usePhotoCrop({ onUploaded: (url) => setRegForm((f) => ({ ...f, photoUrl: url })), onError: setError });


  // Close on Escape (disabled when required or on profile setup screens)
  useEffect(() => {
    if (required || screen === "registerDetails" || screen === "googleProfile" || screen === "verify") return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, required, screen]);

  // Trigger Google profile check when that screen becomes active
  useEffect(() => {
    if (screen === "googleProfile") {
      void checkGoogleUserProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // ── Join action ──────────────────────────────────────────────────────────────


  /** The profile is complete: the person counts as signed in from now, and the modal closes. */
  function finishSignIn() {
    // Opened by the badge for a signed-in person without a profile: the session already knows them.
    const user = signInUser ?? session.user;
    if (user) signedIn(user);
    onClose();
  }

  // ── Google sign-in ───────────────────────────────────────────────────────────

  async function handleGoogleCode(code: string) {
    setLoading(true);
    setError("");
    try {
      const res = await authApi.googleSignIn(code);
      if (!res.ok) {
        setError(res.data.error ?? "Google sign-in failed.");
        setLoading(false);
        return;
      }
      const user = res.data.user;
      setSignInUser(user);

      // Check profile while spinner is still showing — never flash the About You form
      const meRes = await authApi.getMe();
      if (meRes.ok) {
        const profile = meRes.data;
        if (profile.firstName) {
          // Profile complete — log in directly, no About You
          signedIn(user);
          onClose();
        } else {
          // Profile exists but incomplete — show About You
          setLoading(false);
          setScreen("googleProfile");
        }
      } else if (meRes.status === 404) {
        // No profile yet — show About You
        setLoading(false);
        setScreen("googleProfile");
      } else {
        setLoading(false);
        setError("Failed to verify your account.");
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  // ── Check Google user profile ─────────────────────────────────────────────

  async function checkGoogleUserProfile() {
    setLoading(true);
    const res = await authApi.getMe();
    if (res.status === 401) {
      // No session (the cookie is gone): start again.
      setLoading(false);
      setScreen("welcome");
      return;
    }
    if (res.ok) {
      const profile = res.data;
      if (profile.firstName) {
        // Profile complete — log in and proceed
        finishSignIn();
      } else {
        // Profile record exists but firstName not filled yet — show About You
        setLoading(false);
      }
    } else if (res.status === 404) {
      // No profile at all — show About You
      setLoading(false);
    } else {
      setLoading(false);
      setError("Failed to verify your account.");
    }
  }

  // ── Login ────────────────────────────────────────────────────────────────────

  async function handleLogin() {
    setError("");
    if (!isValidEmail(loginEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!loginPassword) {
      setError("Please enter your password.");
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.login({ email: loginEmail, password: loginPassword });
      if (!res.ok) {
        if (res.data.code === "UserNotConfirmedException") {
          setRegForm((f) => ({ ...f, email: loginEmail, password: loginPassword }));
          setLoading(false);
          void authApi.resendCode({ email: loginEmail });
          setScreen("verify");
          return;
        }
        setError(res.data.error ?? "Login failed");
        setLoading(false);
        return;
      }
      const user = res.data.user;
      setSignInUser(user);
      // Check profile while spinner is still showing — same pattern as Google flow
      const meRes = await authApi.getMe();
      if (meRes.ok) {
        const profile = meRes.data;
        if (profile.firstName) {
          // Profile complete — log in and proceed
          signedIn(user);
          onClose();
        } else {
          // Profile exists but firstName not filled — show About You
          setLoading(false);
          setScreen("registerDetails");
        }
      } else {
        // No profile yet (404) — show About You
        setLoading(false);
        setScreen("registerDetails");
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  // ── Register ─────────────────────────────────────────────────────────────────

  function validateRegBasic(): boolean {
    const errors = {
      email: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      day: "",
      month: "",
      year: "",
      gender: "",
      occupation: "",
      city: "",
    };
    let valid = true;

    if (!isValidEmail(regForm.email)) {
      errors.email = "Enter a valid email address.";
      valid = false;
    }
    if (!isValidPassword(regForm.password)) {
      errors.password = "Password does not meet requirements.";
      valid = false;
    }
    if (regForm.password !== regForm.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
      valid = false;
    }

    setRegErrors(errors);
    return valid;
  }

  function validateRegDetails(): boolean {
    const errors = {
      email: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
      day: "",
      month: "",
      year: "",
      gender: "",
      occupation: "",
      city: "",
    };
    let valid = true;

    if (!isValidName(regForm.firstName)) {
      errors.firstName = "First name must be at least 3 letters.";
      valid = false;
    }
    if (!isValidName(regForm.lastName)) {
      errors.lastName = "Last name must be at least 3 letters.";
      valid = false;
    }
    if (!validDate(regForm.day, regForm.month, regForm.year)) {
      errors.day = "Enter a valid date.";
      valid = false;
    } else if (!validAge(regForm.day, regForm.month, regForm.year)) {
      errors.year = "Year is out of range.";
      valid = false;
    } else if (!hasAge18(regForm.day, regForm.month, regForm.year)) {
      errors.day = "You must be at least 18 years old.";
      valid = false;
    }
    if (!regForm.gender) {
      errors.gender = "Please select a gender.";
      valid = false;
    }
    if (!regForm.occupation.trim()) {
      errors.occupation = "Please enter your occupation.";
      valid = false;
    }
    if (!regLocation) {
      errors.city = "Please select your city.";
      valid = false;
    }

    setRegErrors(errors);
    return valid;
  }

  async function handleSignUp() {
    if (!validateRegBasic()) return;
    setError("");
    setLoading(true);
    try {
      const res = await authApi.register({ email: regForm.email, password: regForm.password });
      if (!res.ok) {
        setError(res.data.error ?? "Registration failed.");
        setLoading(false);
        return;
      }
      setScreen("verify");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterDetailsSubmit() {
    if (!validateRegDetails()) return;
    // validateRegDetails requires a gender; this tells TypeScript.
    const gender = regForm.gender;
    if (gender === "") return;
    setLoading(true);
    try {
      const loc: ProfileRequest["location"] = {
        name: regLocation?.name ?? "",
        address: regLocation?.address ?? "",
        city: regLocation?.city ?? "",
        state: regLocation?.state ?? "",
        country: regLocation?.country ?? "",
        latitude: regLocation?.latitude ?? 0,
        longitude: regLocation?.longitude ?? 0,
      };

      const d = parseInt(regForm.day, 10);
      const m = parseInt(regForm.month, 10);
      const y = parseInt(regForm.year, 10);
      const birthDate = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

      const profile: ProfileRequest = {
        firstName: regForm.firstName.trim(),
        lastName: regForm.lastName.trim(),
        gender,
        visibleGender: regForm.visibleGender,
        birthDate,
        occupation: regForm.occupation.trim(),
        phoneNumber: regForm.phoneNumber.trim(),
        location: loc,
        interests: [
          { name: "Networking", icon: "🗣️", category: "social" },
          { name: "Events", icon: "📆", category: "social" },
          { name: "Traveling", icon: "✈️", category: "hobby" },
          { name: "Self-improvement", icon: "🗿", category: "hobby" },
          { name: "Reading", icon: "🤓", category: "hobby" },
        ],
        profilePhotos: regForm.photoUrl.trim()
          ? [regForm.photoUrl.trim()]
          : ["https://togeda-profile-photos.s3.eu-central-1.amazonaws.com/ChatGPT+Image+26.03.2026+%D0%B3.%2C+21_44_25.png"],
        subToEmail: regForm.subToEmail,
        // Left out when empty: the spec types it as a string, not null.
        referralCodeUsed: regForm.referralCode.trim() || undefined,
      };

      const res = await authApi.saveProfile(profile);
      if (res.status === 401) {
        // The session cookie is gone.
        setError("Session expired. Please start over.");
        setLoading(false);
        setScreen("register");
        return;
      }
      if (!res.ok) {
        setError(res.data.error ?? "Failed to save profile.");
        setLoading(false);
        return;
      }

      onProfileCreated?.();
      finishSignIn();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  // ── Verify ───────────────────────────────────────────────────────────────────

  async function handleVerify() {
    if (verifyCode.length !== 6) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setError("");
    setLoading(true);

    try {
      const res = await authApi.verify({
        email: regForm.email,
        password: regForm.password,
        code: verifyCode,
      });
      if (!res.ok) {
        setError(res.data.error ?? "Verification failed.");
        setLoading(false);
        return;
      }

      const user = res.data.user;

      if (!user) {
        // Password wasn't available — confirmed, now log in
        setLoading(false);
        setScreen("login");
        return;
      }
      setSignInUser(user);

      // Check if user already has a profile
      const meRes = await authApi.getMe();
      if (meRes.ok) {
        signedIn(user);
        onClose();
      } else {
        // No profile yet — let them fill it in
        setLoading(false);
        setScreen("registerDetails");
      }
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleResendCode() {
    try {
      await authApi.resendCode({ email: regForm.email });
    } catch {
      // silently ignore
    }
  }

  // ── Render screens ────────────────────────────────────────────────────────────

  function renderContent() {
    switch (screen) {
      case "welcome":
        return WelcomeScreen();
      case "login":
        return LoginScreen();
      case "register":
        return RegisterScreen();
      case "registerDetails":
        return RegisterDetailsScreen();
      case "verify":
        return VerifyScreen();
      case "googleProfile":
        // While checkGoogleUserProfile is running (JoinCTA redirect case), show spinner
        if (loading) {
          return (
            <div className="flex flex-col items-center justify-center gap-4 p-12">
              <Spinner className="h-8 w-8 text-fg" />
              <p className="text-sm text-fg-muted">Checking your account…</p>
            </div>
          );
        }
        return RegisterDetailsScreen();
    }
  }

  function WelcomeScreen() {
    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/togeda-logo.png" alt="Togeda" className="h-10 w-10 rounded-2xl" />
            <h2 className="text-lg font-bold text-fg">{hasJoinContext ? `Join this ${noun}` : "Welcome to Togeda"}</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover transition-colors"
          >
            <Icon name="x-mark" className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => { setLoading(true); loginWithGoogle(); }}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-60"
          >
            {loading
              ? <Spinner />
              : <BrandIcon name="google" className="h-5 w-5 shrink-0" />}
            Continue with Google
          </button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-hairline" />
            <span className="text-xs text-fg-faint">or</span>
            <div className="h-px flex-1 bg-hairline" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setScreen("login")}
              className="rounded-xl border border-fg/20 px-4 py-3 text-sm font-semibold text-fg hover:bg-fill transition-colors"
            >
              Log in
            </button>
            <button
              onClick={() => setScreen("register")}
              className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover transition-colors"
            >
              Create account
            </button>
          </div>
          {error && <p className="text-center text-sm text-red-400">{error}</p>}
        </div>
      </div>
    );
  }

  function LoginScreen() {
    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => setScreen("welcome")}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover transition-colors"
          >
            <Icon name="arrow-left" className="h-4 w-4" strokeWidth={2} />
          </button>
          <h2 className="text-lg font-bold text-fg">Welcome back</h2>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputCls}
              onKeyDown={(e) => e.key === "Enter" && void handleLogin()}
            />
          </div>

          <div>
            <label className={labelCls}>Password</label>
            <div className="relative">
              <input
                type={showLoginPw ? "text" : "password"}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Your password"
                className={inputCls + " pr-12"}
                onKeyDown={(e) => e.key === "Enter" && void handleLogin()}
              />
              <button
                type="button"
                onClick={() => setShowLoginPw(!showLoginPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg transition-colors"
              >
                {showLoginPw ? (
                  <Icon name="eye-slash" className="h-5 w-5" />
                ) : (
                  <Icon name="eye" className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            onClick={() => void handleLogin()}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {loading && <Spinner />}
            Log in
          </button>

          <p className="text-center text-xs text-fg-faint">
            Don&apos;t have an account?{" "}
            <button
              onClick={() => setScreen("register")}
              className="text-fg underline hover:no-underline"
            >
              Register
            </button>
          </p>
        </div>
      </div>
    );
  }

  function RegisterScreen() {
    const checks = passwordChecks(regForm.password);
    const checkItems: [keyof typeof checks, string][] = [
      ["length", "8+ characters"],
      ["upper", "Uppercase letter"],
      ["lower", "Lowercase letter"],
      ["number", "Number"],
      ["special", "Special character"],
      ["noSpace", "No spaces"],
    ];

    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-6 flex items-center gap-3">
          <button
            onClick={() => setScreen("welcome")}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-fill-strong text-fg hover:bg-fill-strong-hover transition-colors"
          >
            <Icon name="arrow-left" className="h-4 w-4" strokeWidth={2} />
          </button>
          <h2 className="text-lg font-bold text-fg">Create your account</h2>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              value={regForm.email}
              onChange={(e) => setRegForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="you@example.com"
              className={inputCls}
            />
            {regErrors.email && <p className={errorCls}>{regErrors.email}</p>}
          </div>

          <div>
            <label className={labelCls}>Password</label>
            <div className="relative">
              <input
                type={showRegPw ? "text" : "password"}
                value={regForm.password}
                onChange={(e) => setRegForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Create a password"
                className={inputCls + " pr-12"}
              />
              <button
                type="button"
                onClick={() => setShowRegPw(!showRegPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg transition-colors"
              >
                {showRegPw ? (
                  <Icon name="eye-slash" className="h-5 w-5" />
                ) : (
                  <Icon name="eye" className="h-5 w-5" />
                )}
              </button>
            </div>
            {regErrors.password && <p className={errorCls}>{regErrors.password}</p>}
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {checkItems.map(([key, label]) => (
                <span key={key} className="flex items-center gap-1 text-xs">
                  <span className={`h-1.5 w-1.5 rounded-full ${checks[key] ? "bg-green-400" : "bg-fg-faint"}`} />
                  <span className={checks[key] ? "text-green-400" : "text-fg-faint"}>{label}</span>
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Confirm password</label>
            <div className="relative">
              <input
                type={showConfirmPw ? "text" : "password"}
                value={regForm.confirmPassword}
                onChange={(e) => setRegForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                placeholder="Repeat your password"
                className={inputCls + " pr-12"}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw(!showConfirmPw)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg transition-colors"
              >
                {showConfirmPw ? (
                  <Icon name="eye-slash" className="h-5 w-5" />
                ) : (
                  <Icon name="eye" className="h-5 w-5" />
                )}
              </button>
            </div>
            {regErrors.confirmPassword && <p className={errorCls}>{regErrors.confirmPassword}</p>}
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            onClick={() => void handleSignUp()}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {loading && <Spinner />}
            Continue
          </button>

          <p className="text-center text-xs text-fg-faint">
            Already have an account?{" "}
            <button onClick={() => setScreen("login")} className="text-fg underline hover:no-underline">
              Log in
            </button>
          </p>
        </div>
      </div>
    );
  }

  function RegisterDetailsScreen() {
    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-6 flex items-center gap-3">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-fg">About you</h2>
            <p className="text-xs text-fg-faint">Almost done — just a few details</p>
          </div>
          {(required || screen === "googleProfile") && (
            <button
              onClick={() => { void signOut(); onClose(); }}
              className="text-xs text-fg-faint hover:text-fg transition-colors"
            >
              Log out
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {/* Profile photo picker */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => !uploadingPhoto && photoInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="group relative w-24 overflow-hidden rounded-xl ring-2 ring-hairline transition-opacity hover:opacity-80 disabled:opacity-50"
              style={{ aspectRatio: "9/12" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={regForm.photoUrl || "/default-profile-image.png"}
                alt="Profile photo"
                className="h-full w-full object-cover"
              />
              {uploadingPhoto ? (
                <div className="absolute inset-0 flex items-center justify-center bg-scrim/50">
                  <Spinner className="h-5 w-5 text-fg" />
                </div>
              ) : (
                <div className="absolute inset-0 flex items-end justify-end p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary shadow-md">
                    <Icon name="camera" className="h-3.5 w-3.5 text-on-primary" strokeWidth={2} />
                  </div>
                </div>
              )}
            </button>
            <p className="text-xs text-fg-faint">
              Profile photo <span className="text-fg-ghost">(optional)</span>
            </p>
            {regForm.photoUrl && (
              <button
                type="button"
                onClick={() => setRegForm((f) => ({ ...f, photoUrl: "" }))}
                className="text-xs text-fg-ghost hover:text-fg-muted transition-colors"
              >
                Remove photo
              </button>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>First name</label>
              <input
                type="text"
                value={regForm.firstName}
                onChange={(e) => setRegForm((f) => ({ ...f, firstName: e.target.value }))}
                placeholder="First name"
                className={inputCls}
              />
              {regErrors.firstName && <p className={errorCls}>{regErrors.firstName}</p>}
            </div>
            <div>
              <label className={labelCls}>Last name</label>
              <input
                type="text"
                value={regForm.lastName}
                onChange={(e) => setRegForm((f) => ({ ...f, lastName: e.target.value }))}
                placeholder="Last name"
                className={inputCls}
              />
              {regErrors.lastName && <p className={errorCls}>{regErrors.lastName}</p>}
            </div>
          </div>

          <div>
            <label className={labelCls}>Birthday</label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={regForm.day}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "").slice(0, 2);
                  setRegForm((f) => ({ ...f, day: val }));
                  if (val.length === 2) regMonthRef.current?.focus();
                }}
                placeholder="DD"
                maxLength={2}
                inputMode="numeric"
                className={inputCls + " text-center"}
              />
              <input
                ref={regMonthRef}
                type="text"
                value={regForm.month}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "").slice(0, 2);
                  setRegForm((f) => ({ ...f, month: val }));
                  if (val.length === 2) regYearRef.current?.focus();
                }}
                placeholder="MM"
                maxLength={2}
                inputMode="numeric"
                className={inputCls + " text-center"}
              />
              <input
                ref={regYearRef}
                type="text"
                value={regForm.year}
                onChange={(e) => setRegForm((f) => ({ ...f, year: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                placeholder="YYYY"
                maxLength={4}
                inputMode="numeric"
                className={inputCls + " text-center"}
              />
            </div>
            {regErrors.day && <p className={errorCls}>{regErrors.day}</p>}
            {regErrors.year && <p className={errorCls}>{regErrors.year}</p>}
          </div>

          <div>
            <label className={labelCls}>Gender</label>
            <div className="grid grid-cols-2 gap-2">
              {(["MALE", "FEMALE"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setRegForm((f) => ({ ...f, gender: g }))}
                  className={`rounded-xl border py-3 text-sm font-semibold transition-colors ${
                    regForm.gender === g
                      ? "border-primary bg-primary text-on-primary"
                      : "border-hairline bg-glass text-fg-soft hover:bg-fill-strong"
                  }`}
                >
                  {g === "MALE" ? "Male" : "Female"}
                </button>
              ))}
            </div>
            {regErrors.gender && <p className={errorCls}>{regErrors.gender}</p>}
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-fg-muted">Show gender on profile</span>
              <button
                type="button"
                onClick={() => setRegForm((f) => ({ ...f, visibleGender: !f.visibleGender }))}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${regForm.visibleGender ? "bg-primary" : "bg-fg/20"}`}
              >
                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-on-primary transition-transform ${regForm.visibleGender ? "translate-x-4" : "translate-x-1"}`} />
              </button>
            </div>
          </div>

          <div>
            <label className={labelCls}>City</label>
            <div className="relative">
              <input
                ref={cityInputRef}
                type="text"
                value={cityInput}
                onChange={(e) => handleCityInput(e.target.value)}
                onBlur={() => setTimeout(() => setCityDropdownOpen(false), 150)}
                onFocus={() => { if (citySuggestions.length > 0) setCityDropdownOpen(true); }}
                placeholder="Search your city…"
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                className={inputCls + (regLocation ? " ring-1 ring-green-500/50" : "")}
              />
              {cityDropdownOpen && citySuggestions.length > 0 && (
                <ul className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-hairline bg-elevated shadow-xl">
                  {citySuggestions.map((p) => (
                    <li key={p.place_id}>
                      <button
                        type="button"
                        onMouseDown={() => handleCitySelect(p)}
                        className="flex w-full flex-col px-4 py-2.5 text-left transition-colors hover:bg-fill"
                      >
                        <span className="text-sm text-fg">{p.structured_formatting.main_text}</span>
                        <span className="text-xs text-fg-faint">{p.structured_formatting.secondary_text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {regErrors.city && <p className={errorCls}>{regErrors.city}</p>}
          </div>

          <div>
            <label className={labelCls}>Occupation</label>
            <input
              type="text"
              value={regForm.occupation}
              onChange={(e) => setRegForm((f) => ({ ...f, occupation: e.target.value }))}
              placeholder="e.g. Software Engineer"
              className={inputCls}
            />
            {regErrors.occupation && <p className={errorCls}>{regErrors.occupation}</p>}
          </div>


          <div className="flex items-center justify-between rounded-xl border border-hairline bg-glass px-4 py-3">
            <div>
              <p className="text-sm font-medium text-fg">Email updates</p>
              <p className="text-xs text-fg-faint">Receive news and activity alerts</p>
            </div>
            <button
              type="button"
              onClick={() => setRegForm((f) => ({ ...f, subToEmail: !f.subToEmail }))}
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${regForm.subToEmail ? "bg-primary" : "bg-fg/20"}`}
            >
              <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-on-primary transition-transform ${regForm.subToEmail ? "translate-x-4" : "translate-x-1"}`} />
            </button>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            onClick={() => void handleRegisterDetailsSubmit()}
            disabled={loading || uploadingPhoto}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {loading && <Spinner />}
            Create account
          </button>
        </div>
      </div>
    );
  }

  function VerifyScreen() {
    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-4 flex justify-end">
          <button
            onClick={onClose}
            className="text-xs text-fg-faint hover:text-fg transition-colors"
          >
            Log out
          </button>
        </div>
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Icon name="envelope" className="h-14 w-14 text-fg/70" />
          <div>
            <h2 className="text-lg font-bold text-fg">Check your email</h2>
            <p className="mt-1 text-sm text-fg-muted">
              We sent a 6-digit code to{" "}
              <span className="font-medium text-fg">{regForm.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <input
            type="text"
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            maxLength={6}
            inputMode="numeric"
            className={inputCls + " text-center text-2xl tracking-[0.5em] font-bold"}
            onKeyDown={(e) => e.key === "Enter" && void handleVerify()}
          />

          {error && <p className="text-sm text-red-400 text-center">{error}</p>}

          <button
            onClick={() => void handleVerify()}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-on-primary hover:bg-primary-hover transition-colors disabled:opacity-50"
          >
            {loading && <Spinner />}
            Verify
          </button>

          <p className="text-center text-xs text-fg-faint">
            Didn&apos;t receive a code?{" "}
            <button
              onClick={() => void handleResendCode()}
              className="text-fg underline hover:no-underline"
            >
              Resend
            </button>
          </p>
        </div>
      </div>
    );
  }


  if (cropSrc) {
    return createPortal(
      <div className="fixed inset-0 z-[10000] flex flex-col bg-canvas">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <button
            onClick={() => setCropSrc(null)}
            className="text-sm text-fg-muted transition-colors hover:text-fg"
          >
            Cancel
          </button>
          <p className="text-sm font-semibold text-fg">Crop Photo</p>
          <button
            onClick={() => void confirmCrop()}
            className="text-sm font-semibold text-fg transition-colors hover:text-fg-soft"
          >
            Done
          </button>
        </div>

        {/* Cropper */}
        <div className="relative flex-1">
          <Cropper
            image={cropSrc}
            crop={crop}
            zoom={zoom}
            aspect={600 / 1000}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
          />
        </div>

        {/* Zoom slider */}
        <div className="border-t border-hairline px-6 py-4">
          <p className="mb-2 text-center text-xs text-fg-faint">Pinch or drag to adjust</p>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-primary"
          />
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center"
      onClick={(required || screen === "registerDetails" || screen === "googleProfile" || screen === "verify") ? undefined : onClose}
    >
      <div className="absolute inset-0 bg-scrim/70 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-sm overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-hairline shadow-2xl max-h-[90vh] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-fg-ghost [&::-webkit-scrollbar-thumb:hover]:bg-fg-faint"
        onClick={(e) => e.stopPropagation()}
      >
        {renderContent()}
      </div>
    </div>,
    document.body
  );
}
