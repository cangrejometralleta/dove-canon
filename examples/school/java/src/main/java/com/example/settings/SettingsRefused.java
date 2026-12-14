package com.example.settings;

// SettingsRefused Signals that startup configuration failed validation.
public final class SettingsRefused extends RuntimeException {
    public SettingsRefused(String message) {
        super(message);
    }

    public SettingsRefused(String message, Throwable cause) {
        super(message, cause);
    }
}
