package com.example.serving.lambda;

import com.example.app.Statuses;
import com.example.serving.Reading;
import com.example.transport.Libretto;
import com.example.transport.Request;
import com.example.transport.Response;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;
import java.util.Objects;

// LambdaHandler Adapts AWS Lambda HTTP API v2 events to a Libretto without any AWS SDK.
public final class LambdaHandler {
    private static final byte[] MALFORMED_UTF8 = new byte[] {(byte) 0xFF};

    private final Libretto libretto;

    public LambdaHandler(Libretto libretto) {
        this.libretto = Objects.requireNonNull(libretto, "libretto");
    }

    public LambdaHttpResult handle(LambdaHttpEvent event) {
        Objects.requireNonNull(event, "event");
        String method = readMethod(event);
        String rawPath = readPath(event);
        BodyDecoded decoded = decodeBody(event.body(), event.isBase64Encoded());

        Response response = Reading.dispatch(
                libretto,
                method,
                rawPath,
                event.rawQueryString(),
                event.headers(),
                decoded.bytes(),
                decoded.tooLarge());
        return toResult(response);
    }

    private record BodyDecoded(byte[] bytes, boolean tooLarge) {}

    private static BodyDecoded decodeBody(String rawBody, boolean base64Encoded) {
        if (rawBody == null) {
            return new BodyDecoded(new byte[0], false);
        }
        byte[] bytes;
        if (base64Encoded) {
            try {
                bytes = Base64.getDecoder().decode(rawBody);
            } catch (IllegalArgumentException ex) {
                return new BodyDecoded(MALFORMED_UTF8, false);
            }
        } else {
            bytes = rawBody.getBytes(StandardCharsets.UTF_8);
        }
        if (bytes.length > Request.MAX_BODY_BYTES) {
            return new BodyDecoded(new byte[0], true);
        }
        return new BodyDecoded(bytes, false);
    }

    private static String readMethod(LambdaHttpEvent event) {
        if (event.requestContext() == null || event.requestContext().http() == null) {
            return "";
        }
        String method = event.requestContext().http().method();
        return method == null ? "" : method;
    }

    private static String readPath(LambdaHttpEvent event) {
        if (event.rawPath() != null) {
            return event.rawPath();
        }
        if (event.requestContext() != null && event.requestContext().http() != null) {
            String path = event.requestContext().http().path();
            if (path != null) {
                return path;
            }
        }
        return "";
    }

    private static LambdaHttpResult toResult(Response response) {
        if (response.status() == Statuses.NO_CONTENT) {
            return new LambdaHttpResult(Statuses.NO_CONTENT, Map.of(), "", false);
        }
        return new LambdaHttpResult(
                response.status(),
                Map.of("content-type", response.contentType()),
                new String(response.bodyBytes(), StandardCharsets.UTF_8),
                false);
    }
}
