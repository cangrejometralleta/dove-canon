package com.example.tokens;

import com.example.app.TokenIssuer;
import com.example.codec.Json;
import com.example.codec.JsonException;
import com.example.school.Errors;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.util.Base64;
import java.util.Map;
import java.util.Objects;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

// AccessTokens Mints and verifies HMAC-SHA256 bearer tokens using javax.crypto only.
public final class AccessTokens implements TokenIssuer {
    public static final String DEFAULT_SUBJECT = "student-registry";
    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final Base64.Encoder URL_ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder URL_DECODER = Base64.getUrlDecoder();

    private final String secret;
    private final long lifeSeconds;
    private final Clock clock;

    private record Claims(String sub, long exp) {}

    public AccessTokens(String secret, long lifeSeconds, Clock clock) {
        this.secret = secret;
        this.lifeSeconds = lifeSeconds;
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    @Override
    public String issueToken() {
        requireSecret();
        long deadline = clock.instant().getEpochSecond() + lifeSeconds;
        String claimsPart = URL_ENCODER.encodeToString(Json.writeBytes(new Claims(DEFAULT_SUBJECT, deadline)));
        String sigPart = URL_ENCODER.encodeToString(sign(claimsPart));
        return claimsPart + "." + sigPart;
    }

    @Override
    public String verifyToken(String rawToken) {
        requireSecret();
        String[] parts = splitParts(rawToken);
        byte[] actualSig = decodeStrictBase64Url(parts[1]);
        byte[] expectedSig = sign(parts[0]);
        if (!MessageDigest.isEqual(expectedSig, actualSig)) {
            throw Errors.TOKEN_IS_INVALID;
        }
        return readVerifiedSubject(parts[0]);
    }

    private void requireSecret() {
        if (secret == null || secret.isEmpty()) {
            throw Errors.TOKEN_IS_INVALID;
        }
    }

    private String[] splitParts(String rawToken) {
        if (rawToken == null || rawToken.isEmpty()) {
            throw Errors.TOKEN_IS_INVALID;
        }
        int dot = rawToken.indexOf('.');
        if (dot <= 0 || dot == rawToken.length() - 1 || rawToken.indexOf('.', dot + 1) >= 0) {
            throw Errors.TOKEN_IS_INVALID;
        }
        return new String[] {rawToken.substring(0, dot), rawToken.substring(dot + 1)};
    }

    private String readVerifiedSubject(String claimsPart) {
        byte[] claimsBytes = decodeStrictBase64Url(claimsPart);
        Map<String, Object> fields;
        try {
            fields = Json.readObject(claimsBytes);
        } catch (JsonException ex) {
            throw Errors.TOKEN_IS_INVALID;
        }
        Object rawSub = fields.get("sub");
        Object rawExp = fields.get("exp");
        if (!(rawSub instanceof String subject) || subject.isBlank() || !(rawExp instanceof Long exp)) {
            throw Errors.TOKEN_IS_INVALID;
        }
        long now = clock.instant().getEpochSecond();
        if (now > exp) {
            throw Errors.TOKEN_IS_INVALID;
        }
        return subject;
    }

    private byte[] sign(String claimsPart) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), HMAC_ALGORITHM));
            return mac.doFinal(claimsPart.getBytes(StandardCharsets.US_ASCII));
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", ex);
        }
    }

    private static byte[] decodeStrictBase64Url(String encoded) {
        if (encoded.isEmpty() || !isBase64UrlChars(encoded)) {
            throw Errors.TOKEN_IS_INVALID;
        }
        try {
            byte[] decoded = URL_DECODER.decode(encoded);
            if (!URL_ENCODER.encodeToString(decoded).equals(encoded)) {
                throw Errors.TOKEN_IS_INVALID;
            }
            return decoded;
        } catch (IllegalArgumentException ex) {
            throw Errors.TOKEN_IS_INVALID;
        }
    }

    private static boolean isBase64UrlChars(String text) {
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            boolean ok = (ch >= 'A' && ch <= 'Z')
                    || (ch >= 'a' && ch <= 'z')
                    || (ch >= '0' && ch <= '9')
                    || ch == '-'
                    || ch == '_';
            if (!ok) {
                return false;
            }
        }
        return true;
    }
}
