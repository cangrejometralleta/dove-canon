package com.example.app;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.faults.Fault;
import com.example.faults.Kind;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.transport.Request;
import com.example.wire.CourseBody;
import com.example.wire.StudentBody;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

// ValidationAndStatusTest Pins status mapping, path parsing, strict JSON body reading and paging.
class ValidationAndStatusTest {
    @Test
    void readFaultStatusMapsEveryKindToItsSpelledHttpNumber() {
        assertEquals(400, Statuses.statusOf(Kind.INVALID));
        assertEquals(401, Statuses.statusOf(Kind.UNAUTHORIZED));
        assertEquals(404, Statuses.statusOf(Kind.NOT_FOUND));
        assertEquals(409, Statuses.statusOf(Kind.CONFLICT));
        assertEquals(422, Statuses.statusOf(Kind.UNPROCESSABLE));
        assertEquals(503, Statuses.statusOf(Kind.UNAVAILABLE));

        Answers.FailureAnswer controlled = Answers.answerFailure(Errors.RUT_TAKEN);
        assertEquals(409, controlled.status());
        assertEquals("rut is already Registered", controlled.body().error());

        Answers.FailureAnswer uncontrolled = Answers.answerFailure(new IllegalStateException("H2 driver exploded"));
        assertEquals(500, uncontrolled.status());
        assertEquals("internal error", uncontrolled.body().error());
    }

    @Test
    void readPathNumberWantsAPositiveWholeNumber() {
        assertEquals(12L, Validation.readPathNumber(pathRequest("012"), "id"));
        assertEquals(1L, Validation.readPathNumber(pathRequest("1"), "id"));
        assertEquals(-1L, Validation.readPathNumber(pathRequest("9999999999999999999999999"), "id"));

        for (String bad : List.of("", "0", "00", "-1", "+1", "abc", "1.0", "12 ")) {
            Fault fault = assertThrows(Fault.class, () -> Validation.readPathNumber(pathRequest(bad), "id"));
            assertEquals(Errors.PATH_IS_BROKEN, fault);
        }
    }

    @Test
    void readJsonBodyRefusesAnythingButOneWholeObject() {
        StudentBody validStudent = Validation.readStudentBody(
                bodyRequest("{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18,\"courseId\":1}"));
        assertEquals("11111111-1", validStudent.rut());
        assertEquals(18L, validStudent.age());

        CourseBody validCourse = Validation.readCourseBody(
                bodyRequest("{\"code\":\"CS101\",\"name\":\"Algorithms\"}"));
        assertEquals("CS101", validCourse.code());

        List<String> badStudentBodies = List.of(
                "",
                "[]",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":null,\"courseId\":1}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18.0,\"courseId\":1}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":1e2,\"courseId\":1}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":\"18\",\"courseId\":1}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18,\"courseId\":1,\"id\":9}",
                "{\"rut\":\"11111111-1\",\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18,\"courseId\":1}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":18,\"courseId\":1}{}",
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":99999999999999999999,\"courseId\":1}");
        for (String bad : badStudentBodies) {
            Fault fault = assertThrows(Fault.class, () -> Validation.readStudentBody(bodyRequest(bad)), bad);
            assertEquals(Errors.BODY_IS_BROKEN, fault);
        }

        Request oversized = new Request(
                "POST", "/courses", Map.of(), Map.of(), Map.of(), new byte[0], true, false);
        assertEquals(Errors.BODY_IS_BROKEN, assertThrows(Fault.class, () -> Validation.readCourseBody(oversized)));
    }

    @Test
    void readPageRequestHandlesDefaultsWindowsOverflowAndInvalidInputs() {
        assertFalse(Validation.readPageRequest(Request.of("GET", "/students")).bounded());

        Page pageOnly = Validation.readPageRequest(queryRequest(Map.of("page", List.of("2")), false));
        assertEquals(2L, pageOnly.number());
        assertEquals(10L, pageOnly.size());

        Page sizeOnly = Validation.readPageRequest(queryRequest(Map.of("size", List.of("5")), false));
        assertEquals(0L, sizeOnly.number());
        assertEquals(5L, sizeOnly.size());

        Page repeatedFirstWins = Validation.readPageRequest(
                queryRequest(Map.of("page", List.of("1", "bad"), "size", List.of("3", "0"), "extra", List.of("x")), false));
        assertEquals(1L, repeatedFirstWins.number());
        assertEquals(3L, repeatedFirstWins.size());

        Page hugePage = Validation.readPageRequest(
                queryRequest(Map.of("page", List.of("9999999999999999999999999"), "size", List.of("10")), false));
        assertTrue(hugePage.beyondRange());

        assertThrows(
                Fault.class,
                () -> Validation.readPageRequest(
                        queryRequest(Map.of("page", List.of("9999999999999999999999999"), "size", List.of("abc")), false)));

        for (String bad : List.of("", "+1", "-1", "1e1", " 1", "0x1", "abc")) {
            assertEquals(
                    Errors.PAGE_IS_INVALID,
                    assertThrows(
                            Fault.class,
                            () -> Validation.readPageRequest(queryRequest(Map.of("page", List.of(bad)), false))));
            assertEquals(
                    Errors.PAGE_IS_INVALID,
                    assertThrows(
                            Fault.class,
                            () -> Validation.readPageRequest(queryRequest(Map.of("size", List.of(bad)), false))));
        }

        assertEquals(
                Errors.PAGE_IS_INVALID,
                assertThrows(
                        Fault.class,
                        () -> Validation.readPageRequest(queryRequest(Map.of("size", List.of("0")), false))));

        assertEquals(
                Errors.PAGE_IS_INVALID,
                assertThrows(
                        Fault.class, () -> Validation.readPageRequest(queryRequest(Map.of(), true))));
    }

    private static Request pathRequest(String id) {
        return new Request("GET", "/students/" + id, Map.of("id", id), Map.of(), Map.of(), new byte[0], false, false);
    }

    private static Request bodyRequest(String json) {
        return new Request(
                "POST",
                "/students",
                Map.of(),
                Map.of(),
                Map.of(),
                json.getBytes(StandardCharsets.UTF_8),
                false,
                false);
    }

    private static Request queryRequest(Map<String, List<String>> query, boolean broken) {
        return new Request("GET", "/students", Map.of(), query, Map.of(), new byte[0], false, broken);
    }
}
