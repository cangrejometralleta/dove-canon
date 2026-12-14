package com.example.campus;

import com.example.app.EnrollmentNotifier;
import com.example.app.RutRegistry;
import com.example.codec.Json;
import com.example.codec.JsonException;
import com.example.faults.Fault;
import com.example.school.Rut;
import com.example.school.StudentId;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.logging.Logger;

// Office Fulfills both RutRegistry and EnrollmentNotifier from one campus adapter.
public final class Office implements RutRegistry, EnrollmentNotifier {
    private final Set<String> knownRuts;
    private final Logger logger;

    public Office(Set<String> knownRuts, Logger logger) {
        this.knownRuts = Set.copyOf(Objects.requireNonNull(knownRuts, "knownRuts"));
        this.logger = Objects.requireNonNull(logger, "logger");
    }

    public static Office openOffice(Path registryFile, Logger logger) {
        Objects.requireNonNull(registryFile, "registryFile");
        Objects.requireNonNull(logger, "logger");
        byte[] bytes = readRegistryBytes(registryFile);
        Set<String> ruts = parseRegistryRuts(bytes, registryFile);
        return new Office(ruts, logger);
    }

    @Override
    public boolean confirmRut(Rut rut) {
        return knownRuts.contains(rut.value());
    }

    @Override
    public void announceEnrollment(StudentId id) {
        logger.info("student " + id.value() + " is enrolled");
    }

    private static byte[] readRegistryBytes(Path registryFile) {
        if (!Files.isRegularFile(registryFile)) {
            throw new IllegalArgumentException("registry file is missing: " + registryFile);
        }
        try {
            return Files.readAllBytes(registryFile);
        } catch (IOException ex) {
            throw new IllegalArgumentException("registry file could not be read: " + registryFile, ex);
        }
    }

    private static Set<String> parseRegistryRuts(byte[] bytes, Path registryFile) {
        List<Object> entries;
        try {
            entries = Json.readArray(bytes);
        } catch (JsonException ex) {
            throw new IllegalArgumentException("registry file must be one JSON array: " + registryFile, ex);
        }
        Set<String> ruts = new HashSet<>();
        for (Object entry : entries) {
            if (!(entry instanceof String raw)) {
                throw new IllegalArgumentException("registry entry must be a RUT string");
            }
            try {
                ruts.add(Rut.parse(raw).value());
            } catch (Fault fault) {
                throw new IllegalArgumentException("registry holds an invalid RUT: " + raw, fault);
            }
        }
        return ruts;
    }
}
