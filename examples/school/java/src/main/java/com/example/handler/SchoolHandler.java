package com.example.handler;

import com.example.app.CallerReader;
import com.example.app.SchoolService;
import com.example.app.Statuses;
import com.example.app.Validation;
import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Page;
import com.example.school.Student;
import com.example.school.StudentId;
import com.example.transport.Handler;
import com.example.transport.Libretto;
import com.example.transport.Request;
import com.example.transport.Route;
import com.example.wire.CourseBody;
import com.example.wire.StudentBody;
import java.util.List;
import java.util.Objects;

// SchoolHandler Orchestrates the nine HTTP routes as three-beat scripts.
public final class SchoolHandler {
    private final SchoolService service;
    private final CallerReader callers;

    public SchoolHandler(SchoolService service, CallerReader callers) {
        this.service = Objects.requireNonNull(service, "service");
        this.callers = Objects.requireNonNull(callers, "callers");
    }

    public Libretto libretto() {
        return new Libretto(List.of(
                new Route("POST", "/token", Statuses.CREATED, this::issueToken),
                new Route("GET", "/students", Statuses.OK, guarded(this::listStudents)),
                new Route("POST", "/students", Statuses.CREATED, guarded(this::admitStudent)),
                new Route("GET", "/students/{id}", Statuses.OK, guarded(this::showStudent)),
                new Route("PUT", "/students/{id}", Statuses.OK, guarded(this::rewriteStudent)),
                new Route("DELETE", "/students/{id}", Statuses.NO_CONTENT, guarded(this::dropStudent)),
                new Route("GET", "/courses", Statuses.OK, guarded(this::listCourses)),
                new Route("POST", "/courses", Statuses.CREATED, guarded(this::openCourse)),
                new Route("GET", "/courses/{id}", Statuses.OK, guarded(this::showCourse))));
    }

    private Handler guarded(Handler next) {
        return request -> {
            callers.readCaller(request);
            return next.handle(request);
        };
    }

    private Object issueToken(Request request) {
        String token = service.issueToken();
        return Crossings.renderTokenView(token);
    }

    private Object listStudents(Request request) {
        Page page = Validation.readPageRequest(request);
        List<Student> students = service.listStudents(page);
        return Crossings.renderStudentViews(students);
    }

    private Object admitStudent(Request request) {
        StudentBody body = Validation.readStudentBody(request);
        Student saved = service.enrollStudent(
                body.rut(), body.name(), body.age(), new CourseId(body.courseId()));
        return Crossings.renderStudentView(saved);
    }

    private Object showStudent(Request request) {
        StudentId id = new StudentId(Validation.readPathNumber(request, "id"));
        Student student = service.readStudent(id);
        return Crossings.renderStudentView(student);
    }

    private Object rewriteStudent(Request request) {
        StudentId id = new StudentId(Validation.readPathNumber(request, "id"));
        StudentBody body = Validation.readStudentBody(request);
        Student saved = service.rewriteStudent(
                id, body.rut(), body.name(), body.age(), new CourseId(body.courseId()));
        return Crossings.renderStudentView(saved);
    }

    private Object dropStudent(Request request) {
        StudentId id = new StudentId(Validation.readPathNumber(request, "id"));
        service.dropStudent(id);
        return null;
    }

    private Object listCourses(Request request) {
        Page page = Validation.readPageRequest(request);
        List<Course> courses = service.listCourses(page);
        return Crossings.renderCourseViews(courses);
    }

    private Object openCourse(Request request) {
        CourseBody body = Validation.readCourseBody(request);
        Course saved = service.openCourse(body.code(), body.name());
        return Crossings.renderCourseView(saved);
    }

    private Object showCourse(Request request) {
        CourseId id = new CourseId(Validation.readPathNumber(request, "id"));
        Course course = service.readCourse(id);
        return Crossings.renderCourseView(course);
    }
}
