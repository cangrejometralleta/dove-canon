package com.example.faults;

// Kind Classifies a controlled failure without naming HTTP status numbers.
public enum Kind {
    INVALID,
    UNAUTHORIZED,
    NOT_FOUND,
    CONFLICT,
    UNPROCESSABLE,
    UNAVAILABLE
}
