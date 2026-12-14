package com.example.app;

import com.example.school.Errors;
import com.example.transport.Request;
import java.util.Objects;

// CallerReader Extracts and verifies the bearer token from a request header.
public final class CallerReader {
    private static final String AUTHORIZATION_HEADER = "authorization";
    private static final String BEARER_SCHEME = "bearer";

    private final TokenIssuer tokens;

    public CallerReader(TokenIssuer tokens) {
        this.tokens = Objects.requireNonNull(tokens, "tokens");
    }

    public String readCaller(Request request) {
        String header = request.header(AUTHORIZATION_HEADER);
        if (header == null) {
            throw Errors.TOKEN_IS_INVALID;
        }
        int space = header.indexOf(' ');
        if (space <= 0 || space == header.length() - 1) {
            throw Errors.TOKEN_IS_INVALID;
        }
        String scheme = header.substring(0, space);
        if (!scheme.equalsIgnoreCase(BEARER_SCHEME)) {
            throw Errors.TOKEN_IS_INVALID;
        }
        return tokens.verifyToken(header.substring(space + 1));
    }
}
