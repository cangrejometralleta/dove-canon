package com.example.wire;

// FailureView Carries the declared reason of a failure over the wire.
public record FailureView(String error) {}
