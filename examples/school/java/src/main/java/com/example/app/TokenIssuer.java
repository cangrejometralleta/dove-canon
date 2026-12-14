package com.example.app;

// TokenIssuer Mints and verifies bearer tokens for the service.
public interface TokenIssuer {
    String issueToken();

    String verifyToken(String rawToken);
}
