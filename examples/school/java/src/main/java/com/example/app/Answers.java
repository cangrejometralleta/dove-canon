package com.example.app;

import com.example.faults.Fault;
import com.example.school.Errors;
import com.example.wire.FailureView;

// Answers Turns any thrown failure into an HTTP status and FailureView.
public final class Answers {
    private Answers() {}

    public record FailureAnswer(int status, FailureView body) {}

    public static FailureAnswer answerFailure(Throwable error) {
        if (error instanceof Fault fault) {
            return new FailureAnswer(Statuses.statusOf(fault.kind()), new FailureView(fault.reason()));
        }
        return new FailureAnswer(
                Statuses.INTERNAL_SERVER_ERROR, new FailureView(Errors.INTERNAL_ERROR_REASON));
    }
}
