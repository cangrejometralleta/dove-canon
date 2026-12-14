package com.example.wire;

// StudentView Carries a student record back over the wire.
public record StudentView(long id, String rut, String name, long age, long courseId) {}
