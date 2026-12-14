package com.example.handler;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.Compose;
import com.example.codec.Json;
import com.example.fakes.FrontDesk;
import com.example.fakes.Shelf;
import com.example.school.Errors;
import com.example.school.SchoolRules;
import com.example.serving.Reading;
import com.example.tokens.AccessTokens;
import com.example.transport.Libretto;
import com.example.transport.Response;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

// SchoolHandlerTest Pins all nine routes, guard precedence and all fourteen faults at the HTTP edge.
class SchoolHandlerTest {
    private Shelf shelf;
    private FrontDesk frontDesk;
    private Libretto libretto;
    private String token;

    @BeforeEach
    void setUp() {
        shelf = new Shelf();
        frontDesk = new FrontDesk("11111111-1", "12345678-5");
        Clock fixed = Clock.fixed(Instant.ofEpochSecond(1_700_000_000L), ZoneOffset.UTC);
        AccessTokens tokens = new AccessTokens("handler-secret", 600, fixed);
        libretto = Compose.composeSchool(
                new SchoolRules(18),
                shelf,
                shelf,
                frontDesk,
                frontDesk,
                tokens,
                Logger.getLogger("test.handler"));
        Response issued = dispatch("POST", "/token", "", Map.of(), "");
        token = (String) Json.readObject(issued.bodyBytes()).get("token");
    }

    @Test
    void eachRouteAnswersWithItsDeclaredStatus() {
        assertEquals(201, dispatch("POST", "/token", "", Map.of(), "").status());
        assertEquals(200, dispatch("GET", "/courses", "", bearer(), "").status());
        assertEquals(201, dispatch("POST", "/courses", "", bearer(), "{\"code\":\"CS101\",\"name\":\"Algorithms\"}").status());
        assertEquals(200, dispatch("GET", "/courses/1", "", bearer(), "").status());
        assertEquals(200, dispatch("GET", "/students", "", bearer(), "").status());
        assertEquals(
                201,
                dispatch(
                                "POST",
                                "/students",
                                "",
                                bearer(),
                                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":22,\"courseId\":1}")
                        .status());
        assertEquals(200, dispatch("GET", "/students/1", "", bearer(), "").status());
        assertEquals(
                200,
                dispatch(
                                "PUT",
                                "/students/1",
                                "",
                                bearer(),
                                "{\"rut\":\"12345678-5\",\"name\":\"Grace\",\"age\":30,\"courseId\":1}")
                        .status());
        Response deleted = dispatch("DELETE", "/students/1", "", bearer(), "");
        assertEquals(204, deleted.status());
        assertEquals(0, deleted.bodyBytes().length);
    }

    @Test
    void everyRouteButTheTokenRefusesAnUnnamedCaller() {
        List<String[]> guardedRoutes = List.of(
                new String[] {"GET", "/students"},
                new String[] {"POST", "/students"},
                new String[] {"GET", "/students/abc"},
                new String[] {"PUT", "/students/abc"},
                new String[] {"DELETE", "/students/abc"},
                new String[] {"GET", "/courses"},
                new String[] {"POST", "/courses"},
                new String[] {"GET", "/courses/abc"});

        for (String[] route : guardedRoutes) {
            Response resp = dispatch(route[0], route[1], "page=bad", Map.of(), "not-json");
            assertFailure(resp, 401, "token is Invalid or Expired");
        }

        // Scheme name is case-insensitive.
        Response lowerScheme = dispatch("GET", "/students", "", Map.of("Authorization", "bearer " + token), "");
        assertEquals(200, lowerScheme.status());
    }

    @Test
    void eachFaultReachesTheEdgeWhole() {
        // Seed course 1 and student 1.
        dispatch("POST", "/courses", "", bearer(), "{\"code\":\"CS101\",\"name\":\"Algorithms\"}");
        dispatch(
                "POST",
                "/students",
                "",
                bearer(),
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":22,\"courseId\":1}");

        // 1. Name is Empty (400)
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"12345678-5\",\"name\":\"   \",\"age\":22,\"courseId\":1}"),
                400,
                "name is Empty");
        // 2. Code is Empty (400)
        assertFailure(
                dispatch("POST", "/courses", "", bearer(), "{\"code\":\"  \",\"name\":\"Math\"}"),
                400,
                "code is Empty");
        // 3. RUT is Invalid (400)
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"11111111-9\",\"name\":\"Grace\",\"age\":22,\"courseId\":1}"),
                400,
                "rut Fails its Check Digit");
        // 4. Age is too Low (400)
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"12345678-5\",\"name\":\"Grace\",\"age\":17,\"courseId\":1}"),
                400,
                "age Must be 18 or more");
        // 5. Page is Invalid (400)
        assertFailure(
                dispatch("GET", "/students", "page=+1", bearer(), ""),
                400,
                "page or size is not valid");
        // 6. Body is Broken (400)
        assertFailure(
                dispatch("POST", "/courses", "", bearer(), "{\"code\":\"CS101\"}"),
                400,
                "body is not valid JSON");
        // 7. Path is Broken (400)
        assertFailure(
                dispatch("GET", "/students/0", "", bearer(), ""),
                400,
                "path Holds no valid Identity");
        // 8. Token is Invalid (401)
        assertFailure(
                dispatch("GET", "/students", "", Map.of("Authorization", "Bearer bad.token"), ""),
                401,
                "token is Invalid or Expired");
        // 9. Student Unknown (404)
        assertFailure(
                dispatch("GET", "/students/999", "", bearer(), ""),
                404,
                "student not Found");
        // 10. Course Unknown (404)
        assertFailure(
                dispatch("GET", "/courses/999", "", bearer(), ""),
                404,
                "course not Found");
        // 11. Route Unknown (404, before guard)
        assertFailure(
                dispatch("GET", "/students/", "", Map.of(), ""),
                404,
                "route not Found");
        // 12. RUT Taken (409)
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"11111111-1\",\"name\":\"Dup\",\"age\":22,\"courseId\":1}"),
                409,
                "rut is already Registered");
        // 13. RUT Unregistered (422)
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"22222222-2\",\"name\":\"Ghost\",\"age\":22,\"courseId\":1}"),
                422,
                "rut is not in the Registry");
        // 14. Registry Unavailable (503)
        frontDesk.failRegistryWith(Errors.REGISTRY_UNAVAILABLE);
        assertFailure(
                dispatch(
                        "POST",
                        "/students",
                        "",
                        bearer(),
                        "{\"rut\":\"12345678-5\",\"name\":\"Grace\",\"age\":22,\"courseId\":1}"),
                503,
                "registry cannot Answer now");
    }

    @Test
    void enrolmentSurvivesAFailedAnnouncement() {
        dispatch("POST", "/courses", "", bearer(), "{\"code\":\"CS101\",\"name\":\"Algorithms\"}");
        frontDesk.failNoticeWith(new RuntimeException("broker down"));

        Response created = dispatch(
                "POST",
                "/students",
                "",
                bearer(),
                "{\"rut\":\"11111111-1\",\"name\":\"Ada\",\"age\":22,\"courseId\":1}");
        assertEquals(201, created.status());
        assertTrue(new String(created.bodyBytes(), StandardCharsets.UTF_8).contains("\"id\":1"));
    }

    @Test
    void uncontrolledErrorAnswers500WithoutLeakingDriverMessage() {
        shelf.failNextWith(new IllegalStateException("org.h2.jdbc.JdbcSQLNonTransientException: secret"));
        Response resp = dispatch("GET", "/students", "", bearer(), "");
        assertFailure(resp, 500, "internal error");
    }

    private Map<String, String> bearer() {
        return Map.of("Authorization", "Bearer " + token);
    }

    private Response dispatch(String method, String path, String query, Map<String, String> headers, String body) {
        return Reading.dispatch(
                libretto, method, path, query, headers, body.getBytes(StandardCharsets.UTF_8), false);
    }

    private static void assertFailure(Response response, int expectedStatus, String expectedReason) {
        assertEquals(expectedStatus, response.status());
        assertEquals("application/json", response.contentType());
        Map<String, Object> body = Json.readObject(response.bodyBytes());
        assertEquals(expectedReason, body.get("error"));
    }
}
