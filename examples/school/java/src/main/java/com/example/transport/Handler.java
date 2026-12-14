package com.example.transport;

// Handler Answers with a value to encode or throws a Fault.
@FunctionalInterface
public interface Handler {
    Object handle(Request request);
}
