package com.example.faults;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.example.school.Errors;
import org.junit.jupiter.api.Test;

// FaultsTest Verifies fault values and all fourteen declared spec faults.
class FaultsTest {
    @Test
    void faultCarriesItsKindAndDeclaredReason() {
        Fault fault = Fault.of(Kind.CONFLICT, "rut is already Registered");
        assertEquals(Kind.CONFLICT, fault.kind());
        assertEquals("rut is already Registered", fault.reason());
        assertEquals("rut is already Registered", fault.getMessage());

        assertThrows(NullPointerException.class, () -> new Fault(null, "reason"));
        assertThrows(NullPointerException.class, () -> new Fault(Kind.INVALID, null));
    }

    @Test
    void fourteenDeclaredFaultsMatchExactSpecKindsAndReasons() {
        assertFault(Errors.NAME_IS_EMPTY, Kind.INVALID, "name is Empty");
        assertFault(Errors.CODE_IS_EMPTY, Kind.INVALID, "code is Empty");
        assertFault(Errors.RUT_IS_INVALID, Kind.INVALID, "rut Fails its Check Digit");
        assertFault(Errors.ageTooLow(18), Kind.INVALID, "age Must be 18 or more");
        assertFault(Errors.PAGE_IS_INVALID, Kind.INVALID, "page or size is not valid");
        assertFault(Errors.BODY_IS_BROKEN, Kind.INVALID, "body is not valid JSON");
        assertFault(Errors.PATH_IS_BROKEN, Kind.INVALID, "path Holds no valid Identity");
        assertFault(Errors.TOKEN_IS_INVALID, Kind.UNAUTHORIZED, "token is Invalid or Expired");
        assertFault(Errors.STUDENT_UNKNOWN, Kind.NOT_FOUND, "student not Found");
        assertFault(Errors.COURSE_UNKNOWN, Kind.NOT_FOUND, "course not Found");
        assertFault(Errors.ROUTE_UNKNOWN, Kind.NOT_FOUND, "route not Found");
        assertFault(Errors.RUT_TAKEN, Kind.CONFLICT, "rut is already Registered");
        assertFault(Errors.RUT_UNREGISTERED, Kind.UNPROCESSABLE, "rut is not in the Registry");
        assertFault(Errors.REGISTRY_UNAVAILABLE, Kind.UNAVAILABLE, "registry cannot Answer now");
    }

    private static void assertFault(Fault fault, Kind expectedKind, String expectedReason) {
        assertEquals(expectedKind, fault.kind());
        assertEquals(expectedReason, fault.reason());
    }
}
