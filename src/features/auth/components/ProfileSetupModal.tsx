"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import Cropper from "react-easy-crop";
import { Icon } from "~/components/ui/Icon";
import { Spinner } from "~/components/ui/Spinner";
import { authApi } from "~/lib/app-api/auth";
import type { ProfileRequest } from "~/lib/app-api/types/auth";
import { useSession } from "~/lib/session/SessionProvider";
import { useCityAutocomplete } from "../hooks/useCityAutocomplete";
import { usePhotoCrop } from "../hooks/usePhotoCrop";
import { hasAge18, isValidName, validAge, validDate } from "../logic/validation";

/** No gender picked yet; the form requires one before it submits. */
const NO_GENDER: ProfileRequest["gender"] | "" = "";

interface Props {
  onClose: () => void;
  onProfileCreated?: () => void;
}

// ── Shared form input styles ─────────────────────────────────────────────────

const inputCls =
  "w-full rounded-xl bg-fill border border-hairline px-4 py-3 text-sm text-fg placeholder-fg-faint outline-none focus:border-fg/30 focus:bg-fill-strong transition-colors";

const labelCls = "block text-xs font-medium text-fg-muted mb-1.5";

const errorCls = "mt-1 text-xs text-red-400";

/**
 * The About-you step: the profile a brand-new account still owes before it can do anything
 * (`AccountChecks` opens it, once per sign-in). It is the last of what used to be `AuthModal`:
 * ticket 1.1 moved signing in, registering, confirming a code and resetting a password out to
 * `/login`, `/register`, `/verify` and `/forgot-password`, and left this behind because
 * `/onboarding` does not exist until ticket 1.5, which replaces this component with that route.
 *
 * It cannot be dismissed: there is no usable app without a profile, so the only ways out are
 * saving it or logging out — as iOS does, landing an account with no basic info in registration
 * rather than in the app (`LoginView.swift:152-154`).
 *
 * The photo picker here is ticket 1.3's to replace and the city field ticket 1.4's; neither is
 * touched by 1.1.
 */
export default function ProfileSetupModal({ onClose, onProfileCreated }: Props) {
  const session = useSession();
  const { signedIn, signOut } = session;

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const regMonthRef = useRef<HTMLInputElement>(null);
  const regYearRef = useRef<HTMLInputElement>(null);

  const [regForm, setRegForm] = useState({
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
    referralCode: "",
  });
  const [regErrors, setRegErrors] = useState({
    firstName: "",
    lastName: "",
    day: "",
    month: "",
    year: "",
    gender: "",
    occupation: "",
    city: "",
  });

  const { cityInput, citySuggestions, cityDropdownOpen, setCityDropdownOpen, regLocation, cityInputRef, handleCityInput, handleCitySelect } =
    useCityAutocomplete("registerDetails");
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

  /** Saved: the person counts as signed in from now, and the step closes. */
  function finishSignIn() {
    if (session.user) signedIn(session.user);
    onClose();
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
        // No subToEmail: the server reads the choice back from the cookie the verify step set.
        // Left out when empty: the spec types it as a string, not null.
        referralCodeUsed: regForm.referralCode.trim() || undefined,
      };

      const res = await authApi.saveProfile(profile);
      if (res.status === 401) {
        // The session cookie is gone: there is no profile to save against it.
        setLoading(false);
        await signOut();
        onClose();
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

  function RegisterDetailsScreen() {
    return (
      <div className="p-6 pb-8">
        <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-fg/20 sm:hidden" />
        <div className="mb-6 flex items-center gap-3">
          <div className="flex-1">
            <h2 className="text-lg font-bold text-fg">About you</h2>
            <p className="text-xs text-fg-faint">Almost done — just a few details</p>
          </div>
          {/* The only way out other than saving: there is no usable app without a profile. */}
          <button
            onClick={() => { void signOut(); onClose(); }}
            className="text-xs text-fg-faint hover:text-fg transition-colors"
          >
            Log out
          </button>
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
                className={inputCls + (regLocation ? " ring-1 ring-emerald-500/50" : "")}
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


          {/* The email-updates choice is made once, on the Register screen, and the server reads it
              back from its own cookie — never from this form. iOS has no such control here either
              (`RegistrationRefferalCodeView.swift:147`). */}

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
    <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-scrim/70 backdrop-blur-sm" />
      <div
        className="relative z-10 w-full max-w-sm overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-hairline shadow-2xl max-h-[90vh] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-fg-ghost [&::-webkit-scrollbar-thumb:hover]:bg-fg-faint"
        onClick={(e) => e.stopPropagation()}
      >
        {RegisterDetailsScreen()}
      </div>
    </div>,
    document.body
  );
}
