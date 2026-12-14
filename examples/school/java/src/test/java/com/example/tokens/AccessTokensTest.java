package com.example.tokens;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.example.faults.Fault;
import com.example.school.Errors;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

// AccessTokensTest Pins the exact spec test vectors and forward deadline comparison.
class AccessTokensTest {
    private static final String SPEC_SECRET = "spec-secret";
    private static final String LIVE_VECTOR =
            "eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjo0MTAyNDQ0ODAwfQ.fgl9OtJeU8f90EIkPjELn34yWKjIbn3QcYn5UFoLAyY";
    private static final String DEAD_VECTOR =
            "eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjoxfQ.V8VQ8Ie_fo88z4EBJ0QbtIc5ONTOqQ_-l_WLuhwz5t4";

    @Test
    void specVectorsMintAndVerifyIdenticallyAcrossRuntimes() {
        Clock atStart = Clock.fixed(Instant.ofEpochSecond(4_102_444_200L), ZoneOffset.UTC);
        AccessTokens mint = new AccessTokens(SPEC_SECRET, 600, atStart);
        assertEquals(LIVE_VECTOR, mint.issueToken());
        assertEquals("student-registry", mint.verifyToken(LIVE_VECTOR));

        Clock atEpochOne = Clock.fixed(Instant.ofEpochSecond(1L), ZoneOffset.UTC);
        AccessTokens atOne = new AccessTokens(SPEC_SECRET, 600, atEpochOne);
        assertEquals("student-registry", atOne.verifyToken(DEAD_VECTOR));

        Clock atEpochTwo = Clock.fixed(Instant.ofEpochSecond(2L), ZoneOffset.UTC);
        AccessTokens atTwo = new AccessTokens(SPEC_SECRET, 600, atEpochTwo);
        assertEquals(Errors.TOKEN_IS_INVALID, assertThrows(Fault.class, () -> atTwo.verifyToken(DEAD_VECTOR)));
    }

    @Test
    void accessTokenDiesOnlyAfterItsDeadline() {
        Clock mintedAt = Clock.fixed(Instant.ofEpochSecond(1000L), ZoneOffset.UTC);
        String token = new AccessTokens(SPEC_SECRET, 60, mintedAt).issueToken();

        // Still alive at exact deadline and within fractional second (truncated to whole seconds).
        Clock exactDeadline = Clock.fixed(Instant.ofEpochSecond(1060L, 999_000_000L), ZoneOffset.UTC);
        assertEquals("student-registry", new AccessTokens(SPEC_SECRET, 60, exactDeadline).verifyToken(token));

        // Dead one whole second after deadline.
        Clock afterDeadline = Clock.fixed(Instant.ofEpochSecond(1061L), ZoneOffset.UTC);
        assertEquals(
                Errors.TOKEN_IS_INVALID,
                assertThrows(Fault.class, () -> new AccessTokens(SPEC_SECRET, 60, afterDeadline).verifyToken(token)));
    }

    @Test
    void rejectsTamperedUnsignedEmptySecretAndMissingSubjectTokens() {
        Clock now = Clock.fixed(Instant.ofEpochSecond(1000L), ZoneOffset.UTC);
        AccessTokens tokens = new AccessTokens(SPEC_SECRET, 600, now);

        assertThrows(Fault.class, () -> tokens.verifyToken(LIVE_VECTOR + "x"));
        assertThrows(Fault.class, () -> tokens.verifyToken("eyJzdWIiOiJzdHVkZW50LXJlZ2lzdHJ5IiwiZXhwIjo0MTAyNDQ0ODAwfQ."));
        assertThrows(Fault.class, () -> tokens.verifyToken("no-dot"));
        assertThrows(Fault.class, () -> tokens.verifyToken("a.b.c"));
        assertThrows(Fault.class, () -> new AccessTokens("wrong-secret", 600, now).verifyToken(LIVE_VECTOR));

        AccessTokens emptySecret = new AccessTokens("", 600, now);
        assertEquals(Errors.TOKEN_IS_INVALID, assertThrows(Fault.class, emptySecret::issueToken));
        assertEquals(Errors.TOKEN_IS_INVALID, assertThrows(Fault.class, () -> emptySecret.verifyToken(LIVE_VECTOR)));
    }
}
