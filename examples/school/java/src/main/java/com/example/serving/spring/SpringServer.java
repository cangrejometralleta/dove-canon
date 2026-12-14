package com.example.serving.spring;

import com.example.app.Statuses;
import com.example.serving.Reading;
import com.example.transport.Libretto;
import com.example.transport.Response;
import com.example.transport.Server;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.boot.web.servlet.context.AnnotationConfigServletWebServerApplicationContext;
import org.springframework.boot.web.servlet.server.ServletWebServerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// SpringServer Is the only package importing Spring and Jakarta Servlet.
public final class SpringServer implements Server {
    private final int requestedPort;
    private final Libretto libretto;
    private AnnotationConfigServletWebServerApplicationContext context;

    public SpringServer(int port, Libretto libretto) {
        this.requestedPort = port;
        this.libretto = Objects.requireNonNull(libretto, "libretto");
    }

    @Override
    public String name() {
        return "spring";
    }

    @Override
    public int port() {
        if (context == null || context.getWebServer() == null) {
            return requestedPort;
        }
        return context.getWebServer().getPort();
    }

    @Override
    public void start() {
        AnnotationConfigServletWebServerApplicationContext ctx =
                new AnnotationConfigServletWebServerApplicationContext();
        ctx.registerBean("schoolWebConfig", WebConfig.class, () -> new WebConfig(requestedPort, libretto));
        ctx.refresh();
        this.context = ctx;
    }

    @Override
    public void close() {
        if (context != null) {
            context.close();
            context = null;
        }
    }

    @Configuration(proxyBeanMethods = false)
    static class WebConfig {
        private final int port;
        private final Libretto libretto;

        WebConfig(int port, Libretto libretto) {
            this.port = port;
            this.libretto = libretto;
        }

        @Bean
        ServletWebServerFactory servletWebServerFactory() {
            return new TomcatServletWebServerFactory(port);
        }

        @Bean
        ServletRegistrationBean<HttpServlet> schoolDispatchServlet() {
            ServletRegistrationBean<HttpServlet> registration =
                    new ServletRegistrationBean<>(new DispatchServlet(libretto), "/*");
            registration.setName("schoolDispatch");
            registration.setLoadOnStartup(1);
            return registration;
        }
    }

    private static final class DispatchServlet extends HttpServlet {
        private final Libretto libretto;

        DispatchServlet(Libretto libretto) {
            this.libretto = libretto;
        }

        @Override
        protected void service(HttpServletRequest req, HttpServletResponse resp) throws IOException {
            Reading.BodySlice body = Reading.readBoundedBody(req.getInputStream());
            Response response = Reading.dispatch(
                    libretto,
                    req.getMethod(),
                    req.getRequestURI(),
                    req.getQueryString(),
                    extractHeaders(req),
                    body.bytes(),
                    body.tooLarge());
            writeResponse(resp, response);
        }

        private static Map<String, String> extractHeaders(HttpServletRequest req) {
            Map<String, String> headers = new LinkedHashMap<>();
            Enumeration<String> names = req.getHeaderNames();
            if (names == null) {
                return headers;
            }
            while (names.hasMoreElements()) {
                String name = names.nextElement();
                String value = req.getHeader(name);
                if (value != null) {
                    headers.put(name, value);
                }
            }
            return headers;
        }

        private static void writeResponse(HttpServletResponse resp, Response response) throws IOException {
            if (response.status() == Statuses.NO_CONTENT) {
                resp.setStatus(Statuses.NO_CONTENT);
                return;
            }
            byte[] bytes = response.bodyBytes();
            resp.setStatus(response.status());
            resp.setContentType(response.contentType());
            resp.setContentLength(bytes.length);
            try (OutputStream out = resp.getOutputStream()) {
                out.write(bytes);
            }
        }
    }
}
