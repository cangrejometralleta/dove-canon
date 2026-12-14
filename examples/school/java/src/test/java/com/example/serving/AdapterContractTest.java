package com.example.serving;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.Compose;
import com.example.codec.Json;
import com.example.fakes.FrontDesk;
import com.example.fakes.Shelf;
import com.example.school.SchoolRules;
import com.example.serving.lambda.LambdaHandler;
import com.example.serving.lambda.LambdaHttpEvent;
import com.example.serving.lambda.LambdaHttpResult;
import com.example.serving.spring.SpringServer;
import com.example.serving.stdlib.StdlibServer;
import com.example.tokens.AccessTokens;
import com.example.transport.Libretto;
import com.example.transport.Request;
import com.example.transport.Server;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;

// AdapterContractTest Runs the identical HTTP contract across stdlib, spring and lambda.
class AdapterContractTest {

    @Test
    void stdlibAdapterAnswersTheFullContract() throws Exception {
        Libretto libretto = newLibretto();
        try (Server server = new StdlibServer(0, libretto)) {
            server.start();
            checkAdapterAnswersTheSameWay(new HttpInvoker(server.port()));
        }
    }

    @Test
    void springAdapterAnswersTheFullContract() throws Exception {
        Libretto libretto = newLibretto();
        try (Server server = new SpringServer(0, libretto)) {
            server.start();
            checkAdapterAnswersTheSameWay(new HttpInvoker(server.port()));
        }
    }

    @Test
    void lambdaAdapterAnswersTheFullContract() throws Exception {
        Libretto libretto = newLibretto();
        checkAdapterAnswersTheSameWay(new LambdaInvoker(new LambdaHandler(libretto)));
    }

    @Test
    void lambdaAdapterDecodesBase64BodiesAndGuardsUndecodableQueries() {
        LambdaHandler handler = new LambdaHandler(newLibretto());
        LambdaHttpResult issued = handler.handle(LambdaHttpEvent.of("POST", "/token", "", Map.of(), null, false));
        String token = (String) Json.readObject(issued.body().getBytes(StandardCharsets.UTF_8)).get("token");

        String courseJson = "{\"code\":\"CS201\",\"name\":\"Compilers\"}";
        String encoded = Base64.getEncoder().encodeToString(courseJson.getBytes(StandardCharsets.UTF_8));
        LambdaHttpResult created = handler.handle(LambdaHttpEvent.of(
                "POST", "/courses", "", Map.of("Authorization", "Bearer " + token), encoded, true));
        assertEquals(201, created.statusCode());
        assertEquals("application/json", created.headers().get("content-type"));
        assertTrue(created.body().contains("Compilers"));

        LambdaHttpResult badBase64 = handler.handle(LambdaHttpEvent.of(
                "POST", "/courses", "", Map.of("Authorization", "Bearer " + token), "%%%not-base64%%%", true));
        assertEquals(400, badBase64.statusCode());
        assertEquals("body is not valid JSON", errorOf(badBase64.body()));

        // Guard runs before query validation on undecodable query strings.
        LambdaHttpResult unauthUndecodable = handler.handle(
                LambdaHttpEvent.of("GET", "/students", "page=%ZZ", Map.of(), null, false));
        assertEquals(401, unauthUndecodable.statusCode());
        assertEquals("token is Invalid or Expired", errorOf(unauthUndecodable.body()));

        LambdaHttpResult authUndecodable = handler.handle(LambdaHttpEvent.of(
                "GET", "/students", "page=%ZZ", Map.of("Authorization", "Bearer " + token), null, false));
        assertEquals(400, authUndecodable.statusCode());
        assertEquals("page or size is not valid", errorOf(authUndecodable.body()));
    }

    private static void checkAdapterAnswersTheSameWay(Invoker invoker) throws Exception {
        // 1. Unknown route and trailing slash answer 404 BEFORE guard.
        WireReply trailing = invoker.send("GET", "/students/", "", Map.of(), "");
        assertEquals(404, trailing.status());
        assertEquals("route not Found", errorOf(trailing.body()));

        WireReply missing = invoker.send("DELETE", "/courses/1", "", Map.of(), "");
        assertEquals(404, missing.status());
        assertEquals("route not Found", errorOf(missing.body()));

        // 2. Guard rejects unauthenticated call before body/query/path validation.
        WireReply noAuth = invoker.send("GET", "/students", "page=%C0%AF", Map.of(), "");
        assertEquals(401, noAuth.status());
        assertEquals("token is Invalid or Expired", errorOf(noAuth.body()));

        // 3. Issue token (201) without auth.
        WireReply tokenReply = invoker.send("POST", "/token", "", Map.of(), "");
        assertEquals(201, tokenReply.status());
        String token = (String) Json.readObject(tokenReply.body().getBytes(StandardCharsets.UTF_8)).get("token");
        Map<String, String> auth = Map.of("Authorization", "bearer " + token);

        // 4. Open course and read it back.
        WireReply courseReply = invoker.send("POST", "/courses", "", auth, "{\"code\":\"CS101\",\"name\":\"Algorithms\"}");
        assertEquals(201, courseReply.status());
        WireReply gotCourse = invoker.send("GET", "/courses/01", "", auth, "");
        assertEquals(200, gotCourse.status());
        assertTrue(gotCourse.body().contains("\"code\":\"CS101\""));

        // 5. Enroll two students, check binary ordering and paging.
        assertEquals(
                201,
                invoker.send(
                                "POST",
                                "/students",
                                "",
                                auth,
                                "{\"rut\":\"11111111-1\",\"name\":\"zoe\",\"age\":22,\"courseId\":1}")
                        .status());
        assertEquals(
                201,
                invoker.send(
                                "POST",
                                "/students",
                                "",
                                auth,
                                "{\"rut\":\"12345678-5\",\"name\":\"Bruno\",\"age\":24,\"courseId\":1}")
                        .status());

        // Duplicate RUT -> 409, Unregistered RUT -> 422
        WireReply dup = invoker.send(
                "POST",
                "/students",
                "",
                auth,
                "{\"rut\":\"11111111-1\",\"name\":\"Clone\",\"age\":22,\"courseId\":1}");
        assertEquals(409, dup.status());
        assertEquals("rut is already Registered", errorOf(dup.body()));

        WireReply unreg = invoker.send(
                "POST",
                "/students",
                "",
                auth,
                "{\"rut\":\"22222222-2\",\"name\":\"Ghost\",\"age\":22,\"courseId\":1}");
        assertEquals(422, unreg.status());
        assertEquals("rut is not in the Registry", errorOf(unreg.body()));

        // Repeated key takes first value; unknown key ignored; binary order puts Bruno before zoe.
        WireReply paged = invoker.send("GET", "/students", "page=0&page=bad&size=1&extra=1", auth, "");
        assertEquals(200, paged.status());
        List<Object> pageRows = Json.readArray(paged.body().getBytes(StandardCharsets.UTF_8));
        assertEquals(1, pageRows.size());
        assertTrue(paged.body().contains("Bruno"));

        // Undecodable UTF-8 query string -> 400 Page is Invalid across every adapter.
        WireReply undecodable = invoker.send("GET", "/students", "page=%C0%AF", auth, "");
        assertEquals(400, undecodable.status());
        assertEquals("page or size is not valid", errorOf(undecodable.body()));

        // Beyond 64-bit path id -> 404 Student Unknown, never 400.
        WireReply beyond64 = invoker.send("GET", "/students/99999999999999999999999999", "", auth, "");
        assertEquals(404, beyond64.status());
        assertEquals("student not Found", errorOf(beyond64.body()));

        // Oversized body (> 1 MiB) -> 400 Body is Broken.
        String huge = "{\"code\":\"" + "a".repeat(Request.MAX_BODY_BYTES + 16) + "\",\"name\":\"Big\"}";
        WireReply tooLarge = invoker.send("POST", "/courses", "", auth, huge);
        assertEquals(400, tooLarge.status());
        assertEquals("body is not valid JSON", errorOf(tooLarge.body()));

        // Rewrite and Delete (204 with empty body, then 404).
        WireReply rewritten = invoker.send(
                "PUT",
                "/students/1",
                "",
                auth,
                "{\"rut\":\"11111111-1\",\"name\":\"Zoe Updated\",\"age\":23,\"courseId\":1}");
        assertEquals(200, rewritten.status());
        assertTrue(rewritten.body().contains("Zoe Updated"));

        WireReply deleted = invoker.send("DELETE", "/students/1", "", auth, "");
        assertEquals(204, deleted.status());
        assertEquals("", deleted.body());

        WireReply deletedAgain = invoker.send("DELETE", "/students/1", "", auth, "");
        assertEquals(404, deletedAgain.status());
        assertEquals("student not Found", errorOf(deletedAgain.body()));
    }

    private static Libretto newLibretto() {
        Shelf shelf = new Shelf();
        FrontDesk frontDesk = new FrontDesk("11111111-1", "12345678-5");
        Clock fixed = Clock.fixed(Instant.ofEpochSecond(1_700_000_000L), ZoneOffset.UTC);
        AccessTokens tokens = new AccessTokens("contract-secret", 600, fixed);
        return Compose.composeSchool(
                new SchoolRules(18),
                shelf,
                shelf,
                frontDesk,
                frontDesk,
                tokens,
                Logger.getLogger("test.contract"));
    }

    private static String errorOf(String jsonBody) {
        return (String) Json.readObject(jsonBody.getBytes(StandardCharsets.UTF_8)).get("error");
    }

    private record WireReply(int status, String body) {}

    private interface Invoker {
        WireReply send(String method, String path, String query, Map<String, String> headers, String body)
                throws Exception;
    }

    private static final class HttpInvoker implements Invoker {
        private final HttpClient client = HttpClient.newHttpClient();
        private final int port;

        HttpInvoker(int port) {
            this.port = port;
        }

        @Override
        public WireReply send(String method, String path, String query, Map<String, String> headers, String body)
                throws Exception {
            String full = "http://127.0.0.1:" + port + path + (query == null || query.isEmpty() ? "" : "?" + query);
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(full));
            for (Map.Entry<String, String> h : headers.entrySet()) {
                builder.header(h.getKey(), h.getValue());
            }
            HttpRequest.BodyPublisher publisher = body == null || body.isEmpty()
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8);
            builder.method(method, publisher);
            HttpResponse<String> response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            return new WireReply(response.statusCode(), response.body());
        }
    }

    private static final class LambdaInvoker implements Invoker {
        private final LambdaHandler handler;

        LambdaInvoker(LambdaHandler handler) {
            this.handler = handler;
        }

        @Override
        public WireReply send(String method, String path, String query, Map<String, String> headers, String body) {
            LambdaHttpResult result = handler.handle(LambdaHttpEvent.of(method, path, query, headers, body, false));
            return new WireReply(result.statusCode(), result.body());
        }
    }
}
