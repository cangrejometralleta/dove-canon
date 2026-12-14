package com.example.wire;

// CourseView Carries a course record back over the wire.
public record CourseView(long id, String code, String name) {}
