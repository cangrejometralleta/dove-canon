package com.example;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

// BoundariesTest Reads every main source import and pom.xml to enforce vendor isolation.
class BoundariesTest {
    private static final Path MAIN_SRC = Path.of("src/main/java");
    private static final Path POM_FILE = Path.of("pom.xml");

    @Test
    void hibernateAndJakartaPersistenceLiveOnlyInStore() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean allowed = file.packageName().equals("com.example.store");
            for (String imp : file.imports()) {
                boolean isOrm = imp.startsWith("jakarta.persistence.") || imp.startsWith("org.hibernate.");
                if (isOrm && !allowed) {
                    fail("ORM import leaked outside store: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void springAndServletLiveOnlyInServingSpring() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean allowed = file.packageName().equals("com.example.serving.spring");
            for (String imp : file.imports()) {
                boolean isSpring = imp.startsWith("org.springframework.") || imp.startsWith("jakarta.servlet.");
                if (isSpring && !allowed) {
                    fail("Spring or Servlet import leaked outside serving.spring: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void jacksonLivesOnlyInCodec() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean allowed = file.packageName().equals("com.example.codec");
            for (String imp : file.imports()) {
                if (imp.startsWith("com.fasterxml.jackson.") && !allowed) {
                    fail("Jackson import leaked outside codec: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void sunHttpServerLivesOnlyInServingStdlib() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean allowed = file.packageName().equals("com.example.serving.stdlib");
            for (String imp : file.imports()) {
                if (imp.startsWith("com.sun.net.httpserver.") && !allowed) {
                    fail("HttpServer import leaked outside serving.stdlib: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void javaxCryptoLivesOnlyInTokens() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean allowed = file.packageName().equals("com.example.tokens");
            for (String imp : file.imports()) {
                if (imp.startsWith("javax.crypto.") && !allowed) {
                    fail("javax.crypto import leaked outside tokens: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void h2IsNeverImportedAndStaysRuntimeOnlyWithoutSpringDataJpa() throws IOException {
        for (SourceFile file : readMainSources()) {
            for (String imp : file.imports()) {
                if (imp.startsWith("org.h2.")) {
                    fail("H2 must never be imported directly: " + file.path() + " -> " + imp);
                }
            }
        }
        String pom = Files.readString(POM_FILE);
        assertTrue(pom.contains("<artifactId>hibernate-core</artifactId>"), "pom.xml must include hibernate-core");
        assertTrue(pom.contains("<artifactId>h2</artifactId>"), "pom.xml must include h2");
        assertTrue(pom.contains("<scope>runtime</scope>"), "h2 must be runtime-scoped");
        assertFalse(pom.contains("spring-boot-starter-data-jpa"), "pom.xml must not pull in Spring Data JPA");
    }

    @Test
    void schoolCoreImportsOnlyJavaUtilSchoolAndFaultWithZeroAnnotations() throws IOException {
        List<SourceFile> schoolFiles = readMainSources().stream()
                .filter(f -> f.packageName().equals("com.example.school"))
                .toList();
        assertFalse(schoolFiles.isEmpty(), "expected school package sources");

        for (SourceFile file : schoolFiles) {
            for (String imp : file.imports()) {
                boolean allowed = imp.startsWith("java.util.")
                        || imp.startsWith("com.example.school.")
                        || imp.equals("com.example.faults.Fault");
                if (!allowed) {
                    fail("Forbidden import in school core: " + file.path() + " -> " + imp);
                }
            }
            for (String line : file.lines()) {
                String trimmed = line.trim();
                if (trimmed.startsWith("@")) {
                    fail("Annotation found in school core: " + file.path() + " -> " + trimmed);
                }
            }
        }
    }

    @Test
    void transportWireAndFaultsImportOnlyJavaStandardLibrary() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean isPureShape = file.packageName().equals("com.example.transport")
                    || file.packageName().equals("com.example.wire")
                    || file.packageName().equals("com.example.faults");
            if (!isPureShape) {
                continue;
            }
            for (String imp : file.imports()) {
                if (!imp.startsWith("java.")) {
                    fail("Non-JDK import in " + file.packageName() + ": " + file.path() + " -> " + imp);
                }
            }
        }
    }

    @Test
    void portableCompositionAndCloudAdaptersImportNoRuntimeOrmOrCloudSdk() throws IOException {
        for (SourceFile file : readMainSources()) {
            boolean portable = file.path().endsWith("Compose.java")
                    || file.packageName().equals("com.example.serving")
                    || file.packageName().equals("com.example.serving.lambda");
            if (!portable) {
                continue;
            }
            for (String imp : file.imports()) {
                boolean forbidden = imp.startsWith("org.springframework.")
                        || imp.startsWith("jakarta.servlet.")
                        || imp.startsWith("com.sun.net.httpserver.")
                        || imp.startsWith("org.hibernate.")
                        || imp.startsWith("jakarta.persistence.")
                        || imp.startsWith("org.h2.")
                        || imp.startsWith("java.nio.file.")
                        || imp.startsWith("software.amazon.")
                        || imp.startsWith("com.amazonaws.");
                if (forbidden) {
                    fail("Forbidden runtime/vendor import in portable unit: " + file.path() + " -> " + imp);
                }
            }
        }
    }

    private record SourceFile(Path path, String packageName, List<String> imports, List<String> lines) {}

    private static List<SourceFile> readMainSources() throws IOException {
        List<SourceFile> sources = new ArrayList<>();
        try (Stream<Path> walk = Files.walk(MAIN_SRC)) {
            List<Path> javaFiles = walk.filter(p -> p.toString().endsWith(".java")).toList();
            for (Path file : javaFiles) {
                List<String> lines = Files.readAllLines(file);
                String pkg = "";
                List<String> imports = new ArrayList<>();
                for (String line : lines) {
                    String trimmed = line.trim();
                    if (trimmed.startsWith("package ") && trimmed.endsWith(";")) {
                        pkg = trimmed.substring("package ".length(), trimmed.length() - 1).trim();
                    } else if (trimmed.startsWith("import ") && trimmed.endsWith(";")) {
                        String target = trimmed.substring("import ".length(), trimmed.length() - 1).trim();
                        if (target.startsWith("static ")) {
                            target = target.substring("static ".length()).trim();
                        }
                        imports.add(target);
                    }
                }
                sources.add(new SourceFile(file, pkg, imports, lines));
            }
        }
        return sources;
    }
}
