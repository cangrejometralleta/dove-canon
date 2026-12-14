import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FaultKinds, isFault } from "../faults/faults.ts";
import {
  MAX_INT64,
  asCourseId,
  asRut,
  asStudentId,
  checkCourseRecord,
  checkStudentRecord,
  compareTextBinary,
  errCodeEmpty,
  errNameEmpty,
  errRutInvalid,
  isPageBeyondRange,
  isRutValid,
  normalizeRut,
  windowItems,
} from "./school.ts";
import type { Course, SchoolRules, Student } from "./school.ts";

const DEFAULT_RULES: SchoolRules = { minimumAgeYears: 18 };

function buildStudent(overrides: Partial<Student> = {}): Student {
  return {
    id: asStudentId(1n),
    rut: asRut("11111111-1"),
    name: "Ana",
    age: 20n,
    courseId: asCourseId(1n),
    ...overrides,
  };
}

describe("School domain rules", () => {
  it("rutLooksValidAcceptsEveryRemainderClassAndRejectsBadInputs", () => {
    // Numeric remainders (1..9), remainder 10 -> k/K, remainder 11 -> 0.
    assert.equal(isRutValid("11111111-1"), true);
    assert.equal(isRutValid("12345678-5"), true);
    assert.equal(isRutValid("22222222-2"), true);
    assert.equal(isRutValid("6-k"), true);
    assert.equal(isRutValid("6-K"), true);
    assert.equal(isRutValid("37-K"), true);
    assert.equal(isRutValid("76-0"), true);
    assert.equal(isRutValid("011111111-1"), true);

    assert.equal(isRutValid("11111111-2"), false);
    assert.equal(isRutValid("12345678-k"), false);
    assert.equal(isRutValid("11.111.111-1"), false);
    assert.equal(isRutValid("111111111"), false);
    assert.equal(isRutValid(" 11111111-1"), false);
    assert.equal(isRutValid("11111111-1 "), false);
    assert.equal(isRutValid("-1"), false);
    assert.equal(isRutValid("abc-1"), false);
  });

  it("normalizeRutLowercasesDigitAndPreservesLeadingZeros", () => {
    assert.equal(normalizeRut("6-K"), "6-k");
    assert.equal(normalizeRut("011111111-1"), "011111111-1");
    assert.notEqual(normalizeRut("011111111-1"), normalizeRut("11111111-1"));
    assert.throws(() => normalizeRut("6-9"), errRutInvalid);
  });

  it("checkStudentRecordGuardsEachRuleInSpecOrder", () => {
    // All broken at once -> Name fails first.
    assert.throws(
      () => checkStudentRecord(buildStudent({ name: "   \t ", rut: asRut("bad"), age: 10n }), DEFAULT_RULES),
      errNameEmpty,
    );

    // Valid name, bad RUT and low age -> RUT fails before Age.
    assert.throws(
      () => checkStudentRecord(buildStudent({ name: "Ana", rut: asRut("11111111-9"), age: 10n }), DEFAULT_RULES),
      errRutInvalid,
    );

    // Valid name and RUT, age below floor -> Age fails spelling the constant.
    assert.throws(
      () => checkStudentRecord(buildStudent({ age: 17n }), DEFAULT_RULES),
      (error: unknown) => {
        assert.ok(isFault(error));
        assert.equal(error.kind, FaultKinds.Invalid);
        assert.equal(error.message, "age Must be 18 or more");
        return true;
      },
    );

    // Custom floor spells the custom constant.
    assert.throws(
      () => checkStudentRecord(buildStudent({ age: 20n }), { minimumAgeYears: 21 }),
      (error: unknown) => {
        assert.ok(isFault(error));
        assert.equal(error.message, "age Must be 21 or more");
        return true;
      },
    );

    // Valid student keeps untrimmed name and lowercases RUT.
    const checked = checkStudentRecord(
      buildStudent({ name: "  Ana Maria  ", rut: asRut("6-K"), age: 18n }),
      DEFAULT_RULES,
    );
    assert.equal(checked.name, "  Ana Maria  ");
    assert.equal(checked.rut, "6-k");
  });

  it("checkCourseRecordGuardsEachRuleInSpecOrder", () => {
    const emptyBoth: Course = { id: asCourseId(0n), code: "  ", name: "  " };
    assert.throws(() => checkCourseRecord(emptyBoth), errCodeEmpty);

    const emptyName: Course = { id: asCourseId(0n), code: "CS101", name: "\t\n" };
    assert.throws(() => checkCourseRecord(emptyName), errNameEmpty);

    const valid: Course = { id: asCourseId(1n), code: " CS101 ", name: " Intro " };
    const checked = checkCourseRecord(valid);
    assert.equal(checked.code, " CS101 ");
    assert.equal(checked.name, " Intro ");
  });

  it("compareTextBinaryAndWindowItemsFollowSpecOrderingAndBounds", () => {
    assert.ok(compareTextBinary("B", "a") < 0);
    assert.equal(compareTextBinary("Ana", "Ana"), 0);

    const items = ["a", "b", "c", "d", "e"];
    assert.deepEqual(windowItems(items, { windowed: false, page: 0n, size: 0n }), items);
    assert.deepEqual(windowItems(items, { windowed: true, page: 1n, size: 2n }), ["c", "d"]);
    assert.deepEqual(windowItems(items, { windowed: true, page: MAX_INT64 + 1n, size: 1n }), []);
    assert.deepEqual(windowItems(items, { windowed: true, page: 0n, size: MAX_INT64 + 1n }), []);
    assert.equal(isPageBeyondRange({ windowed: true, page: MAX_INT64, size: 2n }), true);
  });
});
