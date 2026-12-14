package com.example;

import com.example.campus.Office;
import com.example.serving.spring.SpringServer;
import com.example.serving.stdlib.StdlibServer;
import com.example.settings.SchoolConfig;
import com.example.settings.Settings;
import com.example.settings.SettingsRefused;
import com.example.store.SchoolStore;
import com.example.tokens.AccessTokens;
import com.example.transport.Libretto;
import com.example.transport.Server;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.util.Map;
import java.util.function.BiFunction;
import java.util.logging.Logger;

// Main Casts the concrete adapters, injects them into Compose, and starts the chosen server.
public final class Main {
    private static final Logger LOGGER = Logger.getLogger("com.example.school");

    public static final Map<String, BiFunction<Integer, Libretto, Server>> SERVER_ADAPTERS = Map.of(
            "stdlib", StdlibServer::new,
            "spring", SpringServer::new);

    private Main() {}

    public static void main(String[] args) {
        try {
            run();
        } catch (SettingsRefused | IllegalArgumentException ex) {
            System.err.println("startup refused: " + ex.getMessage());
            System.exit(1);
        }
    }

    private static void run() {
        Path workDir = Path.of("").toAbsolutePath().normalize();
        Path dataRoot = findDataRoot(workDir);
        Settings.Loaded loaded = Settings.load(dataRoot, workDir, System.getenv(), SERVER_ADAPTERS.keySet());
        SchoolConfig config = loaded.config();

        Office office = Office.openOffice(config.registryPath(), LOGGER);
        SchoolStore store = SchoolStore.openSchoolStore(config.databasePath());
        AccessTokens tokens = new AccessTokens(config.tokenSecret(), config.tokenLifeSeconds(), Clock.systemUTC());
        Libretto libretto = Compose.composeSchool(
                loaded.constants().rules(), store, store, office, office, tokens, LOGGER);

        Server server = SERVER_ADAPTERS.get(config.serverAdapter()).apply(config.port(), libretto);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> closeQuietly(server, store)));
        server.start();
        LOGGER.info("school listening on :" + server.port() + " (" + server.name() + ")");
    }

    static Path findDataRoot(Path workDir) {
        if (Files.isDirectory(workDir.resolve("constants"))) {
            return workDir;
        }
        Path parent = workDir.getParent();
        if (parent != null && Files.isDirectory(parent.resolve("constants"))) {
            return parent;
        }
        return workDir;
    }

    private static void closeQuietly(Server server, SchoolStore store) {
        try {
            server.close();
        } finally {
            store.close();
        }
    }
}
