package com.example.app;

import com.example.codec.Json;
import com.example.codec.JsonException;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.transport.Request;
import com.example.wire.CourseBody;
import com.example.wire.StudentBody;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

// Validation Reads untrusted path, query and JSON body values into typed shapes.
public final class Validation {
    private static final long UNHOLDABLE_ID = -1L;
    private static final Set<String> STUDENT_KEYS = Set.of("rut", "name", "age", "courseId");
    private static final Set<String> COURSE_KEYS = Set.of("code", "name");

    private Validation() {}

    public static long readPathNumber(Request request, String paramName) {
        String raw = request.pathParam(paramName);
        if (!isAsciiDigits(raw)) {
            throw Errors.PATH_IS_BROKEN;
        }
        String trimmed = stripLeadingZeros(raw);
        if (trimmed.isEmpty()) {
            throw Errors.PATH_IS_BROKEN;
        }
        try {
            return Long.parseLong(trimmed);
        } catch (NumberFormatException ex) {
            return UNHOLDABLE_ID;
        }
    }

    public static Page readPageRequest(Request request) {
        if (request.queryBroken()) {
            throw Errors.PAGE_IS_INVALID;
        }
        Optional<String> rawPage = request.firstQuery("page");
        Optional<String> rawSize = request.firstQuery("size");
        if (rawPage.isEmpty() && rawSize.isEmpty()) {
            return Page.all();
        }
        ParsedCount page = parsePageCount(rawPage, Page.DEFAULT_NUMBER, 0L);
        ParsedCount size = parsePageCount(rawSize, Page.DEFAULT_SIZE, 1L);
        if (page.beyondRange() || size.beyondRange()) {
            return Page.emptyWindow();
        }
        return Page.of(page.value(), size.value());
    }

    public static StudentBody readStudentBody(Request request) {
        Map<String, Object> fields = readJsonObject(request);
        if (!fields.keySet().equals(STUDENT_KEYS)) {
            throw Errors.BODY_IS_BROKEN;
        }
        String rut = requireString(fields, "rut");
        String name = requireString(fields, "name");
        long age = requireInt64(fields, "age");
        long courseId = requireInt64(fields, "courseId");
        return new StudentBody(rut, name, age, courseId);
    }

    public static CourseBody readCourseBody(Request request) {
        Map<String, Object> fields = readJsonObject(request);
        if (!fields.keySet().equals(COURSE_KEYS)) {
            throw Errors.BODY_IS_BROKEN;
        }
        String code = requireString(fields, "code");
        String name = requireString(fields, "name");
        return new CourseBody(code, name);
    }

    public static Map<String, Object> readJsonObject(Request request) {
        byte[] bytes = request.body();
        if (request.bodyTooLarge() || bytes.length > Request.MAX_BODY_BYTES) {
            throw Errors.BODY_IS_BROKEN;
        }
        try {
            return Json.readObject(bytes);
        } catch (JsonException ex) {
            throw Errors.BODY_IS_BROKEN;
        }
    }

    private record ParsedCount(long value, boolean beyondRange) {}

    private static ParsedCount parsePageCount(Optional<String> rawOpt, long fallback, long minValue) {
        if (rawOpt.isEmpty()) {
            return new ParsedCount(fallback, false);
        }
        String raw = rawOpt.get();
        if (!isAsciiDigits(raw)) {
            throw Errors.PAGE_IS_INVALID;
        }
        String trimmed = stripLeadingZeros(raw);
        if (trimmed.isEmpty()) {
            if (0L < minValue) {
                throw Errors.PAGE_IS_INVALID;
            }
            return new ParsedCount(0L, false);
        }
        try {
            long value = Long.parseLong(trimmed);
            if (value < minValue) {
                throw Errors.PAGE_IS_INVALID;
            }
            return new ParsedCount(value, false);
        } catch (NumberFormatException ex) {
            return new ParsedCount(0L, true);
        }
    }

    private static String requireString(Map<String, Object> fields, String key) {
        Object value = fields.get(key);
        if (!(value instanceof String text)) {
            throw Errors.BODY_IS_BROKEN;
        }
        return text;
    }

    private static long requireInt64(Map<String, Object> fields, String key) {
        Object value = fields.get(key);
        if (!(value instanceof Long number)) {
            throw Errors.BODY_IS_BROKEN;
        }
        return number;
    }

    private static boolean isAsciiDigits(String text) {
        if (text == null || text.isEmpty()) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch < '0' || ch > '9') {
                return false;
            }
        }
        return true;
    }

    private static String stripLeadingZeros(String digits) {
        int index = 0;
        while (index < digits.length() && digits.charAt(index) == '0') {
            index++;
        }
        return digits.substring(index);
    }
}
