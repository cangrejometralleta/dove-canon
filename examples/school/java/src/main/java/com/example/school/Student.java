package com.example.school;

import java.util.Objects;

// Student Holds a validated student record in the business core.
public record Student(StudentId id, Rut rut, FullName name, long age, CourseId courseId) {

    public Student {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(rut, "rut");
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(courseId, "courseId");
    }

    // checkRecord Validates Name, then RUT, then Age, per the Spec.
    public static Student checkRecord(
            StudentId id, String rawRut, String rawName, long age, CourseId courseId, SchoolRules rules) {
        if (Text.isBlank(rawName)) {
            throw Errors.NAME_IS_EMPTY;
        }
        Rut rut = Rut.parse(rawRut);
        if (age < rules.minimumAgeYears()) {
            throw Errors.ageTooLow(rules.minimumAgeYears());
        }
        return new Student(id, rut, new FullName(rawName), age, courseId);
    }
}
