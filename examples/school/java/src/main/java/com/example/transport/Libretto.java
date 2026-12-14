package com.example.transport;

import java.util.List;
import java.util.Objects;

// Libretto Holds the complete table of routes a serving adapter mounts.
public record Libretto(List<Route> routes) {

    public Libretto {
        Objects.requireNonNull(routes, "routes");
        routes = List.copyOf(routes);
    }
}
