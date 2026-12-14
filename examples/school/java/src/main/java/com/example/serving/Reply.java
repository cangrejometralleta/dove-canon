package com.example.serving;

import com.example.app.Answers;
import com.example.app.Statuses;
import com.example.codec.Json;
import com.example.transport.Response;

// Reply Encodes handler results and failures into HTTP responses.
public final class Reply {
    private Reply() {}

    public static Response ok(int status, Object body) {
        return Response.json(status, Json.writeBytes(body));
    }

    public static Response noContent() {
        return Response.empty(Statuses.NO_CONTENT);
    }

    public static Response failure(Throwable error) {
        Answers.FailureAnswer answer = Answers.answerFailure(error);
        return Response.json(answer.status(), Json.writeBytes(answer.body()));
    }
}
