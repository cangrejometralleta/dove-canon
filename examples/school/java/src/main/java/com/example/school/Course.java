package com.example.school;

import java.util.Objects;

// Course Holds a validated course record in the business core.
public record Course(CourseId id, CourseCode code, FullName name) {

    public Course {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(code, "code");
        Objects.requireNonNull(name, "name");
    }

    // checkRecord Validates Code, then Name, per the Spec.
    public static Course checkRecord(CourseId id, String rawCode, String rawName) {
        if (Text.isBlank(rawCode)) {
            throw Errors.CODE_IS_EMPTY;
        }
        if (Text.isBlank(rawName)) {
            throw Errors.NAME_IS_EMPTY;
        }
        return new Course(id, new CourseCode(rawCode), new FullName(rawName));
    }
}
