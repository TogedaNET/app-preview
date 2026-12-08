// What the auth routes accept. The request types in ../types/auth.ts come from these.
import { z } from "zod";
import type { Schemas } from "~/lib/api/types";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const verifySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).optional(),
  code: z.string().length(6),
});

export const resendSchema = z.object({
  email: z.string().email(),
});

export const googleAuthSchema = z.object({
  code: z.string().min(1, "Missing authorization code"),
});

// Its output is the addBasicInfo body, so it must satisfy the spec's UserDto.
export const profileSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  gender: z.enum(["MALE", "FEMALE"]),
  // The spec says date-time, but AuthModal sends YYYY-MM-DD and the backend accepts it.
  birthDate: z.string().min(1),
  visibleGender: z.boolean(),
  occupation: z.string(),
  phoneNumber: z.string(),
  profilePhotos: z.array(z.string()),
  subToEmail: z.boolean(),
  // The spec types this as a string: leave it out when empty rather than sending null.
  referralCodeUsed: z
    .string()
    .optional()
    .transform((code) => (code === "" ? undefined : code)),
  location: z.object({
    name: z.string(),
    // A city has no street address: iOS sends `address: returnedPlace.street`, which is nil for a
    // city (RegistrationViewModel.swift:35-42). The spec marks the field optional too.
    address: z.string().optional(),
    city: z.string(),
    state: z.string(),
    country: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  }),
  interests: z.array(
    z.object({
      name: z.string(),
      icon: z.string(),
      category: z.string(),
    }),
  ),
}) satisfies z.ZodType<Schemas["UserDto"], z.ZodTypeDef, unknown>;
