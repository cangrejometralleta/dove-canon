package com.example.transport;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

// Request Carries an incoming HTTP call in pure Java shapes.
public record Request(
        String method,
        String path,
        Map<String, String> pathParams,
        Map<String, List<String>> queryParams,
        Map<String, String> headers,
        byte[] body,
        boolean bodyTooLarge,
        boolean queryBroken) {

    public static final int MAX_BODY_BYTES = 1 << 20;

    public Request {
        method = method == null ? "" : method;
        path = path == null ? "" : path;
        pathParams = pathParams == null ? Map.of() : Map.copyOf(pathParams);
        queryParams = copyQuery(queryParams);
        headers = normalizeHeaders(headers);
        body = body == null ? new byte[0] : body.clone();
    }

    public static Request of(String method, String path) {
        return new Request(method, path, Map.of(), Map.of(), Map.of(), new byte[0], false, false);
    }

    public byte[] bodyBytes() {
        return body.clone();
    }

    public String header(String name) {
        if (name == null) {
            return null;
        }
        return headers.get(name.toLowerCase(Locale.ROOT));
    }

    public String pathParam(String name) {
        return pathParams.get(name);
    }

    public Optional<String> firstQuery(String name) {
        List<String> values = queryParams.get(name);
        if (values == null || values.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(values.get(0));
    }

    private static Map<String, List<String>> copyQuery(Map<String, List<String>> raw) {
        if (raw == null || raw.isEmpty()) {
            return Map.of();
        }
        Map<String, List<String>> copy = new LinkedHashMap<>();
        for (Map.Entry<String, List<String>> entry : raw.entrySet()) {
            List<String> values = entry.getValue();
            copy.put(entry.getKey(), values == null ? List.of() : List.copyOf(values));
        }
        return Collections.unmodifiableMap(copy);
    }

    private static Map<String, String> normalizeHeaders(Map<String, String> raw) {
        if (raw == null || raw.isEmpty()) {
            return Map.of();
        }
        Map<String, String> normalized = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : raw.entrySet()) {
            if (entry.getKey() != null && entry.getValue() != null) {
                normalized.put(entry.getKey().toLowerCase(Locale.ROOT), entry.getValue());
            }
        }
        return Collections.unmodifiableMap(normalized);
    }
}
