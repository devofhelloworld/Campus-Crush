import { MINIMUM_AGE_YEARS } from '@campus-crush/shared';

/** Parses a YYYY-MM-DD date string strictly into a UTC Date at 00:00:00Z, or returns null. */
export function parseIsoDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Computes completed years of age in UTC relative to `referenceDate`. */
export function calculateAgeYears(dob: Date, referenceDate: Date = new Date()): number {
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  const dayDiff = referenceDate.getUTCDate() - dob.getUTCDate();
  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1;
  }
  return age;
}

export function isAtLeastMinimumAge(
  dob: Date,
  minimumYears: number = MINIMUM_AGE_YEARS,
  referenceDate: Date = new Date()
): boolean {
  if (dob.getTime() > referenceDate.getTime()) return false;
  return calculateAgeYears(dob, referenceDate) >= minimumYears;
}
