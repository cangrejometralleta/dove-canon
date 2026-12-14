import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, it } from "node:test";

const ROOT_DIR = resolve(import.meta.dirname, "..");
const SRC_DIR = resolve(ROOT_DIR, "src");

const STATIC_IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
const DYNAMIC_IMPORT_RE = /import\(\s*["']([^"']+)["']\s*\)/g;
const BUFFER_IDENT_RE = /\bBuffer\b/;

function toPosix(filePath: string): string {
  return filePath.replaceAll("\\", "/");
}

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      files.push(full);
    }
  }
  return files;
}

function listAllProductionFiles(): string[] {
  return [resolve(ROOT_DIR, "main.ts"), ...collectSourceFiles(SRC_DIR)];
}

function readImports(filePath: string): string[] {
  const source = readFileSync(filePath, "utf8");
  const imports = new Set<string>();
  for (const match of source.matchAll(STATIC_IMPORT_RE)) {
    if (match[1]) imports.add(match[1]);
  }
  for (const match of source.matchAll(DYNAMIC_IMPORT_RE)) {
    if (match[1]) imports.add(match[1]);
  }
  return [...imports];
}

function isExternalSpec(spec: string): boolean {
  return !spec.startsWith(".") && !spec.startsWith("/");
}

function relFromRoot(filePath: string): string {
  return toPosix(relative(ROOT_DIR, filePath));
}

describe("Architecture boundaries", () => {
  it("packageJsonDeclaresOnlyApprovedProductionVendors", () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT_DIR, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    const deps = Object.keys(pkg.dependencies ?? {}).sort();
    assert.deepEqual(deps, ["better-sqlite3", "drizzle-orm", "express"]);
  });

  it("sharedShapesAndCodecImportNothing", () => {
    const zeroImportFiles = [
      "src/transport/transport.ts",
      "src/wire/wire.ts",
      "src/faults/faults.ts",
      "src/codec/json.ts",
    ];
    for (const rel of zeroImportFiles) {
      const imports = readImports(resolve(ROOT_DIR, rel));
      assert.deepEqual(imports, [], `${rel} must import nothing`);
    }
  });

  it("coreDomainImportsOnlyFaults", () => {
    const coreFile = resolve(ROOT_DIR, "src/school/school.ts");
    const imports = readImports(coreFile);
    assert.deepEqual(imports, ["../faults/faults.ts"]);
  });

  it("everyVendorLivesInItsDeclaredHome", () => {
    for (const file of listAllProductionFiles()) {
      const rel = relFromRoot(file);
      const imports = readImports(file);

      for (const spec of imports) {
        if (spec === "express" || spec.startsWith("express/")) {
          assert.equal(
            rel,
            "src/serving/express/express-server.ts",
            `express may live only in src/serving/express/express-server.ts, found in ${rel}`,
          );
        }
        if (spec === "drizzle-orm" || spec.startsWith("drizzle-orm/") || spec === "better-sqlite3") {
          assert.ok(
            rel.startsWith("src/store/"),
            `ORM and SQLite driver may live only in src/store/, found ${spec} in ${rel}`,
          );
        }
        if (spec === "node:http" || spec === "node:net") {
          assert.ok(
            rel.startsWith("src/serving/"),
            `socket imports may live only in src/serving/, found ${spec} in ${rel}`,
          );
        }
        if (spec === "node:crypto") {
          assert.ok(
            rel.startsWith("src/tokens/"),
            `node:crypto may live only in src/tokens/, found in ${rel}`,
          );
        }
      }
    }
  });

  it("portableCompositionAndCloudAdaptersImportNoNodeOrVendor", () => {
    const portableFiles = [
      "src/compose.ts",
      "src/app/ports.ts",
      "src/app/statuses.ts",
      "src/app/answers.ts",
      "src/app/validation.ts",
      "src/app/service.ts",
      "src/handler/crossings.ts",
      "src/handler/handler.ts",
      "src/serving/dispatch.ts",
      "src/serving/fetch/fetch-handler.ts",
      "src/serving/lambda/lambda-handler.ts",
    ];

    for (const rel of portableFiles) {
      const fullPath = resolve(ROOT_DIR, rel);
      const source = readFileSync(fullPath, "utf8");
      const imports = readImports(fullPath);

      for (const spec of imports) {
        assert.ok(!spec.startsWith("node:"), `${rel} must not import Node built-in "${spec}"`);
        assert.ok(!isExternalSpec(spec), `${rel} must not import vendor "${spec}"`);
      }
      assert.equal(
        BUFFER_IDENT_RE.test(source),
        false,
        `${rel} must not depend on Node global Buffer`,
      );
    }
  });

  it("appAndHandlerNeverImportConcreteAdapters", () => {
    const files = listAllProductionFiles().filter((file) => {
      const rel = relFromRoot(file);
      return rel.startsWith("src/app/") || rel.startsWith("src/handler/");
    });

    for (const file of files) {
      const rel = relFromRoot(file);
      for (const spec of readImports(file)) {
        assert.ok(!spec.includes("/store/"), `${rel} must not import store`);
        assert.ok(!spec.includes("/campus/"), `${rel} must not import campus`);
        assert.ok(!spec.includes("/tokens/"), `${rel} must not import tokens`);
        assert.ok(!spec.includes("/serving/"), `${rel} must not import serving`);
      }
    }
  });

  it("settingsLoaderNamesNoConcreteServerAdapter", () => {
    const settingsFiles = listAllProductionFiles().filter((file) =>
      relFromRoot(file).startsWith("src/settings/"),
    );
    for (const file of settingsFiles) {
      const source = readFileSync(file, "utf8");
      assert.equal(source.includes("stdlib"), false, `${relFromRoot(file)} must not name stdlib`);
      assert.equal(source.includes("express"), false, `${relFromRoot(file)} must not name express`);
    }
  });
});
