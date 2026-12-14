package com.example.wire;

// CourseBody Holds the untrusted payload a client sends to open a course.
public record CourseBody(String code, String name) {}
