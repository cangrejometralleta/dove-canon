package com.example;

import com.example.app.CallerReader;
import com.example.app.CourseStore;
import com.example.app.EnrollmentNotifier;
import com.example.app.RutRegistry;
import com.example.app.SchoolService;
import com.example.app.StudentStore;
import com.example.app.TokenIssuer;
import com.example.handler.SchoolHandler;
import com.example.school.SchoolRules;
import com.example.transport.Libretto;
import java.util.logging.Logger;

// Compose Wires ports into a portable Libretto with zero vendor or runtime imports.
public final class Compose {
    private Compose() {}

    public static Libretto composeSchool(
            SchoolRules rules,
            StudentStore students,
            CourseStore courses,
            RutRegistry registry,
            EnrollmentNotifier notices,
            TokenIssuer tokens,
            Logger logger) {
        SchoolService service = new SchoolService(rules, students, courses, registry, notices, tokens, logger);
        CallerReader callers = new CallerReader(tokens);
        return new SchoolHandler(service, callers).libretto();
    }
}
