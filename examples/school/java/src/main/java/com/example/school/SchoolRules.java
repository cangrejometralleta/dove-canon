package com.example.school;

// SchoolRules Holds the global business constants injected at composition.
public record SchoolRules(int minimumAgeYears) {
    public SchoolRules {
        if (minimumAgeYears < 1) {
            throw new IllegalArgumentException("minimumAgeYears must be at least 1");
        }
    }
}
