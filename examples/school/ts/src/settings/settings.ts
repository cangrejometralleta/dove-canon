// Generic Strict JSON File and Environment Variable Reading for Startup Validation.

import { readFileSync, statSync } from "node:fs";
import { isInt64, isJsonObject, parseJsonValue } from "../codec/json.ts";
import type { JsonObject, JsonValue } from "../codec/json.ts";

const DIGITS_ONLY = /^[0-9]+$/;

export type EnvMap = Readonly<Record<string, string | undefined>>;

// Reads one Strict JSON Object File, Rejecting Missing Files, Unknown Keys and Nulls.
export function readStrictJsonObject(filePath: string, allowedKeys: ReadonlySet<string>): JsonObject {
  let bytes: Buffer;
  try {
    bytes = readFileSync(filePath);
  } catch (error: unknown) {
    throw new Error(`missing required JSON file ${filePath}: ${String(error)}`);
  }

  let parsed: JsonValue;
  try {
    parsed = parseJsonValue(bytes);
  } catch (error: unknown) {
    throw new Error(`invalid JSON in ${filePath}: ${String(error)}`);
  }

  if (!isJsonObject(parsed)) {
    throw new Error(`expected JSON object in ${filePath}`);
  }

  for (const [key, value] of Object.entries(parsed)) {
    if (!allowedKeys.has(key)) {
      throw new Error(`unknown key "${key}" in ${filePath}`);
    }
    if (value === null) {
      throw new Error(`null value for "${key}" in ${filePath}`);
    }
  }
  return parsed;
}

export function readIntegerField(
  obj: JsonObject,
  key: string,
  filePath: string,
  min: number,
  max: number,
): number | undefined {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    return undefined;
  }
  const value = obj[key]!;
  if (!isInt64(value)) {
    throw new Error(`"${key}" in ${filePath} must be an integer`);
  }
  if (value < BigInt(min) || value > BigInt(max)) {
    throw new Error(`"${key}" in ${filePath} must be between ${min} and ${max}`);
  }
  return Number(value);
}

export function readStringField(
  obj: JsonObject,
  key: string,
  filePath: string,
): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    return undefined;
  }
  const value = obj[key]!;
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`"${key}" in ${filePath} must be a non-empty string`);
  }
  return value;
}

export function hasEnvVar(env: EnvMap, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(env, name) && env[name] !== undefined;
}

// Rejects any Undeclared Variable inside the Program's Prefix Namespace.
export function rejectUndeclaredEnvPrefix(
  env: EnvMap,
  prefix: string,
  declared: ReadonlySet<string>,
): void {
  for (const [name, value] of Object.entries(env)) {
    if (value !== undefined && name.startsWith(prefix) && !declared.has(name)) {
      throw new Error(`undeclared environment variable ${name}`);
    }
  }
}

export function readOptionalEnvString(env: EnvMap, name: string): string | undefined {
  if (!hasEnvVar(env, name)) {
    return undefined;
  }
  const value = env[name]!;
  if (value.trim().length === 0) {
    throw new Error(`environment variable ${name} must not be empty`);
  }
  return value;
}

export function readRequiredEnvString(env: EnvMap, name: string): string {
  const value = readOptionalEnvString(env, name);
  if (value === undefined) {
    throw new Error(`missing required environment variable ${name}`);
  }
  return value;
}

export function readOptionalEnvInteger(
  env: EnvMap,
  name: string,
  min: number,
  max: number,
): number | undefined {
  if (!hasEnvVar(env, name)) {
    return undefined;
  }
  const raw = env[name]!;
  if (!DIGITS_ONLY.test(raw)) {
    throw new Error(`environment variable ${name} must be digits only`);
  }
  const parsed = BigInt(raw);
  if (parsed < BigInt(min) || parsed > BigInt(max)) {
    throw new Error(`environment variable ${name} must be between ${min} and ${max}`);
  }
  return Number(parsed);
}

export function assertExistingFile(filePath: string, label: string): void {
  let stats;
  try {
    stats = statSync(filePath);
  } catch {
    throw new Error(`${label} file does not exist: ${filePath}`);
  }
  if (!stats.isFile()) {
    throw new Error(`${label} path is not a regular file: ${filePath}`);
  }
}
