package com.example.settings;

import java.nio.file.Path;

// SchoolConfig Holds validated deployment settings and injected secrets.
public record SchoolConfig(
        String appEnv,
        int port,
        Path databasePath,
        Path registryPath,
        int tokenLifeSeconds,
        String serverAdapter,
        String tokenSecret) {}
