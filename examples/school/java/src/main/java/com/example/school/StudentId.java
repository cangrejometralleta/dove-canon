package com.example.school;

// StudentId Names one student record; non-positive values name no stored student.
public record StudentId(long value) {
    public static final StudentId UNASSIGNED = new StudentId(0L);
    public static final StudentId UNHOLDABLE = new StudentId(-1L);
}
