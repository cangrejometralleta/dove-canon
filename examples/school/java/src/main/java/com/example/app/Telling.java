package com.example.app;

import com.example.school.StudentId;
import java.util.logging.Level;
import java.util.logging.Logger;

// Telling Records internal service events without leaking personal details.
public final class Telling {
    private Telling() {}

    public static void reportNoticeFailure(Logger logger, StudentId id, Throwable error) {
        if (logger != null) {
            logger.log(Level.WARNING, "enrollment notice failed for student " + id.value(), error);
        }
    }
}
