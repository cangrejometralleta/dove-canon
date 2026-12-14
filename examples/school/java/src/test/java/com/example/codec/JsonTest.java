package com.example.codec;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.example.wire.TokenView;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;

// JsonTest Pins strict UTF-8, duplicate key rejection, int vs float and 64-bit range.
class JsonTest {
    @Test
    void distinguishesIntegersFromFloatsAndWritesCompactJson() {
        Map<String, Object> parsed = Json.readObject(
                "{\"whole\":18,\"decimal\":18.0,\"sci\":1e2}".getBytes(StandardCharsets.UTF_8));
        assertInstanceOf(Long.class, parsed.get("whole"));
        assertEquals(18L, parsed.get("whole"));
        assertInstanceOf(Double.class, parsed.get("decimal"));
        assertInstanceOf(Double.class, parsed.get("sci"));

        assertEquals("{\"token\":\"abc\"}", Json.writeString(new TokenView("abc")));
    }

    @Test
    void rejectsMalformedUtf8DuplicateKeysTrailingTokensAndInt64Overflow() {
        byte[] invalidUtf8 = new byte[] {'{', '"', 'a', '"', ':', '"', (byte) 0xFF, '"', '}'};
        assertThrows(JsonException.class, () -> Json.readObject(invalidUtf8));

        assertThrows(
                JsonException.class,
                () -> Json.readObject("{\"a\":1,\"a\":2}".getBytes(StandardCharsets.UTF_8)));

        assertThrows(
                JsonException.class,
                () -> Json.readObject("{\"a\":1}{\"b\":2}".getBytes(StandardCharsets.UTF_8)));

        assertThrows(
                JsonException.class,
                () -> Json.readObject("{\"n\":9223372036854775808}".getBytes(StandardCharsets.UTF_8)));

        assertThrows(
                JsonException.class,
                () -> Json.readObject("[]".getBytes(StandardCharsets.UTF_8)));
    }
}
