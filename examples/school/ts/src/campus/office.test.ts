import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { asCourseId, asRut, asStudentId } from "../school/school.ts";
import { openCampusOffice } from "./office.ts";

const SHIPPED_REGISTRY = resolve(import.meta.dirname, "..", "..", "..", "config", "registry.json");

function withTempDir(run: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "school-campus-"));
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("Campus office adapter", () => {
  it("opensTheShippedRegistryAndConfirmsRutsInLowercaseWithoutMergingLeadingZeros", async () => {
    const lines: string[] = [];
    const office = openCampusOffice(SHIPPED_REGISTRY, (line) => lines.push(line));

    assert.equal(await office.confirmRut(asRut("11111111-1")), true);
    assert.equal(await office.confirmRut(asRut("12345678-5")), true);
    assert.equal(await office.confirmRut(asRut("22222222-2")), true);
    assert.equal(await office.confirmRut(asRut("011111111-1")), false);
    assert.equal(await office.confirmRut(asRut("6-k")), false);

    await office.announceEnrollment({
      id: asStudentId(42n),
      rut: asRut("11111111-1"),
      name: "Secret Student Name",
      age: 20n,
      courseId: asCourseId(1n),
    });

    assert.deepEqual(lines, ["student 42 is enrolled"]);
    assert.equal(lines[0]!.includes("11111111-1"), false);
    assert.equal(lines[0]!.includes("Secret"), false);
  });

  it("allowsAnEmptyArrayDuplicatesAndUppercaseK", async () => {
    await new Promise<void>((resolveTest, rejectTest) => {
      withTempDir((dir) => {
        const emptyPath = join(dir, "empty.json");
        writeFileSync(emptyPath, "[]");
        const emptyOffice = openCampusOffice(emptyPath);

        const dupPath = join(dir, "dups.json");
        writeFileSync(dupPath, `["6-K","6-k","11111111-1"]`);
        const dupOffice = openCampusOffice(dupPath);

        Promise.all([
          emptyOffice.confirmRut(asRut("11111111-1")),
          dupOffice.confirmRut(asRut("6-k")),
          dupOffice.confirmRut(asRut("6-K")),
        ])
          .then(([inEmpty, lowerK, upperK]) => {
            assert.equal(inEmpty, false);
            assert.equal(lowerK, true);
            assert.equal(upperK, true);
            resolveTest();
          })
          .catch(rejectTest);
      });
    });
  });

  it("openOfficeStopsOnWhatItCannotTrust", () => {
    withTempDir((dir) => {
      assert.throws(() => openCampusOffice(join(dir, "missing.json")));

      const cases: ReadonlyArray<readonly [string, string]> = [
        ["empty.json", ""],
        ["object.json", `{}`],
        ["trailing.json", `["11111111-1"] []`],
        ["bad-rut.json", `["11111111-9"]`],
        ["non-string.json", `[123]`],
      ];

      for (const [name, content] of cases) {
        const filePath = join(dir, name);
        writeFileSync(filePath, content);
        assert.throws(() => openCampusOffice(filePath), `expected ${name} to fail startup`);
      }
    });
  });
});
