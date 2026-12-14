package com.example.store;

import com.example.school.Course;
import com.example.school.CourseCode;
import com.example.school.CourseId;
import com.example.school.FullName;
import com.example.school.Rut;
import com.example.school.Student;
import com.example.school.StudentId;

// RowCrossings Maps between business records and ORM storage entities.
final class RowCrossings {
    private RowCrossings() {}

    static Student studentFromRow(StudentRow row) {
        return new Student(
                new StudentId(row.getId()),
                new Rut(row.getRut()),
                new FullName(row.getName()),
                row.getAge(),
                new CourseId(row.getCourseId()));
    }

    static StudentRow studentToRow(Student student) {
        return new StudentRow(
                student.rut().value(),
                student.name().value(),
                student.age(),
                student.courseId().value());
    }

    static void copyStudentOntoRow(Student student, StudentRow row) {
        row.setRut(student.rut().value());
        row.setName(student.name().value());
        row.setAge(student.age());
        row.setCourseId(student.courseId().value());
    }

    static Course courseFromRow(CourseRow row) {
        return new Course(
                new CourseId(row.getId()),
                new CourseCode(row.getCode()),
                new FullName(row.getName()));
    }

    static CourseRow courseToRow(Course course) {
        return new CourseRow(course.code().value(), course.name().value());
    }
}
