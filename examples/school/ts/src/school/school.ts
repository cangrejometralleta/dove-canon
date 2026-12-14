// The Core: Business Truth, Branded Values, Record Checks and Business Faults.

import { FaultKinds, createFault } from "../faults/faults.ts";
import type { Fault } from "../faults/faults.ts";

declare const studentIdBrand: unique symbol;
declare const courseIdBrand: unique symbol;
declare const rutBrand: unique symbol;

export type StudentId = bigint & { readonly [studentIdBrand]: "StudentId" };
export type CourseId = bigint & { readonly [courseIdBrand]: "CourseId" };
export type Rut = string & { readonly [rutBrand]: "Rut" };

export interface Student {
  readonly id: StudentId;
  readonly rut: Rut;
  readonly name: string;
  readonly age: bigint;
  readonly courseId: CourseId;
}

export interface Course {
  readonly id: CourseId;
  readonly code: string;
  readonly name: string;
}

export interface Page {
  readonly windowed: boolean;
  readonly page: bigint;
  readonly size: bigint;
}

export interface SchoolRules {
  readonly minimumAgeYears: number;
}

export const DEFAULT_PAGE = 0n;
export const DEFAULT_PAGE_SIZE = 10n;
export const MIN_INT64 = -9223372036854775808n;
export const MAX_INT64 = 9223372036854775807n;

const RUT_PATTERN = /^[0-9]+-[0-9kK]$/;
const RUT_MIN_WEIGHT = 2;
const RUT_MAX_WEIGHT = 7;
const RUT_MODULUS = 11;
const RUT_REMAINDER_TEN = 10;

export const errNameEmpty = createFault(FaultKinds.Invalid, "name is Empty");
export const errCodeEmpty = createFault(FaultKinds.Invalid, "code is Empty");
export const errRutInvalid = createFault(FaultKinds.Invalid, "rut Fails its Check Digit");
export const errStudentUnknown = createFault(FaultKinds.NotFound, "student not Found");
export const errCourseUnknown = createFault(FaultKinds.NotFound, "course not Found");
export const errRutTaken = createFault(FaultKinds.Conflict, "rut is already Registered");
export const errRutUnregistered = createFault(FaultKinds.Unprocessable, "rut is not in the Registry");
export const errRegistryUnavailable = createFault(FaultKinds.Unavailable, "registry cannot Answer now");

export function buildAgeTooLowFault(minimumAgeYears: number): Fault {
  return createFault(FaultKinds.Invalid, `age Must be ${minimumAgeYears} or more`);
}

export function asStudentId(value: bigint): StudentId {
  return value as StudentId;
}

export function asCourseId(value: bigint): CourseId {
  return value as CourseId;
}

export function asRut(value: string): Rut {
  return value as Rut;
}

// Computes the Expected Modulo-11 Check Digit for the Numeric Body of a RUT.
function computeRutDigit(digits: string): string {
  let sum = 0;
  let weight = RUT_MIN_WEIGHT;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    const digit = digits.charCodeAt(index) - 0x30;
    sum += digit * weight;
    weight = weight === RUT_MAX_WEIGHT ? RUT_MIN_WEIGHT : weight + 1;
  }

  const remainder = RUT_MODULUS - (sum % RUT_MODULUS);
  if (remainder === RUT_MODULUS) return "0";
  if (remainder === RUT_REMAINDER_TEN) return "k";
  return String(remainder);
}

// Verifies Shape and Modulo-11 Check Digit without Trimming or Merging Leading Zeros.
export function isRutValid(raw: string): boolean {
  if (!RUT_PATTERN.test(raw)) {
    return false;
  }
  const dash = raw.indexOf("-");
  const digits = raw.slice(0, dash);
  const check = raw.slice(dash + 1).toLowerCase();
  return computeRutDigit(digits) === check;
}

// Validates and Normalizes a RUT to Lowercase while Preserving Leading Zeros.
export function normalizeRut(raw: string): Rut {
  if (!isRutValid(raw)) {
    throw errRutInvalid;
  }
  return asRut(raw.toLowerCase());
}

function isBlank(text: string): boolean {
  return text.trim().length === 0;
}

// Checks a Student in Spec Order: Name, then RUT, then Age; preserves untrimmed Name.
export function checkStudentRecord(student: Student, rules: SchoolRules): Student {
  if (isBlank(student.name)) {
    throw errNameEmpty;
  }
  const normalizedRut = normalizeRut(student.rut);
  if (student.age < BigInt(rules.minimumAgeYears)) {
    throw buildAgeTooLowFault(rules.minimumAgeYears);
  }
  return {
    ...student,
    rut: normalizedRut,
  };
}

// Checks a Course in Spec Order: Code, then Name; preserves untrimmed Text.
export function checkCourseRecord(course: Course): Course {
  if (isBlank(course.code)) {
    throw errCodeEmpty;
  }
  if (isBlank(course.name)) {
    throw errNameEmpty;
  }
  return course;
}

// Reports whether a Page Window sits past the Signed 64-bit Range.
export function isPageBeyondRange(page: Page): boolean {
  if (!page.windowed) {
    return false;
  }
  if (page.page > MAX_INT64 || page.size > MAX_INT64) {
    return true;
  }
  return page.page * page.size > MAX_INT64;
}

// Compares two Strings in Unicode Code-Point (UTF-8 Binary) Order.
export function compareTextBinary(left: string, right: string): number {
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const a = left.codePointAt(i)!;
    const b = right.codePointAt(j)!;
    if (a !== b) {
      return a < b ? -1 : 1;
    }
    i += a > 0xffff ? 2 : 1;
    j += b > 0xffff ? 2 : 1;
  }
  if (i < left.length) return 1;
  if (j < right.length) return -1;
  return 0;
}

// Applies a Page Window to an already Ordered List of Items.
export function windowItems<T>(items: readonly T[], page: Page): T[] {
  if (!page.windowed) {
    return [...items];
  }
  if (isPageBeyondRange(page)) {
    return [];
  }
  const offset = page.page * page.size;
  if (offset >= BigInt(items.length)) {
    return [];
  }
  const start = Number(offset);
  const endBig = offset + page.size;
  const end = endBig > BigInt(items.length) ? items.length : Number(endBig);
  return items.slice(start, end);
}
