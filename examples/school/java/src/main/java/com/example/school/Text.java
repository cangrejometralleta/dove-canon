package com.example.school;

// Text Holds plain text rules shared across business records.
public final class Text {
    private Text() {}

    public static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
