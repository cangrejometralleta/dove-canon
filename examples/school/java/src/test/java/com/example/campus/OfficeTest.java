package com.example.campus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.school.Rut;
import com.example.school.StudentId;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

// OfficeTest Pins registry startup validation, RUT confirmation and enrollment announcement format.
class OfficeTest {
    @Test
    void openOfficeAcceptsEmptyDuplicateAndMixedCaseRutsAndAnnouncesByIdOnly(@TempDir Path dir)
            throws IOException {
        Path emptyFile = dir.resolve("empty.json");
        Files.writeString(emptyFile, "[]");
        Office emptyOffice = Office.openOffice(emptyFile, Logger.getAnonymousLogger());
        assertFalse(emptyOffice.confirmRut(Rut.parse("11111111-1")));

        Path registryFile = dir.resolve("registry.json");
        Files.writeString(registryFile, "[\"11111111-1\", \"11111111-1\", \"6-K\"]");

        List<String> messages = new ArrayList<>();
        Logger logger = Logger.getAnonymousLogger();
        logger.setUseParentHandlers(false);
        logger.addHandler(new Handler() {
            @Override
            public void publish(LogRecord record) {
                messages.add(record.getMessage());
            }

            @Override
            public void flush() {}

            @Override
            public void close() {}
        });

        Office office = Office.openOffice(registryFile, logger);
        assertTrue(office.confirmRut(Rut.parse("11111111-1")));
        assertTrue(office.confirmRut(Rut.parse("6-k")));
        assertFalse(office.confirmRut(Rut.parse("22222222-2")));

        office.announceEnrollment(new StudentId(42));
        assertEquals(List.of("student 42 is enrolled"), messages);
    }

    @Test
    void openOfficeStopsOnWhatItCannotTrust(@TempDir Path dir) throws IOException {
        Logger logger = Logger.getAnonymousLogger();
        assertThrows(IllegalArgumentException.class, () -> Office.openOffice(dir.resolve("missing.json"), logger));

        List<String> invalidPayloads = List.of(
                "",
                "{}",
                "[] []",
                "[123]",
                "[null]",
                "[\"11111111-2\"]",
                "[\"not-a-rut\"]");
        for (int i = 0; i < invalidPayloads.size(); i++) {
            Path file = dir.resolve("bad-" + i + ".json");
            Files.writeString(file, invalidPayloads.get(i));
            assertThrows(IllegalArgumentException.class, () -> Office.openOffice(file, logger), invalidPayloads.get(i));
        }
    }
}
