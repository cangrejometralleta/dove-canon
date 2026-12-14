package com.example.app;

import com.example.faults.Fault;
import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.school.Rut;
import com.example.school.SchoolRules;
import com.example.school.Student;
import com.example.school.StudentId;
import java.util.List;
import java.util.Objects;
import java.util.logging.Logger;

// SchoolService Joins the ports to carry out every use case in spec order.
public final class SchoolService {
    private final SchoolRules rules;
    private final StudentStore students;
    private final CourseStore courses;
    private final RutRegistry registry;
    private final EnrollmentNotifier notices;
    private final TokenIssuer tokens;
    private final Logger logger;

    public SchoolService(
            SchoolRules rules,
            StudentStore students,
            CourseStore courses,
            RutRegistry registry,
            EnrollmentNotifier notices,
            TokenIssuer tokens,
            Logger logger) {
        this.rules = Objects.requireNonNull(rules, "rules");
        this.students = Objects.requireNonNull(students, "students");
        this.courses = Objects.requireNonNull(courses, "courses");
        this.registry = Objects.requireNonNull(registry, "registry");
        this.notices = Objects.requireNonNull(notices, "notices");
        this.tokens = Objects.requireNonNull(tokens, "tokens");
        this.logger = logger;
    }

    public String issueToken() {
        return tokens.issueToken();
    }

    public List<Student> listStudents(Page page) {
        return students.selectStudents(page);
    }

    public Student readStudent(StudentId id) {
        return students.selectStudent(id).orElseThrow(() -> Errors.STUDENT_UNKNOWN);
    }

    // enrollStudent Checks Form, Course, Registry, Store, then announces safely.
    public Student enrollStudent(String rawRut, String rawName, long age, CourseId courseId) {
        Student candidate = Student.checkRecord(StudentId.UNASSIGNED, rawRut, rawName, age, courseId, rules);
        requireCourseExists(candidate.courseId());
        requireRegisteredRut(candidate.rut());

        Student saved = students.insertStudent(candidate);
        announceSafely(saved.id());
        return saved;
    }

    // rewriteStudent Checks Form, Course, Registry, Store and announces nothing.
    public Student rewriteStudent(StudentId id, String rawRut, String rawName, long age, CourseId courseId) {
        Student candidate = Student.checkRecord(id, rawRut, rawName, age, courseId, rules);
        requireCourseExists(candidate.courseId());
        requireRegisteredRut(candidate.rut());

        return students.updateStudent(id, candidate).orElseThrow(() -> Errors.STUDENT_UNKNOWN);
    }

    public void dropStudent(StudentId id) {
        if (!students.deleteStudent(id)) {
            throw Errors.STUDENT_UNKNOWN;
        }
    }

    public List<Course> listCourses(Page page) {
        return courses.selectCourses(page);
    }

    public Course readCourse(CourseId id) {
        return courses.selectCourse(id).orElseThrow(() -> Errors.COURSE_UNKNOWN);
    }

    public Course openCourse(String rawCode, String rawName) {
        Course candidate = Course.checkRecord(CourseId.UNASSIGNED, rawCode, rawName);
        return courses.insertCourse(candidate);
    }

    private void requireCourseExists(CourseId courseId) {
        if (courses.selectCourse(courseId).isEmpty()) {
            throw Errors.COURSE_UNKNOWN;
        }
    }

    private void requireRegisteredRut(Rut rut) {
        boolean known;
        try {
            known = registry.confirmRut(rut);
        } catch (Fault fault) {
            throw fault;
        } catch (RuntimeException ex) {
            throw Errors.REGISTRY_UNAVAILABLE;
        }
        if (!known) {
            throw Errors.RUT_UNREGISTERED;
        }
    }

    private void announceSafely(StudentId id) {
        try {
            notices.announceEnrollment(id);
        } catch (RuntimeException ex) {
            Telling.reportNoticeFailure(logger, id, ex);
        }
    }
}
