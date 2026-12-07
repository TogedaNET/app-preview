// The email, name and date checks the sign-in pages and the About-you step run before they submit.
// Pure: safe in tests.
//
// The password rules used to live here too, with a character class that was not iOS's. Ticket 1.1
// moved them down to `src/lib/validation/password.ts`, where the routes' zod schemas can share one
// copy, and corrected the class (SPEC rule 16).

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function containsOnlyLetters(s: string): boolean {
  return /^[\p{L}\s]+$/u.test(s);
}

export function isValidName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 3 && containsOnlyLetters(trimmed);
}

export function validDate(day: string, month: string, year: string): boolean {
  const d = parseInt(day, 10);
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (isNaN(d) || isNaN(m) || isNaN(y)) return false;
  const date = new Date(y, m - 1, d);
  return (
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d
  );
}

export function hasAge18(day: string, month: string, year: string): boolean {
  const d = parseInt(day, 10);
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  const birth = new Date(y, m - 1, d);
  const now = new Date();
  const age18 = new Date(birth.getFullYear() + 18, birth.getMonth(), birth.getDate());
  return now >= age18;
}

export function validAge(day: string, month: string, year: string): boolean {
  const y = parseInt(year, 10);
  const currentYear = new Date().getFullYear();
  return y >= currentYear - 120;
}
