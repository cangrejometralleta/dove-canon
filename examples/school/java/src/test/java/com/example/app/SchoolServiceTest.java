package com.example.app;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.example.fakes.FrontDesk;
import com.example.fakes.Shelf;
import com.example.faults.Fault;
import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.school.SchoolRules;
import com.example.school.Student;
import com.example.school.StudentId;
import java.util.ArrayList;
import java.util.List;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

// SchoolServiceTest Proves every use case and ordering rule through fakes with zero DB.
class SchoolServiceTest {
    private Shelf shelf;
    private FrontDesk frontDesk;
    private List<String> loggedMessages;
    private SchoolService service;

    @BeforeEach
    void setUp() {
        shelf = new Shelf();
        frontDesk = new FrontDesk("11111111-1", "12345678-5", "6-k");
        loggedMessages = new ArrayList<>();
        Logger logger = Logger.getAnonymousLogger();
        logger.setUseParentHandlers(false);
        logger.addHandler(new Handler() {
            @Override
            public void publish(LogRecord record) {
                loggedMessages.add(record.getMessage());
            }

            @Override
            public void flush() {}

            @Override
            public void close() {}
        });
        TokenIssuer fakeTokens = new TokenIssuer() {
            @Override
            public String issueToken() {
                return "signed-token";
            }

            @Override
            public String verifyToken(String rawToken) {
                return "student-registry";
            }
        };
        service = new SchoolService(
                new SchoolRules(18), shelf, shelf, frontDesk, frontDesk, fakeTokens, logger);
    }

    @Test
    void theRegistryIsAskedAfterTheFormAndTheCourse() {
        Fault invalidForm = assertThrows(
                Fault.class,
                () -> service.enrollStudent("22222222-2", " ", 15, new CourseId(99)));
        assertEquals(Errors.NAME_IS_EMPTY, invalidForm);
        assertTrue(frontDesk.checkedRuts().isEmpty());

        Fault missingCourse = assertThrows(
                Fault.class,
                () -> service.enrollStudent("22222222-2", "Ada", 20, new CourseId(99)));
        assertEquals(Errors.COURSE_UNKNOWN, missingCourse);
        assertTrue(frontDesk.checkedRuts().isEmpty());

        Course course = service.openCourse("CS101", "Algorithms");
        Fault denied = assertThrows(
                Fault.class,
                () -> service.enrollStudent("22222222-2", "Ada", 20, course.id()));
        assertEquals(Errors.RUT_UNREGISTERED, denied);
        assertEquals(List.of("22222222-2"), frontDesk.checkedRuts());
    }

    @Test
    void enrollStudentRefusesWhatTheRegistryDenies() {
        Course course = service.openCourse("CS101", "Algorithms");
        Fault fault = assertThrows(
                Fault.class,
                () -> service.enrollStudent("22222222-2", "Ada", 22, course.id()));
        assertEquals(Errors.RUT_UNREGISTERED, fault);
        assertTrue(service.listStudents(Page.all()).isEmpty());
        assertTrue(frontDesk.announced().isEmpty());
    }

    @Test
    void enrollStudentNeverTreatsAnUnknownAsAYes() {
        Course course = service.openCourse("CS101", "Algorithms");
        frontDesk.failRegistryWith(Errors.REGISTRY_UNAVAILABLE);

        Fault explicitFault = assertThrows(
                Fault.class,
                () -> service.enrollStudent("11111111-1", "Ada", 22, course.id()));
        assertEquals(Errors.REGISTRY_UNAVAILABLE, explicitFault);

        frontDesk.failRegistryWith(new RuntimeException("registry socket timeout"));
        Fault wrappedFault = assertThrows(
                Fault.class,
                () -> service.enrollStudent("11111111-1", "Ada", 22, course.id()));
        assertEquals(Errors.REGISTRY_UNAVAILABLE, wrappedFault);
        assertTrue(service.listStudents(Page.all()).isEmpty());
    }

    @Test
    void enrollStudentAnnouncesOnceTheStoreKeeps() {
        Course course = service.openCourse("CS101", "Algorithms");
        Student saved = service.enrollStudent("6-K", "Ada", 22, course.id());

        assertEquals(1L, saved.id().value());
        assertEquals("6-k", saved.rut().value());
        assertEquals(List.of(saved.id()), frontDesk.announced());
        assertEquals(List.of("6-k"), frontDesk.checkedRuts());
    }

    @Test
    void enrollStudentKeepsAFailedNoticeInsideTheAnswer() {
        Course course = service.openCourse("CS101", "Algorithms");
        frontDesk.failNoticeWith(new RuntimeException("notice broker down"));

        Student saved = service.enrollStudent("11111111-1", "Ada Lovelace", 22, course.id());
        assertEquals(1L, saved.id().value());
        assertEquals(saved, service.readStudent(saved.id()));
        assertEquals(1, loggedMessages.size());
        assertTrue(loggedMessages.get(0).contains("1"));
        assertFalse(loggedMessages.get(0).contains("11111111-1"));
        assertFalse(loggedMessages.get(0).contains("Ada"));
    }

    @Test
    void saveStudentAsksTheRegistryAndAnnouncesNothing() {
        Course course = service.openCourse("CS101", "Algorithms");
        Student created = service.enrollStudent("11111111-1", "Ada", 22, course.id());
        assertEquals(1, frontDesk.announced().size());

        // Non-existent student with denied RUT answers RUT Unregistered (Order: Form, Course, Registry, Store).
        Fault deniedOnMissing = assertThrows(
                Fault.class,
                () -> service.rewriteStudent(new StudentId(999), "22222222-2", "Grace", 30, course.id()));
        assertEquals(Errors.RUT_UNREGISTERED, deniedOnMissing);

        Fault unknownAtStore = assertThrows(
                Fault.class,
                () -> service.rewriteStudent(new StudentId(999), "12345678-5", "Grace", 30, course.id()));
        assertEquals(Errors.STUDENT_UNKNOWN, unknownAtStore);

        Student updated = service.rewriteStudent(created.id(), "12345678-5", "Grace", 30, course.id());
        assertEquals("Grace", updated.name().value());
        assertEquals("12345678-5", updated.rut().value());
        assertEquals(1, frontDesk.announced().size());
    }

    @Test
    void createCourseReadListAndDropGoThroughThePorts() {
        assertThrows(Fault.class, () -> service.openCourse(" ", "Algorithms"));
        assertThrows(Fault.class, () -> service.openCourse("CS101", " "));

        Course c1 = service.openCourse("CS102", "Systems");
        Course c2 = service.openCourse("CS101", "Algorithms");
        assertEquals(c1, service.readCourse(c1.id()));
        assertEquals(List.of(c2, c1), service.listCourses(Page.all()));
        assertThrows(Fault.class, () -> service.readCourse(new CourseId(0)));

        Student s = service.enrollStudent("11111111-1", "Ada", 22, c1.id());
        assertEquals(s, service.readStudent(s.id()));
        assertEquals(List.of(s), service.listStudents(Page.of(0, 10)));

        service.dropStudent(s.id());
        assertThrows(Fault.class, () -> service.dropStudent(s.id()));
        assertThrows(Fault.class, () -> service.readStudent(s.id()));
    }
}
