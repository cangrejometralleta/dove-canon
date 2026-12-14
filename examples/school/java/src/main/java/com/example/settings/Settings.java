package com.example.settings;

import com.example.codec.Json;
import com.example.codec.JsonException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

// Settings Loads and validates global constants, config files, env overrides and secrets.
public final class Settings {
    public static final int MIN_PORT = 1;
    public static final int MAX_PORT = 65535;
    public static final int MIN_TOKEN_LIFE_SECONDS = 1;
    public static final int MAX_TOKEN_LIFE_SECONDS = 86400;

    private static final Set<String> ALLOWED_ENVS = Set.of("development", "production");
    private static final Set<String> CONSTANT_KEYS = Set.of("minimumAgeYears");
    private static final Set<String> CONFIG_KEYS =
            Set.of("port", "databasePath", "registryPath", "tokenLifeSeconds", "serverAdapter");
    private static final Set<String> DECLARED_SCHOOL_VARS = Set.of(
            "SCHOOL_PORT",
            "SCHOOL_DATABASE_PATH",
            "SCHOOL_REGISTRY_PATH",
            "SCHOOL_TOKEN_LIFE_SECONDS");

    private Settings() {}

    public record Loaded(GlobalConstants constants, SchoolConfig config) {}

    public static Loaded load(
            Path dataRoot, Path workDir, Map<String, String> env, Set<String> allowedAdapters) {
        Objects.requireNonNull(dataRoot, "dataRoot");
        Objects.requireNonNull(workDir, "workDir");
        Objects.requireNonNull(env, "env");
        Objects.requireNonNull(allowedAdapters, "allowedAdapters");

        GlobalConstants constants = loadConstants(dataRoot.resolve("constants").resolve("school.json"));
        SchoolConfig config = loadConfig(dataRoot, workDir, env, allowedAdapters);
        return new Loaded(constants, config);
    }

    public static GlobalConstants loadConstants(Path constantsFile) {
        Map<String, Object> fields = readJsonFile(constantsFile, CONSTANT_KEYS);
        if (!fields.containsKey("minimumAgeYears")) {
            throw new SettingsRefused("minimumAgeYears is required in " + constantsFile);
        }
        int minimumAge = ValueRule.requireJsonInt("minimumAgeYears", fields.get("minimumAgeYears"), 1, Integer.MAX_VALUE);
        return new GlobalConstants(minimumAge);
    }

    private static SchoolConfig loadConfig(
            Path dataRoot, Path workDir, Map<String, String> env, Set<String> allowedAdapters) {
        rejectUndeclaredSchoolVars(env);
        String appEnv = readAppEnv(env);
        String tokenSecret = readTokenSecret(env);

        Map<String, Object> merged = new LinkedHashMap<>();
        Path configDir = dataRoot.resolve("config");
        merged.putAll(readJsonFile(configDir.resolve("school.defaults.json"), CONFIG_KEYS));
        merged.putAll(readJsonFile(configDir.resolve("school." + appEnv + ".json"), CONFIG_KEYS));

        int port = resolvePort(merged, env);
        String rawDatabasePath = resolveString(merged, env, "databasePath", "SCHOOL_DATABASE_PATH");
        String rawRegistryPath = resolveString(merged, env, "registryPath", "SCHOOL_REGISTRY_PATH");
        int tokenLifeSeconds = resolveTokenLife(merged, env);
        String adapter = resolveAdapter(merged, env, allowedAdapters);

        Path databasePath = resolvePath(workDir, rawDatabasePath);
        Path registryPath = resolveExistingRegistry(dataRoot, rawRegistryPath);
        return new SchoolConfig(appEnv, port, databasePath, registryPath, tokenLifeSeconds, adapter, tokenSecret);
    }

    private static void rejectUndeclaredSchoolVars(Map<String, String> env) {
        for (String key : env.keySet()) {
            if (key != null && key.startsWith("SCHOOL_") && !DECLARED_SCHOOL_VARS.contains(key)) {
                throw new SettingsRefused("undeclared SCHOOL_ variable: " + key);
            }
        }
    }

    private static String readAppEnv(Map<String, String> env) {
        if (!env.containsKey("APP_ENV")) {
            throw new SettingsRefused("APP_ENV is required");
        }
        String raw = ValueRule.requireEnvString("APP_ENV", env.get("APP_ENV"));
        return ValueRule.requireAllowed("APP_ENV", raw, ALLOWED_ENVS);
    }

    private static String readTokenSecret(Map<String, String> env) {
        if (!env.containsKey("TOKEN_SECRET")) {
            throw new SettingsRefused("TOKEN_SECRET is required");
        }
        String secret = env.get("TOKEN_SECRET");
        if (secret == null || secret.isEmpty()) {
            throw new SettingsRefused("TOKEN_SECRET must not be empty");
        }
        return secret;
    }

    private static Map<String, Object> readJsonFile(Path file, Set<String> allowedKeys) {
        if (!Files.isRegularFile(file)) {
            throw new SettingsRefused("required file is missing: " + file);
        }
        byte[] bytes;
        try {
            bytes = Files.readAllBytes(file);
        } catch (IOException ex) {
            throw new SettingsRefused("could not read file: " + file, ex);
        }
        Map<String, Object> fields;
        try {
            fields = Json.readObject(bytes);
        } catch (JsonException ex) {
            throw new SettingsRefused("invalid JSON in " + file, ex);
        }
        validateFileKeys(file, fields, allowedKeys);
        return fields;
    }

    private static void validateFileKeys(Path file, Map<String, Object> fields, Set<String> allowedKeys) {
        for (Map.Entry<String, Object> entry : fields.entrySet()) {
            String key = entry.getKey();
            if (!allowedKeys.contains(key)) {
                throw new SettingsRefused("unknown key '" + key + "' in " + file);
            }
            Object value = entry.getValue();
            if (value == null) {
                throw new SettingsRefused("null value for '" + key + "' in " + file);
            }
            validateFileValueType(file, key, value);
        }
    }

    private static void validateFileValueType(Path file, String key, Object value) {
        switch (key) {
            case "minimumAgeYears", "port", "tokenLifeSeconds" -> {
                if (!(value instanceof Long)) {
                    throw new SettingsRefused("wrong type for '" + key + "' in " + file);
                }
            }
            case "databasePath", "registryPath", "serverAdapter" -> {
                if (!(value instanceof String)) {
                    throw new SettingsRefused("wrong type for '" + key + "' in " + file);
                }
            }
            default -> {}
        }
    }

    private static int resolvePort(Map<String, Object> merged, Map<String, String> env) {
        if (env.containsKey("SCHOOL_PORT")) {
            return ValueRule.requireEnvInt("SCHOOL_PORT", env.get("SCHOOL_PORT"), MIN_PORT, MAX_PORT);
        }
        if (!merged.containsKey("port")) {
            throw new SettingsRefused("port is required");
        }
        return ValueRule.requireJsonInt("port", merged.get("port"), MIN_PORT, MAX_PORT);
    }

    private static int resolveTokenLife(Map<String, Object> merged, Map<String, String> env) {
        if (env.containsKey("SCHOOL_TOKEN_LIFE_SECONDS")) {
            return ValueRule.requireEnvInt(
                    "SCHOOL_TOKEN_LIFE_SECONDS",
                    env.get("SCHOOL_TOKEN_LIFE_SECONDS"),
                    MIN_TOKEN_LIFE_SECONDS,
                    MAX_TOKEN_LIFE_SECONDS);
        }
        if (!merged.containsKey("tokenLifeSeconds")) {
            throw new SettingsRefused("tokenLifeSeconds is required");
        }
        return ValueRule.requireJsonInt(
                "tokenLifeSeconds", merged.get("tokenLifeSeconds"), MIN_TOKEN_LIFE_SECONDS, MAX_TOKEN_LIFE_SECONDS);
    }

    private static String resolveString(
            Map<String, Object> merged, Map<String, String> env, String fileKey, String envKey) {
        if (env.containsKey(envKey)) {
            return ValueRule.requireEnvString(envKey, env.get(envKey));
        }
        if (!merged.containsKey(fileKey)) {
            throw new SettingsRefused(fileKey + " is required");
        }
        return ValueRule.requireJsonString(fileKey, merged.get(fileKey));
    }

    private static String resolveAdapter(
            Map<String, Object> merged, Map<String, String> env, Set<String> allowedAdapters) {
        String raw = resolveString(merged, env, "serverAdapter", "SERVER");
        return ValueRule.requireAllowed("serverAdapter", raw, allowedAdapters);
    }

    private static Path resolvePath(Path baseDir, String rawPath) {
        Path path = Path.of(rawPath);
        if (path.isAbsolute()) {
            return path.normalize();
        }
        return baseDir.resolve(path).normalize();
    }

    private static Path resolveExistingRegistry(Path dataRoot, String rawPath) {
        Path resolved = resolvePath(dataRoot, rawPath);
        if (!Files.isRegularFile(resolved)) {
            throw new SettingsRefused("registry file does not exist: " + resolved);
        }
        return resolved;
    }
}
