package com.example.serving.lambda;

import java.util.Map;

// LambdaHttpEvent Models an AWS Lambda HTTP API v2 event in pure Java records.
public record LambdaHttpEvent(
        String rawPath,
        String rawQueryString,
        Map<String, String> headers,
        String body,
        boolean isBase64Encoded,
        RequestContext requestContext) {

    public record RequestContext(Http http) {}

    public record Http(String method, String path) {}

    public static LambdaHttpEvent of(
            String method,
            String rawPath,
            String rawQueryString,
            Map<String, String> headers,
            String body,
            boolean isBase64Encoded) {
        return new LambdaHttpEvent(
                rawPath,
                rawQueryString,
                headers,
                body,
                isBase64Encoded,
                new RequestContext(new Http(method, rawPath)));
    }
}
