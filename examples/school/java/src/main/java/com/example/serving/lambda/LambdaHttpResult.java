package com.example.serving.lambda;

import java.util.Map;

// LambdaHttpResult Models an AWS Lambda HTTP API v2 response in pure Java records.
public record LambdaHttpResult(
        int statusCode,
        Map<String, String> headers,
        String body,
        boolean isBase64Encoded) {}
