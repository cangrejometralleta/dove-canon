package com.example.fakes;

import com.example.app.EnrollmentNotifier;
import com.example.app.RutRegistry;
import com.example.school.Rut;
import com.example.school.StudentId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

// FrontDesk Is an in-memory fake implementing both RutRegistry and EnrollmentNotifier.
public final class FrontDesk implements RutRegistry, EnrollmentNotifier {
    private final Set<String> knownRuts = new HashSet<>();
    private final List<String> checkedRuts = new ArrayList<>();
    private final List<StudentId> announced = new ArrayList<>();
    private RuntimeException registryError;
    private RuntimeException noticeError;

    public FrontDesk(String... ruts) {
        for (String rut : ruts) {
            knownRuts.add(Rut.parse(rut).value());
        }
    }

    public void failRegistryWith(RuntimeException error) {
        this.registryError = error;
    }

    public void failNoticeWith(RuntimeException error) {
        this.noticeError = error;
    }

    public List<String> checkedRuts() {
        return List.copyOf(checkedRuts);
    }

    public List<StudentId> announced() {
        return List.copyOf(announced);
    }

    @Override
    public boolean confirmRut(Rut rut) {
        checkedRuts.add(rut.value());
        if (registryError != null) {
            throw registryError;
        }
        return knownRuts.contains(rut.value());
    }

    @Override
    public void announceEnrollment(StudentId id) {
        if (noticeError != null) {
            throw noticeError;
        }
        announced.add(id);
    }
}
