package com.example.transport;

// Server Represents any HTTP listener that mounts a Libretto.
public interface Server extends AutoCloseable {
    String name();

    int port();

    void start();

    @Override
    void close();
}
