package com.example.app;

import com.example.faults.Kind;

// Statuses Holds the one table turning a fault Kind into an HTTP status number.
public final class Statuses {
    public static final int OK = 200;
    public static final int CREATED = 201;
    public static final int NO_CONTENT = 204;
    public static final int BAD_REQUEST = 400;
    public static final int UNAUTHORIZED = 401;
    public static final int NOT_FOUND = 404;
    public static final int CONFLICT = 409;
    public static final int UNPROCESSABLE_ENTITY = 422;
    public static final int INTERNAL_SERVER_ERROR = 500;
    public static final int SERVICE_UNAVAILABLE = 503;

    private Statuses() {}

    public static int statusOf(Kind kind) {
        return switch (kind) {
            case INVALID -> BAD_REQUEST;
            case UNAUTHORIZED -> UNAUTHORIZED;
            case NOT_FOUND -> NOT_FOUND;
            case CONFLICT -> CONFLICT;
            case UNPROCESSABLE -> UNPROCESSABLE_ENTITY;
            case UNAVAILABLE -> SERVICE_UNAVAILABLE;
        };
    }
}
