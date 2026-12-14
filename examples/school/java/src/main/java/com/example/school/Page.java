package com.example.school;

// Page Carries an optional zero-based window over a list of records.
public record Page(boolean bounded, long number, long size, boolean beyondRange) {
    public static final long DEFAULT_NUMBER = 0L;
    public static final long DEFAULT_SIZE = 10L;

    public static Page all() {
        return new Page(false, DEFAULT_NUMBER, 0L, false);
    }

    public static Page of(long number, long size) {
        if (number < 0 || size < 1) {
            throw Errors.PAGE_IS_INVALID;
        }
        boolean overflow = number > 0 && size > Long.MAX_VALUE / number;
        return new Page(true, number, size, overflow);
    }

    public static Page emptyWindow() {
        return new Page(true, Long.MAX_VALUE, 1L, true);
    }

    public long offset() {
        if (!bounded) {
            return 0L;
        }
        if (beyondRange) {
            return Long.MAX_VALUE;
        }
        return number * size;
    }
}
