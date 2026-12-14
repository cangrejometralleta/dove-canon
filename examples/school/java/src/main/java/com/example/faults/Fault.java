package com.example.faults;

import java.util.Objects;

// Fault Carries an expected failure's kind and public reason.
public final class Fault extends RuntimeException {
    private final Kind kind;
    private final String reason;

    public Fault(Kind kind, String reason) {
        super(Objects.requireNonNull(reason, "reason"));
        this.kind = Objects.requireNonNull(kind, "kind");
        this.reason = reason;
    }

    public static Fault of(Kind kind, String reason) {
        return new Fault(kind, reason);
    }

    public static Fault invalid(String reason) {
        return new Fault(Kind.INVALID, reason);
    }

    public static Fault unauthorized(String reason) {
        return new Fault(Kind.UNAUTHORIZED, reason);
    }

    public static Fault notFound(String reason) {
        return new Fault(Kind.NOT_FOUND, reason);
    }

    public static Fault conflict(String reason) {
        return new Fault(Kind.CONFLICT, reason);
    }

    public static Fault unprocessable(String reason) {
        return new Fault(Kind.UNPROCESSABLE, reason);
    }

    public static Fault unavailable(String reason) {
        return new Fault(Kind.UNAVAILABLE, reason);
    }

    public Kind kind() {
        return kind;
    }

    public String reason() {
        return reason;
    }
}
