package com.example.handler;

import com.example.school.Course;
import com.example.school.Student;
import com.example.wire.CourseView;
import com.example.wire.StudentView;
import com.example.wire.TokenView;
import java.util.List;

// Crossings Maps trusted business records into wire views.
public final class Crossings {
    private Crossings() {}

    public static StudentView renderStudentView(Student student) {
        return new StudentView(
                student.id().value(),
                student.rut().value(),
                student.name().value(),
                student.age(),
                student.courseId().value());
    }

    public static List<StudentView> renderStudentViews(List<Student> students) {
        return students.stream().map(Crossings::renderStudentView).toList();
    }

    public static CourseView renderCourseView(Course course) {
        return new CourseView(course.id().value(), course.code().value(), course.name().value());
    }

    public static List<CourseView> renderCourseViews(List<Course> courses) {
        return courses.stream().map(Crossings::renderCourseView).toList();
    }

    public static TokenView renderTokenView(String token) {
        return new TokenView(token);
    }
}
