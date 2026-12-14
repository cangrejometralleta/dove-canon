package com.example;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.codec.Json;
import com.example.fakes.FrontDesk;
import com.example.fakes.Shelf;
import com.example.school.SchoolRules;
import com.example.serving.lambda.LambdaHandler;
import com.example.serving.lambda.LambdaHttpEvent;
import com.example.serving.lambda.LambdaHttpResult;
import com.example.serving.stdlib.StdlibServer;
import com.example.tokens.AccessTokens;
import com.example.transport.Libretto;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;

// ComposeTest Proves explicit DI runs the same Libretto across stdlib and Lambda without a database.
class ComposeTest {
    @Test
    void explicitDependencyInjectionRunsTheSameLibrettoThroughStdlibAndLambda() throws Exception {
        Shelf shelf = new Shelf();
        FrontDesk frontDesk = new FrontDesk("11111111-1");
        Clock fixedClock = Clock.fixed(Instant.ofEpochSecond(1_700_000_000L), ZoneOffset.UTC);
        AccessTokens tokens = new AccessTokens("compose-secret", 600, fixedClock);
        Libretto libretto = Compose.composeSchool(
                new SchoolRules(18),
                shelf,
                shelf,
                frontDesk,
                frontDesk,
                tokens,
                Logger.getLogger("test.compose"));

        LambdaHandler lambda = new LambdaHandler(libretto);
        LambdaHttpResult tokenResult = lambda.handle(
                LambdaHttpEvent.of("POST", "/token", "", Map.of(), null, false));
        assertEquals(201, tokenResult.statusCode());
        String token = (String) Json.readObject(tokenResult.body().getBytes(StandardCharsets.UTF_8)).get("token");

        LambdaHttpResult createdCourse = lambda.handle(LambdaHttpEvent.of(
                "POST",
                "/courses",
                "",
                Map.of("Authorization", "Bearer " + token),
                "{\"code\":\"CS101\",\"name\":\"Algorithms\"}",
                false));
        assertEquals(201, createdCourse.statusCode());

        try (StdlibServer server = new StdlibServer(0, libretto)) {
            server.start();
            HttpClient client = HttpClient.newHttpClient();
            String baseUrl = "http://127.0.0.1:" + server.port();

            HttpRequest enrollReq = HttpRequest.newBuilder(URI.create(baseUrl + "/students"))
                    .header("Authorization", "Bearer " + token)
                    .POST(HttpRequest.BodyPublishers.ofString(
                            "{\"rut\":\"11111111-1\",\"name\":\"Ada Lovelace\",\"age\":22,\"courseId\":1}"))
                    .build();
            HttpResponse<String> enrolled = client.send(enrollReq, HttpResponse.BodyHandlers.ofString());
            assertEquals(201, enrolled.statusCode());

            LambdaHttpResult listedThroughLambda = lambda.handle(LambdaHttpEvent.of(
                    "GET",
                    "/students",
                    "",
                    Map.of("Authorization", "Bearer " + token),
                    null,
                    false));
            assertEquals(200, listedThroughLambda.statusCode());
            List<Object> rows = Json.readArray(listedThroughLambda.body().getBytes(StandardCharsets.UTF_8));
            assertEquals(1, rows.size());
            assertTrue(listedThroughLambda.body().contains("Ada Lovelace"));
            assertEquals(1, frontDesk.announced().size());
        }
    }
}
