package com.example.school;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.faults.Fault;
import org.junit.jupiter.api.Test;

// SchoolTest Pins every core business rule without any port or vendor.
class SchoolTest {
    private static final SchoolRules RULES = new SchoolRules(18);

    @Test
    void checkStudentRecordGuardsEachRuleInSpecOrder() {
        Fault emptyName = assertThrows(
                Fault.class,
                () -> Student.checkRecord(StudentId.UNASSIGNED, "bad-rut", "   ", 10, new CourseId(1), RULES));
        assertEquals("name is Empty", emptyName.reason());

        Fault badRut = assertThrows(
                Fault.class,
                () -> Student.checkRecord(StudentId.UNASSIGNED, "11111111-2", "Ada", 10, new CourseId(1), RULES));
        assertEquals("rut Fails its Check Digit", badRut.reason());

        Fault lowAge = assertThrows(
                Fault.class,
                () -> Student.checkRecord(StudentId.UNASSIGNED, "11111111-1", "Ada", 17, new CourseId(1), RULES));
        assertEquals("age Must be 18 or more", lowAge.reason());

        Fault customAge = assertThrows(
                Fault.class,
                () -> Student.checkRecord(
                        StudentId.UNASSIGNED, "11111111-1", "Ada", 20, new CourseId(1), new SchoolRules(21)));
        assertEquals("age Must be 21 or more", customAge.reason());

        Student valid = Student.checkRecord(
                StudentId.UNASSIGNED, "06-K", "  Ada Lovelace  ", 18, new CourseId(5), RULES);
        assertEquals("06-k", valid.rut().value());
        assertEquals("  Ada Lovelace  ", valid.name().value());
        assertEquals(18L, valid.age());
        assertEquals(5L, valid.courseId().value());
    }

    @Test
    void rutLooksValidGuardsEveryCheckDigitAndShapeCase() {
        assertTrue(Rut.looksValid("11111111-1"));
        assertTrue(Rut.looksValid("12345678-5"));
        assertTrue(Rut.looksValid("22222222-2"));
        assertTrue(Rut.looksValid("14-0"));
        assertTrue(Rut.looksValid("6-k"));
        assertTrue(Rut.looksValid("6-K"));
        assertTrue(Rut.looksValid("011111111-1"));

        assertFalse(Rut.looksValid(null));
        assertFalse(Rut.looksValid(""));
        assertFalse(Rut.looksValid("111111111"));
        assertFalse(Rut.looksValid("-1"));
        assertFalse(Rut.looksValid("11111111-"));
        assertFalse(Rut.looksValid("11111111-2"));
        assertFalse(Rut.looksValid("11.111.111-1"));
        assertFalse(Rut.looksValid(" 11111111-1"));
        assertFalse(Rut.looksValid("11111111-1 "));
        assertFalse(Rut.looksValid("11111111-x"));
        assertFalse(Rut.looksValid("11111111-11"));
    }

    @Test
    void checkCourseRecordGuardsEachRuleInSpecOrder() {
        Fault emptyCode = assertThrows(
                Fault.class, () -> Course.checkRecord(CourseId.UNASSIGNED, "  \t ", "   "));
        assertEquals("code is Empty", emptyCode.reason());

        Fault emptyName = assertThrows(
                Fault.class, () -> Course.checkRecord(CourseId.UNASSIGNED, "CS101", "  "));
        assertEquals("name is Empty", emptyName.reason());

        Course valid = Course.checkRecord(CourseId.UNASSIGNED, " CS101 ", " Algorithms ");
        assertEquals(" CS101 ", valid.code().value());
        assertEquals(" Algorithms ", valid.name().value());
    }

    @Test
    void pageGuardsInvalidAndOverflowWindows() {
        assertFalse(Page.all().bounded());
        assertEquals(0L, Page.all().offset());

        Page second = Page.of(2, 10);
        assertTrue(second.bounded());
        assertEquals(20L, second.offset());
        assertFalse(second.beyondRange());

        Page overflow = Page.of(Long.MAX_VALUE, 10);
        assertTrue(overflow.beyondRange());
        assertEquals(Long.MAX_VALUE, overflow.offset());

        assertThrows(Fault.class, () -> Page.of(-1, 10));
        assertThrows(Fault.class, () -> Page.of(0, 0));
    }
}
