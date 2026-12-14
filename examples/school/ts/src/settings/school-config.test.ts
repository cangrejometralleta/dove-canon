import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { loadSchoolSettings } from "./school-config.ts";

const SHIPPED_DATA_ROOT = resolve(import.meta.dirname, "..", "..", "..");
const ADAPTERS = ["stdlib", "express"] as const;

function withTempRoot(run: (root: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "school-settings-"));
  mkdirSync(join(dir, "constants"), { recursive: true });
  mkdirSync(join(dir, "config"), { recursive: true });
  writeFileSync(join(dir, "constants", "school.json"), `{"minimumAgeYears":18}`);
  writeFileSync(
    join(dir, "config", "school.defaults.json"),
    `{"port":8080,"registryPath":"config/registry.json","tokenLifeSeconds":600,"serverAdapter":"stdlib"}`,
  );
  writeFileSync(join(dir, "config", "school.development.json"), `{"databasePath":"school.db"}`);
  writeFileSync(join(dir, "config", "school.production.json"), `{"databasePath":"school.production.db"}`);
  writeFileSync(join(dir, "config", "registry.json"), `["11111111-1"]`);
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("School startup settings loader", () => {
  it("loadsShippedConstantsAndEnvironmentFilesWithEnvOverrides", () => {
    const workingDir = resolve(SHIPPED_DATA_ROOT, "ts");

    const dev = loadSchoolSettings({
      dataRoot: SHIPPED_DATA_ROOT,
      workingDir,
      env: {
        APP_ENV: "development",
        TOKEN_SECRET: "dev-secret",
        UNRELATED_ENV: "ignored",
      },
      allowedAdapters: ADAPTERS,
    });
    assert.equal(dev.port, 8080);
    assert.equal(dev.tokenLifeSeconds, 600);
    assert.equal(dev.serverAdapter, "stdlib");
    assert.equal(dev.rules.minimumAgeYears, 18);
    assert.equal(dev.databasePath, resolve(workingDir, "school.db"));
    assert.equal(dev.registryPath, resolve(SHIPPED_DATA_ROOT, "config/registry.json"));

    const prod = loadSchoolSettings({
      dataRoot: SHIPPED_DATA_ROOT,
      workingDir,
      env: {
        APP_ENV: "production",
        TOKEN_SECRET: "prod-secret",
        SCHOOL_PORT: "9090",
        SCHOOL_TOKEN_LIFE_SECONDS: "120",
        SERVER: "express",
      },
      allowedAdapters: ADAPTERS,
    });
    assert.equal(prod.port, 9090);
    assert.equal(prod.tokenLifeSeconds, 120);
    assert.equal(prod.serverAdapter, "express");
    assert.equal(prod.databasePath, resolve(workingDir, "school.production.db"));
  });

  it("configRejectsInvalidInputsUndeclaredSchoolVarsAndBrokenFiles", () => {
    withTempRoot((root) => {
      const baseEnv = { APP_ENV: "development", TOKEN_SECRET: "secret" };

      const badEnvs: ReadonlyArray<readonly [string, Record<string, string | undefined>]> = [
        ["missing APP_ENV", { TOKEN_SECRET: "secret" }],
        ["unknown APP_ENV", { ...baseEnv, APP_ENV: "staging" }],
        ["empty APP_ENV", { ...baseEnv, APP_ENV: "" }],
        ["missing TOKEN_SECRET", { APP_ENV: "development" }],
        ["empty TOKEN_SECRET", { ...baseEnv, TOKEN_SECRET: "" }],
        ["set-and-empty SCHOOL_PORT", { ...baseEnv, SCHOOL_PORT: "" }],
        ["set-and-empty SCHOOL_DATABASE_PATH", { ...baseEnv, SCHOOL_DATABASE_PATH: "" }],
        ["set-and-empty SERVER", { ...baseEnv, SERVER: "" }],
        ["plus sign port", { ...baseEnv, SCHOOL_PORT: "+80" }],
        ["leading space port", { ...baseEnv, SCHOOL_PORT: " 80" }],
        ["float port", { ...baseEnv, SCHOOL_PORT: "80.0" }],
        ["zero port", { ...baseEnv, SCHOOL_PORT: "0" }],
        ["port over 65535", { ...baseEnv, SCHOOL_PORT: "65536" }],
        ["token life over 86400", { ...baseEnv, SCHOOL_TOKEN_LIFE_SECONDS: "86401" }],
        ["undeclared SCHOOL_ variable", { ...baseEnv, SCHOOL_MINIMUM_AGE: "21" }],
        ["unsupported adapter", { ...baseEnv, SERVER: "fastify" }],
        ["missing registry path", { ...baseEnv, SCHOOL_REGISTRY_PATH: "config/nope.json" }],
      ];

      for (const [label, env] of badEnvs) {
        assert.throws(
          () => loadSchoolSettings({ dataRoot: root, workingDir: root, env, allowedAdapters: ADAPTERS }),
          `expected failure for ${label}`,
        );
      }

      // Unknown key (such as tokenSecret) in a config file stops startup.
      writeFileSync(
        join(root, "config", "school.development.json"),
        `{"databasePath":"school.db","tokenSecret":"nope"}`,
      );
      assert.throws(() =>
        loadSchoolSettings({ dataRoot: root, workingDir: root, env: baseEnv, allowedAdapters: ADAPTERS }),
      );

      // Null value in defaults stops startup.
      writeFileSync(join(root, "config", "school.development.json"), `{"databasePath":"school.db"}`);
      writeFileSync(
        join(root, "config", "school.defaults.json"),
        `{"port":null,"registryPath":"config/registry.json","tokenLifeSeconds":600,"serverAdapter":"stdlib"}`,
      );
      assert.throws(() =>
        loadSchoolSettings({ dataRoot: root, workingDir: root, env: baseEnv, allowedAdapters: ADAPTERS }),
      );
    });
  });
});
