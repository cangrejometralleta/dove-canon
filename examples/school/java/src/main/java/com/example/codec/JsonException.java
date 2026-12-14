package com.example.codec;

// JsonException Signals malformed, non-UTF-8, duplicate-key or out-of-range JSON.
public final class JsonException extends RuntimeException {
    public JsonException(String message) {
        super(message);
    }

    public JsonException(String message, Throwable cause) {
        super(message, cause);
    }
}
