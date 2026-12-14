import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { errTokenInvalid } from "../faults/faults.ts";
import { AccessTokens } from "./access-tokens.ts";

const SPEC_SECRET = "spec-secret";
const SPEC_VALID_TOKEN =
  "eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjo0MTAyNDQ0ODAwfQ.fgl9OtJeU8f90EIkPjELn34yWKjIbn3QcYn5UFoLAyY";
const SPEC_DEAD_TOKEN =
  "eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjoxfQ.V8VQ8Ie_fo88z4EBJ0QbtIc5ONTOqQ_-l_WLuhwz5t4";

describe("Access token adapter", () => {
  it("matchesTheExactSpecVectorsForMintingAndVerifying", async () => {
    // 4102444800 - 600 = 4102444200 seconds.
    const issuer = new AccessTokens(SPEC_SECRET, 600, () => 4102444200 * 1000);
    const minted = await issuer.issueToken("student-registry");
    assert.equal(minted, SPEC_VALID_TOKEN);

    const subject = await issuer.verifyToken(SPEC_VALID_TOKEN);
    assert.equal(subject, "student-registry");

    await assert.rejects(() => issuer.verifyToken(SPEC_DEAD_TOKEN), errTokenInvalid);
  });

  it("accessTokenDiesOnlyAfterItsDeadline", async () => {
    let nowMs = 1_000_000; // 1000s
    const tokens = new AccessTokens(SPEC_SECRET, 60, () => nowMs); // exp = 1060
    const token = await tokens.issueToken("student-registry");

    // Before deadline: valid.
    nowMs = 1_059_999;
    assert.equal(await tokens.verifyToken(token), "student-registry");

    // Exactly on deadline second (even 999ms into that second, truncated to 1060): still valid.
    nowMs = 1_060_999;
    assert.equal(await tokens.verifyToken(token), "student-registry");

    // First second strictly after deadline (1061 > 1060): dead.
    nowMs = 1_061_000;
    await assert.rejects(() => tokens.verifyToken(token), errTokenInvalid);
  });

  it("rejectsTamperedUnsignedEmptySubjectAndEmptySecretTokens", async () => {
    const tokens = new AccessTokens(SPEC_SECRET, 600, () => 1_700_000_000_000);
    const valid = await tokens.issueToken("custom-caller");
    assert.equal(await tokens.verifyToken(valid), "custom-caller");

    const [claimsPart, sigPart] = valid.split(".");
    const tamperedSig = `${claimsPart}.${sigPart!.slice(0, -1)}${sigPart!.endsWith("a") ? "b" : "a"}`;
    const otherSecret = new AccessTokens("wrong-secret", 600, () => 1_700_000_000_000);

    await assert.rejects(() => tokens.verifyToken(tamperedSig), errTokenInvalid);
    await assert.rejects(() => otherSecret.verifyToken(valid), errTokenInvalid);
    await assert.rejects(() => tokens.verifyToken(claimsPart!), errTokenInvalid);
    await assert.rejects(() => tokens.verifyToken(`${claimsPart}.`), errTokenInvalid);
    await assert.rejects(() => tokens.verifyToken(`${claimsPart}.${sigPart}=`), errTokenInvalid);
    await assert.rejects(() => tokens.verifyToken("not.a.token"), errTokenInvalid);

    // Empty secret refuses both minting and verification.
    const emptySecret = new AccessTokens("", 600, () => 1_700_000_000_000);
    await assert.rejects(() => emptySecret.issueToken("student-registry"));
    await assert.rejects(() => emptySecret.verifyToken(valid), errTokenInvalid);
  });
});
