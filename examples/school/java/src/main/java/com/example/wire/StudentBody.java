package com.example.wire;

// StudentBody Holds the untrusted payload a client sends to enroll or rewrite.
public record StudentBody(String rut, String name, long age, long courseId) {}
