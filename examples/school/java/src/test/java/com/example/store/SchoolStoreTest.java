package com.example.store;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.faults.Fault;
import com.example.school.Course;
import com.example.school.CourseCode;
import com.example.school.CourseId;
import com.example.school.Errors;
import com.example.school.FullName;
import com.example.school.Page;
import com.example.school.Rut;
import com.example.school.Student;
import com.example.school.StudentId;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

// SchoolStoreTest Verifies Hibernate ORM persistence, binary ordering, 64-bit paging and unique RUTs.
class SchoolStoreTest {
    @Test
    void persistsOrdersPagesAndReopensCoursesAndStudents(@TempDir Path dir) {
        Path dbBase = dir.resolve("school");
        Course firstCourse;
        Student firstStudent;

        try (SchoolStore store = SchoolStore.openSchoolStore(dbBase)) {
            Course cLower = store.insertCourse(new Course(CourseId.UNASSIGNED, new CourseCode("a100"), new FullName("Alpha")));
            Course cUpper = store.insertCourse(new Course(CourseId.UNASSIGNED, new CourseCode("B100"), new FullName("Beta")));
            Course cDup = store.insertCourse(new Course(CourseId.UNASSIGNED, new CourseCode("B100"), new FullName("Beta 2")));
            firstCourse = cLower;

            // Binary order: 'B' (66) precedes 'a' (97); ties break by id ascending.
            List<Course> courses = store.selectCourses(Page.all());
            assertEquals(List.of(cUpper.id(), cDup.id(), cLower.id()), courses.stream().map(Course::id).toList());
            assertEquals(List.of(cDup.id()), store.selectCourses(Page.of(1, 1)).stream().map(Course::id).toList());
            assertTrue(store.selectCourses(Page.of(Integer.MAX_VALUE, 2)).isEmpty());

            Student sLower = store.insertStudent(
                    new Student(StudentId.UNASSIGNED, Rut.parse("11111111-1"), new FullName("ada"), 20, firstCourse.id()));
            Student sUpper1 = store.insertStudent(
                    new Student(StudentId.UNASSIGNED, Rut.parse("12345678-5"), new FullName("Bruno"), 25, firstCourse.id()));
            Student sUpper2 = store.insertStudent(
                    new Student(StudentId.UNASSIGNED, Rut.parse("22222222-2"), new FullName("Bruno"), 30, firstCourse.id()));
            firstStudent = sLower;

            List<Student> students = store.selectStudents(Page.all());
            assertEquals(List.of(sUpper1.id(), sUpper2.id(), sLower.id()), students.stream().map(Student::id).toList());
            assertEquals(List.of(sUpper2.id()), store.selectStudents(Page.of(1, 1)).stream().map(Student::id).toList());
            assertTrue(store.selectStudents(Page.of(Integer.MAX_VALUE, 2)).isEmpty());
            assertEquals(3, store.selectStudents(Page.of(0, Long.MAX_VALUE)).size());

            // Updating a student keeping their own RUT succeeds.
            Student updated = store.updateStudent(
                            sLower.id(),
                            new Student(sLower.id(), Rut.parse("11111111-1"), new FullName("Ada Updated"), 21, firstCourse.id()))
                    .orElseThrow();
            assertEquals("Ada Updated", updated.name().value());

            // Non-positive or missing ids return empty/false.
            assertTrue(store.selectStudent(StudentId.UNHOLDABLE).isEmpty());
            assertTrue(store.selectCourse(CourseId.UNHOLDABLE).isEmpty());
            assertTrue(store.updateStudent(new StudentId(999), updated).isEmpty());
            assertFalse(store.deleteStudent(new StudentId(999)));
        }

        // Reopen at the same path and confirm rows survived via Hibernate over H2 file storage.
        try (SchoolStore reopened = SchoolStore.openSchoolStore(dbBase)) {
            assertEquals("Ada Updated", reopened.selectStudent(firstStudent.id()).orElseThrow().name().value());
            assertTrue(reopened.deleteStudent(firstStudent.id()));
            assertFalse(reopened.deleteStudent(firstStudent.id()));
        }
    }

    @Test
    void insertStudentRowRefusesADuplicateRut(@TempDir Path dir) {
        try (SchoolStore store = SchoolStore.openSchoolStore(dir.resolve("dup"))) {
            Course course = store.insertCourse(new Course(CourseId.UNASSIGNED, new CourseCode("CS101"), new FullName("Algo")));
            Student first = store.insertStudent(
                    new Student(StudentId.UNASSIGNED, Rut.parse("11111111-1"), new FullName("Ada"), 20, course.id()));
            Student second = store.insertStudent(
                    new Student(StudentId.UNASSIGNED, Rut.parse("12345678-5"), new FullName("Grace"), 22, course.id()));

            Fault duplicateOnInsert = assertThrows(
                    Fault.class,
                    () -> store.insertStudent(new Student(
                            StudentId.UNASSIGNED, Rut.parse("11111111-1"), new FullName("Clone"), 24, course.id())));
            assertEquals(Errors.RUT_TAKEN, duplicateOnInsert);

            Fault duplicateOnUpdate = assertThrows(
                    Fault.class,
                    () -> store.updateStudent(
                            second.id(),
                            new Student(second.id(), first.rut(), new FullName("Grace"), 22, course.id())));
            assertEquals(Errors.RUT_TAKEN, duplicateOnUpdate);
        }
    }

    @Test
    void closedSessionFactoryRaisesUncontrolledErrorNeverAFault(@TempDir Path dir) {
        SchoolStore store = SchoolStore.openSchoolStore(dir.resolve("closed"));
        store.close();

        IllegalStateException error = assertThrows(
                IllegalStateException.class, () -> store.selectStudents(Page.all()));
        assertEquals("store failed", error.getMessage());
    }
}
