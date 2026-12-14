package com.example.app;

import com.example.school.StudentId;

// EnrollmentNotifier Announces a completed enrollment by student identity only.
public interface EnrollmentNotifier {
    void announceEnrollment(StudentId id);
}
