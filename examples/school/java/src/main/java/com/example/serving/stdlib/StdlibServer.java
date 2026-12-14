package com.example.serving.stdlib;

import com.example.app.Statuses;
import com.example.serving.Reading;
import com.example.transport.Libretto;
import com.example.transport.Response;
import com.example.transport.Server;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// StdlibServer Mounts a Libretto on the JDK's own com.sun.net.httpserver.HttpServer.
public final class StdlibServer implements Server {
    private final int requestedPort;
    private final Libretto libretto;
    private HttpServer server;
    private ExecutorService executor;

    public StdlibServer(int port, Libretto libretto) {
        this.requestedPort = port;
        this.libretto = Objects.requireNonNull(libretto, "libretto");
    }

    @Override
    public String name() {
        return "stdlib";
    }

    @Override
    public int port() {
        if (server == null) {
            return requestedPort;
        }
        return server.getAddress().getPort();
    }

    @Override
    public void start() {
        try {
            server = HttpServer.create(new InetSocketAddress(requestedPort), 0);
            executor = Executors.newVirtualThreadPerTaskExecutor();
            server.setExecutor(executor);
            server.createContext("/", this::handleExchange);
            server.start();
        } catch (IOException ex) {
            throw new UncheckedIOException("failed to start stdlib server", ex);
        }
    }

    @Override
    public void close() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
        if (executor != null) {
            executor.close();
            executor = null;
        }
    }

    private void handleExchange(HttpExchange exchange) throws IOException {
        try (exchange) {
            URI uri = exchange.getRequestURI();
            Reading.BodySlice body = Reading.readBoundedBody(exchange.getRequestBody());
            Response response = Reading.dispatch(
                    libretto,
                    exchange.getRequestMethod(),
                    uri.getRawPath(),
                    uri.getRawQuery(),
                    extractHeaders(exchange.getRequestHeaders()),
                    body.bytes(),
                    body.tooLarge());
            writeResponse(exchange, response);
        }
    }

    private static Map<String, String> extractHeaders(Headers raw) {
        Map<String, String> headers = new LinkedHashMap<>();
        for (Map.Entry<String, List<String>> entry : raw.entrySet()) {
            List<String> values = entry.getValue();
            if (values != null && !values.isEmpty()) {
                headers.put(entry.getKey(), values.get(0));
            }
        }
        return headers;
    }

    private static void writeResponse(HttpExchange exchange, Response response) throws IOException {
        if (response.status() == Statuses.NO_CONTENT) {
            exchange.sendResponseHeaders(Statuses.NO_CONTENT, -1);
            return;
        }
        byte[] bytes = response.bodyBytes();
        exchange.getResponseHeaders().set("Content-Type", response.contentType());
        exchange.sendResponseHeaders(response.status(), bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }
}
