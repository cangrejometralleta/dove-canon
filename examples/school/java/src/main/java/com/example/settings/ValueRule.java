package com.example.settings;

import java.util.Set;

// ValueRule Validates individual startup values from JSON files and environment variables.
public final class ValueRule {
    private ValueRule() {}

    public static int requireJsonInt(String name, Object raw, int min, int max) {
        if (!(raw instanceof Long value)) {
            throw new SettingsRefused(name + " must be an integer");
        }
        if (value < min || value > max) {
            throw new SettingsRefused(name + " must be between " + min + " and " + max);
        }
        return value.intValue();
    }

    public static int requireEnvInt(String name, String raw, int min, int max) {
        if (raw == null || raw.isEmpty() || !isAsciiDigits(raw)) {
            throw new SettingsRefused(name + " must be digits only");
        }
        long value;
        try {
            value = Long.parseLong(raw);
        } catch (NumberFormatException ex) {
            throw new SettingsRefused(name + " is out of range", ex);
        }
        if (value < min || value > max) {
            throw new SettingsRefused(name + " must be between " + min + " and " + max);
        }
        return (int) value;
    }

    public static String requireJsonString(String name, Object raw) {
        if (!(raw instanceof String text) || text.isBlank()) {
            throw new SettingsRefused(name + " must be a nonempty string");
        }
        return text;
    }

    public static String requireEnvString(String name, String raw) {
        if (raw == null || raw.isBlank()) {
            throw new SettingsRefused(name + " must be a nonempty string");
        }
        return raw;
    }

    public static String requireAllowed(String name, String value, Set<String> allowed) {
        if (value == null || !allowed.contains(value)) {
            throw new SettingsRefused(name + " has unsupported value: " + value);
        }
        return value;
    }

    private static boolean isAsciiDigits(String text) {
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch < '0' || ch > '9') {
                return false;
            }
        }
        return true;
    }
}
