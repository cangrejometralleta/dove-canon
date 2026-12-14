// Strict Request Reading: Path Identities, JSON Bodies and Pagination Windows.

import { isInt64, isJsonObject, parseJsonValue } from "../codec/json.ts";
import type { JsonObject } from "../codec/json.ts";
import { errBodyBroken, errPageInvalid, errPathBroken } from "../faults/faults.ts";
import { DEFAULT_PAGE, DEFAULT_PAGE_SIZE } from "../school/school.ts";
import type { Page } from "../school/school.ts";
import { MAX_BODY_BYTES } from "../transport/transport.ts";
import type { Request } from "../transport/transport.ts";
import type { CourseBody, StudentBody } from "../wire/wire.ts";

const DIGITS_ONLY = /^[0-9]+$/;
const STUDENT_KEYS = ["rut", "name", "age", "courseId"] as const;
const COURSE_KEYS = ["code", "name"] as const;

// Reads a Positive Whole Path Identity; numbers beyond 64-bit pass to the Store.
export function readPathNumber(request: Request, name = "id"): bigint {
  const raw = request.params[name];
  if (raw === undefined || !DIGITS_ONLY.test(raw)) {
    throw errPathBroken;
  }
  const value = BigInt(raw);
  if (value < 1n) {
    throw errPathBroken;
  }
  return value;
}

// Parses one UTF-8 JSON Object within the Body Cap and Checks Exact Keys.
function readExactBodyObject(request: Request, allowedKeys: readonly string[]): JsonObject {
  if (request.bodyTooLarge || request.body.byteLength > MAX_BODY_BYTES || request.body.byteLength === 0) {
    throw errBodyBroken;
  }
  let parsed;
  try {
    parsed = parseJsonValue(request.body);
  } catch {
    throw errBodyBroken;
  }
  if (!isJsonObject(parsed)) {
    throw errBodyBroken;
  }

  const keys = Object.keys(parsed);
  if (keys.length !== allowedKeys.length) {
    throw errBodyBroken;
  }
  for (const key of allowedKeys) {
    if (!Object.prototype.hasOwnProperty.call(parsed, key)) {
      throw errBodyBroken;
    }
  }
  return parsed;
}

export function readStudentBody(request: Request): StudentBody {
  const obj = readExactBodyObject(request, STUDENT_KEYS);
  const rut = obj["rut"];
  const name = obj["name"];
  const age = obj["age"];
  const courseId = obj["courseId"];

  if (typeof rut !== "string" || typeof name !== "string" || !isInt64(age) || !isInt64(courseId)) {
    throw errBodyBroken;
  }
  return { rut, name, age, courseId };
}

export function readCourseBody(request: Request): CourseBody {
  const obj = readExactBodyObject(request, COURSE_KEYS);
  const code = obj["code"];
  const name = obj["name"];

  if (typeof code !== "string" || typeof name !== "string") {
    throw errBodyBroken;
  }
  return { code, name };
}

function decodeQueryPart(raw: string): string {
  try {
    return decodeURIComponent(raw.replaceAll("+", " "));
  } catch {
    throw errPageInvalid;
  }
}

// Parses a Raw Query String keeping the First Value for Repeated Keys.
function readFirstQueryValues(rawQuery: string): Map<string, string> {
  const values = new Map<string, string>();
  if (rawQuery.length === 0) {
    return values;
  }

  for (const pair of rawQuery.split("&")) {
    if (pair.length === 0) {
      continue;
    }
    const equals = pair.indexOf("=");
    const rawKey = equals === -1 ? pair : pair.slice(0, equals);
    const rawValue = equals === -1 ? "" : pair.slice(equals + 1);
    const key = decodeQueryPart(rawKey);
    const value = decodeQueryPart(rawValue);
    if (!values.has(key)) {
      values.set(key, value);
    }
  }
  return values;
}

function parseWholeNumber(raw: string): bigint {
  if (!DIGITS_ONLY.test(raw)) {
    throw errPageInvalid;
  }
  return BigInt(raw);
}

// Reads Optional Pagination Query Parameters, defaulting the Omitted Half.
export function readPageRequest(request: Request): Page {
  const query = readFirstQueryValues(request.rawQuery);
  const rawPage = query.get("page");
  const rawSize = query.get("size");

  if (rawPage === undefined && rawSize === undefined) {
    return { windowed: false, page: DEFAULT_PAGE, size: 0n };
  }

  const page = rawPage === undefined ? DEFAULT_PAGE : parseWholeNumber(rawPage);
  const size = rawSize === undefined ? DEFAULT_PAGE_SIZE : parseWholeNumber(rawSize);
  if (size < 1n) {
    throw errPageInvalid;
  }
  return { windowed: true, page, size };
}
