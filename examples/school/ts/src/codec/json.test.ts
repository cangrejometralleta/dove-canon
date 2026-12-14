import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  JsonSyntaxError,
  MAX_INT64,
  MIN_INT64,
  encodeJsonBytes,
  isInt64,
  isJsonObject,
  parseJsonValue,
  stringifyJson,
} from "./json.ts";

describe("Strict JSON codec", () => {
  it("parsesExact64BitBigintsStringsArraysAndNestedObjects", () => {
    const parsed = parseJsonValue(
      `{"id":9223372036854775807,"neg":-9223372036854775808,"ok":true,"none":null,"arr":["a\\n\\u0041"]}`,
    );
    assert.ok(isJsonObject(parsed));
    assert.equal(parsed["id"], MAX_INT64);
    assert.equal(parsed["neg"], MIN_INT64);
    assert.equal(isInt64(parsed["id"]), true);
    assert.equal(isInt64(parsed["neg"]), true);
    assert.equal(parsed["ok"], true);
    assert.equal(parsed["none"], null);
    assert.deepEqual(parsed["arr"], ["a\nA"]);
  });

  it("rejectsInvalidUtf8DuplicateKeysAndTrailingValues", () => {
    const badUtf8 = new Uint8Array([0x7b, 0xff, 0x7d]);
    assert.throws(() => parseJsonValue(badUtf8), JsonSyntaxError);

    assert.throws(() => parseJsonValue(`{"a":1,"a":2}`), JsonSyntaxError);
    assert.throws(() => parseJsonValue(`{"a":1} {"b":2}`), JsonSyntaxError);
    assert.throws(() => parseJsonValue(`{"a":01}`), JsonSyntaxError);
    assert.throws(() => parseJsonValue(`{"a":"\n"}`), JsonSyntaxError);
    assert.throws(() => parseJsonValue(``), JsonSyntaxError);
  });

  it("distinguishesWhole64BitIntegersFromFloatsAndOverflow", () => {
    const obj = parseJsonValue(`{"whole":18,"float":18.0,"exp":1e2,"tooBig":9223372036854775808,"tooSmall":-9223372036854775809}`);
    assert.ok(isJsonObject(obj));
    assert.equal(isInt64(obj["whole"]), true);
    assert.equal(isInt64(obj["float"]), false);
    assert.equal(isInt64(obj["exp"]), false);
    assert.equal(isInt64(obj["tooBig"]), false);
    assert.equal(isInt64(obj["tooSmall"]), false);
  });

  it("encodesCompactJsonWithBigintsAsPlainNumbers", () => {
    const text = stringifyJson({ sub: "student-registry", exp: 4102444800n });
    assert.equal(text, `{"sub":"student-registry","exp":4102444800}`);
    assert.deepEqual(encodeJsonBytes([1n, 2n]), new TextEncoder().encode("[1,2]"));
  });
});
