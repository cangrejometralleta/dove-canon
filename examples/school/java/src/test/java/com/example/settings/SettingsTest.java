package com.example.settings;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

// SettingsTest Verifies startup config loading against shipped data files and invalid inputs.
class SettingsTest {
    private static final Set<String> ADAPTERS = Set.of("stdlib", "spring");

    @Test
    void loadsShippedConstantsDefaultsAndEnvironmentFilesWithEnvOverrides(@TempDir Path workDir) {
        Path dataRoot = Path.of("..").toAbsolutePath().normalize();
        Map<String, String> env = Map.of(
                "APP_ENV", "development",
                "TOKEN_SECRET", "top-secret",
                "UNRELATED_VAR", "ignored");

        Settings.Loaded loaded = Settings.load(dataRoot, workDir, env, ADAPTERS);
        assertEquals(18, loaded.constants().minimumAgeYears());
        assertEquals("development", loaded.config().appEnv());
        assertEquals(8080, loaded.config().port());
        assertEquals(600, loaded.config().tokenLifeSeconds());
        assertEquals("stdlib", loaded.config().serverAdapter());
        assertEquals("top-secret", loaded.config().tokenSecret());
        assertEquals(workDir.resolve("school.db").normalize(), loaded.config().databasePath());
        assertTrue(Files.isRegularFile(loaded.config().registryPath()));

        Map<String, String> overrides = Map.of(
                "APP_ENV", "production",
                "TOKEN_SECRET", "prod-secret",
                "SCHOOL_PORT", "9090",
                "SCHOOL_DATABASE_PATH", "custom.db",
                "SCHOOL_TOKEN_LIFE_SECONDS", "1200",
                "SERVER", "spring");
        Settings.Loaded prod = Settings.load(dataRoot, workDir, overrides, ADAPTERS);
        assertEquals(9090, prod.config().port());
        assertEquals(1200, prod.config().tokenLifeSeconds());
        assertEquals("spring", prod.config().serverAdapter());
        assertEquals(workDir.resolve("custom.db").normalize(), prod.config().databasePath());
    }

    @Test
    void configRejectsInvalidInputs(@TempDir Path dir) throws IOException {
        Path dataRoot = createValidDataRoot(dir.resolve("data"));
        Path workDir = dir.resolve("work");
        Files.createDirectories(workDir);

        // Missing APP_ENV and invalid APP_ENV
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, Map.of("TOKEN_SECRET", "s"), ADAPTERS));
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, Map.of("APP_ENV", "staging", "TOKEN_SECRET", "s"), ADAPTERS));

        // Missing or empty TOKEN_SECRET
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, Map.of("APP_ENV", "development"), ADAPTERS));
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, Map.of("APP_ENV", "development", "TOKEN_SECRET", ""), ADAPTERS));

        // Undeclared SCHOOL_ variable
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(
                        dataRoot, workDir, baseEnv("SCHOOL_UNKNOWN", "1"), ADAPTERS));

        // Set-and-empty or malformed integer variables
        for (String badPort : new String[] {"", "+80", " 80", "80.0", "0", "65536"}) {
            assertThrows(
                    SettingsRefused.class,
                    () -> Settings.load(dataRoot, workDir, baseEnv("SCHOOL_PORT", badPort), ADAPTERS),
                    badPort);
        }
        for (String badLife : new String[] {"", "0", "86401", "+10"}) {
            assertThrows(
                    SettingsRefused.class,
                    () -> Settings.load(dataRoot, workDir, baseEnv("SCHOOL_TOKEN_LIFE_SECONDS", badLife), ADAPTERS),
                    badLife);
        }

        // Unknown server adapter or missing registry file
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, baseEnv("SERVER", "jetty"), ADAPTERS));
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(dataRoot, workDir, baseEnv("SCHOOL_REGISTRY_PATH", "config/nope.json"), ADAPTERS));

        // Wrong type, null, or unknown key in JSON file (including TOKEN_SECRET in file)
        Path badType = createValidDataRoot(dir.resolve("bad-type"));
        Files.writeString(
                badType.resolve("config/school.defaults.json"),
                "{\"port\":\"8080\",\"registryPath\":\"config/registry.json\",\"tokenLifeSeconds\":600,\"serverAdapter\":\"stdlib\"}");
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(badType, workDir, baseEnv("SCHOOL_PORT", "8080"), ADAPTERS));

        Path secretInFile = createValidDataRoot(dir.resolve("secret-in-file"));
        Files.writeString(
                secretInFile.resolve("config/school.development.json"),
                "{\"databasePath\":\"school.db\",\"tokenSecret\":\"nope\"}");
        assertThrows(
                SettingsRefused.class,
                () -> Settings.load(secretInFile, workDir, baseEnv(), ADAPTERS));
    }

    private static Map<String, String> baseEnv(String... extra) {
        Map<String, String> env = new HashMap<>();
        env.put("APP_ENV", "development");
        env.put("TOKEN_SECRET", "secret");
        for (int i = 0; i < extra.length; i += 2) {
            env.put(extra[i], extra[i + 1]);
        }
        return env;
    }

    private static Path createValidDataRoot(Path root) throws IOException {
        Files.createDirectories(root.resolve("constants"));
        Files.createDirectories(root.resolve("config"));
        Files.writeString(root.resolve("constants/school.json"), "{\"minimumAgeYears\":18}");
        Files.writeString(
                root.resolve("config/school.defaults.json"),
                "{\"port\":8080,\"registryPath\":\"config/registry.json\",\"tokenLifeSeconds\":600,\"serverAdapter\":\"stdlib\"}");
        Files.writeString(root.resolve("config/school.development.json"), "{\"databasePath\":\"school.db\"}");
        Files.writeString(root.resolve("config/registry.json"), "[\"11111111-1\"]");
        return root;
    }
}
