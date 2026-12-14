package com.example.school;

import com.example.faults.Fault;

// Errors Declares the fourteen controlled faults beside their reasons once.
public final class Errors {
    public static final Fault NAME_IS_EMPTY = Fault.invalid("name is Empty");
    public static final Fault CODE_IS_EMPTY = Fault.invalid("code is Empty");
    public static final Fault RUT_IS_INVALID = Fault.invalid("rut Fails its Check Digit");
    public static final Fault PAGE_IS_INVALID = Fault.invalid("page or size is not valid");
    public static final Fault BODY_IS_BROKEN = Fault.invalid("body is not valid JSON");
    public static final Fault PATH_IS_BROKEN = Fault.invalid("path Holds no valid Identity");
    public static final Fault TOKEN_IS_INVALID = Fault.unauthorized("token is Invalid or Expired");
    public static final Fault STUDENT_UNKNOWN = Fault.notFound("student not Found");
    public static final Fault COURSE_UNKNOWN = Fault.notFound("course not Found");
    public static final Fault ROUTE_UNKNOWN = Fault.notFound("route not Found");
    public static final Fault RUT_TAKEN = Fault.conflict("rut is already Registered");
    public static final Fault RUT_UNREGISTERED = Fault.unprocessable("rut is not in the Registry");
    public static final Fault REGISTRY_UNAVAILABLE = Fault.unavailable("registry cannot Answer now");

    public static final String INTERNAL_ERROR_REASON = "internal error";

    private Errors() {}

    public static Fault ageTooLow(int minimumAgeYears) {
        return Fault.invalid("age Must be " + minimumAgeYears + " or more");
    }
}
