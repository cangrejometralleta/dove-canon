package com.example.transport;

import java.util.Objects;

// Route Declares one HTTP method, path pattern, happy status and handler.
public record Route(String method, String pattern, int successStatus, Handler handler) {

    public Route {
        Objects.requireNonNull(method, "method");
        Objects.requireNonNull(pattern, "pattern");
        Objects.requireNonNull(handler, "handler");
    }
}
