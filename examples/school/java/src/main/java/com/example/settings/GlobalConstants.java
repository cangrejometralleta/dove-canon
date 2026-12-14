package com.example.settings;

import com.example.school.SchoolRules;

// GlobalConstants Holds immutable domain constants loaded outside the config override chain.
public record GlobalConstants(int minimumAgeYears) {
    public SchoolRules rules() {
        return new SchoolRules(minimumAgeYears);
    }
}
