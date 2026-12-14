package com.example.transport;

// Response Carries a status, content type and raw body back to an adapter.
public record Response(int status, String contentType, byte[] body) {

    public Response {
        body = body == null ? new byte[0] : body.clone();
    }

    public static Response json(int status, byte[] body) {
        return new Response(status, "application/json", body);
    }

    public static Response empty(int status) {
        return new Response(status, "", new byte[0]);
    }

    public byte[] bodyBytes() {
        return body.clone();
    }
}
