import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAgeTooLowFault,
  errCodeEmpty,
  errCourseUnknown,
  errNameEmpty,
  errRegistryUnavailable,
  errRutInvalid,
  errRutTaken,
  errRutUnregistered,
  errStudentUnknown,
} from "../school/school.ts";
import {
  Fault,
  FaultKinds,
  createFault,
  errBodyBroken,
  errPageInvalid,
  errPathBroken,
  errRouteUnknown,
  errTokenInvalid,
  isFault,
} from "./faults.ts";

describe("Controlled faults", () => {
  it("eachOfTheFourteenFaultsDeclaresItsExactKindAndReason", () => {
    const expected: ReadonlyArray<readonly [Fault, string, string]> = [
      [errNameEmpty, "invalid", "name is Empty"],
      [errCodeEmpty, "invalid", "code is Empty"],
      [errRutInvalid, "invalid", "rut Fails its Check Digit"],
      [buildAgeTooLowFault(18), "invalid", "age Must be 18 or more"],
      [errPageInvalid, "invalid", "page or size is not valid"],
      [errBodyBroken, "invalid", "body is not valid JSON"],
      [errPathBroken, "invalid", "path Holds no valid Identity"],
      [errTokenInvalid, "unauthorized", "token is Invalid or Expired"],
      [errStudentUnknown, "not_found", "student not Found"],
      [errCourseUnknown, "not_found", "course not Found"],
      [errRouteUnknown, "not_found", "route not Found"],
      [errRutTaken, "conflict", "rut is already Registered"],
      [errRutUnregistered, "unprocessable", "rut is not in the Registry"],
      [errRegistryUnavailable, "unavailable", "registry cannot Answer now"],
    ];

    for (const [fault, kind, reason] of expected) {
      assert.equal(isFault(fault), true);
      assert.equal(fault.kind, kind);
      assert.equal(fault.message, reason);
    }
  });

  it("isFaultDistinguishesControlledFaultsFromPlainErrors", () => {
    assert.equal(isFault(createFault(FaultKinds.Invalid, "sample")), true);
    assert.equal(isFault(new Error("database driver exploded")), false);
    assert.equal(isFault("plain string"), false);
    assert.equal(isFault(null), false);
  });
});
