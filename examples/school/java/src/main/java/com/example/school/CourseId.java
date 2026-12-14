package com.example.school;

// CourseId Names one course record; non-positive values name no stored course.
public record CourseId(long value) {
    public static final CourseId UNASSIGNED = new CourseId(0L);
    public static final CourseId UNHOLDABLE = new CourseId(-1L);
}
