package com.example.app;

import com.example.school.Rut;

// RutRegistry Confirms whether a syntactically valid RUT belongs to a real person.
public interface RutRegistry {
    boolean confirmRut(Rut rut);
}
