package com.example.serving;

import com.example.app.Statuses;
import com.example.school.Errors;
import com.example.transport.Libretto;
import com.example.transport.Request;
import com.example.transport.Response;
import com.example.transport.Route;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// Reading Dispatches raw HTTP requests across every server and cloud adapter identically.
public final class Reading {
    private static final int READ_BUFFER_SIZE = 8192;

    private Reading() {}

    public record BodySlice(byte[] bytes, boolean tooLarge) {}

    public static BodySlice readBoundedBody(InputStream input) throws IOException {
        if (input == null) {
            return new BodySlice(new byte[0], false);
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[READ_BUFFER_SIZE];
        int remaining = Request.MAX_BODY_BYTES + 1;
        while (remaining > 0) {
            int read = input.read(buffer, 0, Math.min(buffer.length, remaining));
            if (read < 0) {
                break;
            }
            out.write(buffer, 0, read);
            remaining -= read;
        }
        if (out.size() > Request.MAX_BODY_BYTES) {
            return new BodySlice(new byte[0], true);
        }
        return new BodySlice(out.toByteArray(), false);
    }

    public static Response dispatch(
            Libretto libretto,
            String method,
            String rawPath,
            String rawQuery,
            Map<String, String> headers,
            byte[] body,
            boolean bodyTooLarge) {
        String path = rawPath == null ? "" : rawPath;
        Match matched = findRoute(libretto, method, path);
        if (matched == null) {
            return Reply.failure(Errors.ROUTE_UNKNOWN);
        }
        QueryParts query = parseQuery(rawQuery);
        Request request = new Request(
                method, path, matched.pathParams(), query.params(), headers, body, bodyTooLarge, query.broken());
        return invokeRoute(matched.route(), request);
    }

    private static Response invokeRoute(Route route, Request request) {
        try {
            Object value = route.handler().handle(request);
            if (route.successStatus() == Statuses.NO_CONTENT) {
                return Reply.noContent();
            }
            return Reply.ok(route.successStatus(), value);
        } catch (Throwable ex) {
            return Reply.failure(ex);
        }
    }

    private record Match(Route route, Map<String, String> pathParams) {}

    private static Match findRoute(Libretto libretto, String method, String rawPath) {
        String[] pathSegments = rawPath.split("/", -1);
        for (Route route : libretto.routes()) {
            if (!route.method().equals(method)) {
                continue;
            }
            Map<String, String> params = matchPattern(route.pattern(), pathSegments);
            if (params != null) {
                return new Match(route, params);
            }
        }
        return null;
    }

    private static Map<String, String> matchPattern(String pattern, String[] pathSegments) {
        String[] patternSegments = pattern.split("/", -1);
        if (patternSegments.length != pathSegments.length) {
            return null;
        }
        Map<String, String> params = new LinkedHashMap<>();
        for (int i = 0; i < patternSegments.length; i++) {
            String expected = patternSegments[i];
            String actual = pathSegments[i];
            if (isParamSegment(expected)) {
                if (actual.isEmpty()) {
                    return null;
                }
                String paramName = expected.substring(1, expected.length() - 1);
                params.put(paramName, decodePathParam(actual));
            } else if (!expected.equals(actual)) {
                return null;
            }
        }
        return params;
    }

    private static boolean isParamSegment(String segment) {
        return segment.length() > 2 && segment.startsWith("{") && segment.endsWith("}");
    }

    private static String decodePathParam(String raw) {
        Decoded decoded = decodePercentStrict(raw, false);
        return decoded.valid() ? decoded.text() : raw;
    }

    private record QueryParts(Map<String, List<String>> params, boolean broken) {}

    private static QueryParts parseQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isEmpty()) {
            return new QueryParts(Map.of(), false);
        }
        Map<String, List<String>> params = new LinkedHashMap<>();
        boolean broken = false;
        String[] pairs = rawQuery.split("&", -1);
        for (String pair : pairs) {
            if (pair.isEmpty()) {
                continue;
            }
            int eq = pair.indexOf('=');
            String rawKey = eq >= 0 ? pair.substring(0, eq) : pair;
            String rawVal = eq >= 0 ? pair.substring(eq + 1) : "";
            Decoded key = decodePercentStrict(rawKey, true);
            Decoded val = decodePercentStrict(rawVal, true);
            if (!key.valid() || !val.valid()) {
                broken = true;
                continue;
            }
            params.computeIfAbsent(key.text(), ignored -> new ArrayList<>()).add(val.text());
        }
        return new QueryParts(params, broken);
    }

    private record Decoded(String text, boolean valid) {}

    private static Decoded decodePercentStrict(String input, boolean plusAsSpace) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(input.length());
        for (int i = 0; i < input.length(); i++) {
            char ch = input.charAt(i);
            if (ch == '%') {
                if (i + 2 >= input.length()) {
                    return new Decoded("", false);
                }
                int hi = hexDigit(input.charAt(i + 1));
                int lo = hexDigit(input.charAt(i + 2));
                if (hi < 0 || lo < 0) {
                    return new Decoded("", false);
                }
                out.write((hi << 4) | lo);
                i += 2;
            } else if (plusAsSpace && ch == '+') {
                out.write(' ');
            } else {
                byte[] utf8 = String.valueOf(ch).getBytes(StandardCharsets.UTF_8);
                out.write(utf8, 0, utf8.length);
            }
        }
        CharsetDecoder decoder = StandardCharsets.UTF_8
                .newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT);
        try {
            String decoded = decoder.decode(ByteBuffer.wrap(out.toByteArray())).toString();
            return new Decoded(decoded, true);
        } catch (CharacterCodingException ex) {
            return new Decoded("", false);
        }
    }

    private static int hexDigit(char ch) {
        if (ch >= '0' && ch <= '9') {
            return ch - '0';
        }
        if (ch >= 'a' && ch <= 'f') {
            return ch - 'a' + 10;
        }
        if (ch >= 'A' && ch <= 'F') {
            return ch - 'A' + 10;
        }
        return -1;
    }
}
