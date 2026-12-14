// Strict Startup Loader for School Global Constants, Config Files and Environment.

import { isAbsolute, resolve } from "node:path";
import type { SchoolRules } from "../school/school.ts";
import {
  assertExistingFile,
  readIntegerField,
  readOptionalEnvInteger,
  readOptionalEnvString,
  readRequiredEnvString,
  readStrictJsonObject,
  readStringField,
  rejectUndeclaredEnvPrefix,
} from "./settings.ts";
import type { EnvMap } from "./settings.ts";

const MIN_PORT = 1;
const MAX_PORT = 65535;
const MIN_TOKEN_LIFE = 1;
const MAX_TOKEN_LIFE = 86400;
const MIN_AGE_CONSTANT = 1;
const MAX_AGE_CONSTANT = 150;
const MEMORY_DATABASE = ":memory:";

const ALLOWED_ENVIRONMENTS = new Set(["development", "production"]);
const CONSTANT_KEYS = new Set(["minimumAgeYears"]);
const CONFIG_KEYS = new Set([
  "port",
  "databasePath",
  "registryPath",
  "tokenLifeSeconds",
  "serverAdapter",
]);
const DECLARED_SCHOOL_ENV = new Set([
  "SCHOOL_PORT",
  "SCHOOL_DATABASE_PATH",
  "SCHOOL_REGISTRY_PATH",
  "SCHOOL_TOKEN_LIFE_SECONDS",
]);

export interface SchoolSettings {
  readonly appEnv: string;
  readonly port: number;
  readonly databasePath: string;
  readonly registryPath: string;
  readonly tokenLifeSeconds: number;
  readonly serverAdapter: string;
  readonly tokenSecret: string;
  readonly rules: SchoolRules;
}

export interface LoadSchoolOptions {
  readonly dataRoot: string;
  readonly workingDir: string;
  readonly env: EnvMap;
  readonly allowedAdapters: readonly string[];
}

interface PartialConfig {
  port?: number | undefined;
  databasePath?: string | undefined;
  registryPath?: string | undefined;
  tokenLifeSeconds?: number | undefined;
  serverAdapter?: string | undefined;
}

// Loads Global Constants from constants/school.json with no Environment Override.
export function loadSchoolConstants(dataRoot: string): SchoolRules {
  const filePath = resolve(dataRoot, "constants", "school.json");
  const obj = readStrictJsonObject(filePath, CONSTANT_KEYS);
  const minimumAgeYears = readIntegerField(
    obj,
    "minimumAgeYears",
    filePath,
    MIN_AGE_CONSTANT,
    MAX_AGE_CONSTANT,
  );
  if (minimumAgeYears === undefined) {
    throw new Error(`missing required key "minimumAgeYears" in ${filePath}`);
  }
  return { minimumAgeYears };
}

function readConfigLayer(filePath: string): PartialConfig {
  const obj = readStrictJsonObject(filePath, CONFIG_KEYS);
  return {
    port: readIntegerField(obj, "port", filePath, MIN_PORT, MAX_PORT),
    databasePath: readStringField(obj, "databasePath", filePath),
    registryPath: readStringField(obj, "registryPath", filePath),
    tokenLifeSeconds: readIntegerField(obj, "tokenLifeSeconds", filePath, MIN_TOKEN_LIFE, MAX_TOKEN_LIFE),
    serverAdapter: readStringField(obj, "serverAdapter", filePath),
  };
}

function mergeDefined(base: PartialConfig, override: PartialConfig): PartialConfig {
  return {
    port: override.port ?? base.port,
    databasePath: override.databasePath ?? base.databasePath,
    registryPath: override.registryPath ?? base.registryPath,
    tokenLifeSeconds: override.tokenLifeSeconds ?? base.tokenLifeSeconds,
    serverAdapter: override.serverAdapter ?? base.serverAdapter,
  };
}

function resolveDatabasePath(rawPath: string, workingDir: string): string {
  if (rawPath === MEMORY_DATABASE || isAbsolute(rawPath)) {
    return rawPath;
  }
  return resolve(workingDir, rawPath);
}

function resolveRegistryPath(rawPath: string, dataRoot: string): string {
  return isAbsolute(rawPath) ? rawPath : resolve(dataRoot, rawPath);
}

// Validates Constants, Defaults, Environment File, Variables and Secrets before Startup.
export function loadSchoolSettings(options: LoadSchoolOptions): SchoolSettings {
  rejectUndeclaredEnvPrefix(options.env, "SCHOOL_", DECLARED_SCHOOL_ENV);

  const appEnv = readRequiredEnvString(options.env, "APP_ENV");
  if (!ALLOWED_ENVIRONMENTS.has(appEnv)) {
    throw new Error(`APP_ENV must be "development" or "production", got "${appEnv}"`);
  }

  const rules = loadSchoolConstants(options.dataRoot);
  const defaultsPath = resolve(options.dataRoot, "config", "school.defaults.json");
  const envFilePath = resolve(options.dataRoot, "config", `school.${appEnv}.json`);

  let merged = mergeDefined(readConfigLayer(defaultsPath), readConfigLayer(envFilePath));
  merged = mergeDefined(merged, {
    port: readOptionalEnvInteger(options.env, "SCHOOL_PORT", MIN_PORT, MAX_PORT),
    databasePath: readOptionalEnvString(options.env, "SCHOOL_DATABASE_PATH"),
    registryPath: readOptionalEnvString(options.env, "SCHOOL_REGISTRY_PATH"),
    tokenLifeSeconds: readOptionalEnvInteger(
      options.env,
      "SCHOOL_TOKEN_LIFE_SECONDS",
      MIN_TOKEN_LIFE,
      MAX_TOKEN_LIFE,
    ),
    serverAdapter: readOptionalEnvString(options.env, "SERVER"),
  });

  const tokenSecret = readRequiredEnvString(options.env, "TOKEN_SECRET");
  return finalizeSettings(appEnv, merged, tokenSecret, rules, options);
}

function finalizeSettings(
  appEnv: string,
  merged: PartialConfig,
  tokenSecret: string,
  rules: SchoolRules,
  options: LoadSchoolOptions,
): SchoolSettings {
  if (merged.port === undefined) throw new Error("missing required configuration: port");
  if (merged.databasePath === undefined) throw new Error("missing required configuration: databasePath");
  if (merged.registryPath === undefined) throw new Error("missing required configuration: registryPath");
  if (merged.tokenLifeSeconds === undefined) throw new Error("missing required configuration: tokenLifeSeconds");
  if (merged.serverAdapter === undefined) throw new Error("missing required configuration: serverAdapter");

  if (!options.allowedAdapters.includes(merged.serverAdapter)) {
    throw new Error(
      `unsupported server adapter "${merged.serverAdapter}"; expected one of: ${options.allowedAdapters.join(", ")}`,
    );
  }

  const registryPath = resolveRegistryPath(merged.registryPath, options.dataRoot);
  assertExistingFile(registryPath, "registry");

  return {
    appEnv,
    port: merged.port,
    databasePath: resolveDatabasePath(merged.databasePath, options.workingDir),
    registryPath,
    tokenLifeSeconds: merged.tokenLifeSeconds,
    serverAdapter: merged.serverAdapter,
    tokenSecret,
    rules,
  };
}
