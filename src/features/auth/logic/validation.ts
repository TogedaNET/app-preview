// The sign-up and profile form checks the auth modal runs before it submits. Pure: safe in tests.

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function passwordChecks(pw: string) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    number: /[0-9]/.test(pw),
    special: /[\^$*.[\]{}()?\-"!@#%&/\\,><':;|_~+=]/.test(pw),
    noSpace: !/\s/.test(pw),
  };
}

export function isValidPassword(pw: string): boolean {
  return Object.values(passwordChecks(pw)).every(Boolean);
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
