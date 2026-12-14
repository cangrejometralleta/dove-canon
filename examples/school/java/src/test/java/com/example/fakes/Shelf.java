package com.example.fakes;

import com.example.app.CourseStore;
import com.example.app.StudentStore;
import com.example.school.Course;
import com.example.school.CourseId;
import com.example.school.Errors;
import com.example.school.Page;
import com.example.school.Student;
import com.example.school.StudentId;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

// Shelf Is an in-memory fake implementing both StudentStore and CourseStore for tests.
public final class Shelf implements StudentStore, CourseStore {
    private final Map<Long, Student> students = new LinkedHashMap<>();
    private final Map<Long, Course> courses = new LinkedHashMap<>();
    private long nextStudentId = 1L;
    private long nextCourseId = 1L;
    private RuntimeException nextFailure;

    public void failNextWith(RuntimeException failure) {
        this.nextFailure = failure;
    }

    @Override
    public List<Student> selectStudents(Page page) {
        maybeFail();
        List<Student> ordered = students.values().stream()
                .sorted(Comparator.comparing((Student s) -> s.name().value())
                        .thenComparingLong(s -> s.id().value()))
                .toList();
        return slice(ordered, page);
    }

    @Override
    public Optional<Student> selectStudent(StudentId id) {
        maybeFail();
        return Optional.ofNullable(students.get(id.value()));
    }

    @Override
    public Student insertStudent(Student student) {
        maybeFail();
        if (rutTakenByOther(student.rut().value(), -1L)) {
            throw Errors.RUT_TAKEN;
        }
        long id = nextStudentId++;
        Student stored = new Student(
                new StudentId(id), student.rut(), student.name(), student.age(), student.courseId());
        students.put(id, stored);
        return stored;
    }

    @Override
    public Optional<Student> updateStudent(StudentId id, Student student) {
        maybeFail();
        if (!students.containsKey(id.value())) {
            return Optional.empty();
        }
        if (rutTakenByOther(student.rut().value(), id.value())) {
            throw Errors.RUT_TAKEN;
        }
        Student stored = new Student(id, student.rut(), student.name(), student.age(), student.courseId());
        students.put(id.value(), stored);
        return Optional.of(stored);
    }

    @Override
    public boolean deleteStudent(StudentId id) {
        maybeFail();
        return students.remove(id.value()) != null;
    }

    @Override
    public List<Course> selectCourses(Page page) {
        maybeFail();
        List<Course> ordered = courses.values().stream()
                .sorted(Comparator.comparing((Course c) -> c.code().value())
                        .thenComparingLong(c -> c.id().value()))
                .toList();
        return slice(ordered, page);
    }

    @Override
    public Optional<Course> selectCourse(CourseId id) {
        maybeFail();
        return Optional.ofNullable(courses.get(id.value()));
    }

    @Override
    public Course insertCourse(Course course) {
        maybeFail();
        long id = nextCourseId++;
        Course stored = new Course(new CourseId(id), course.code(), course.name());
        courses.put(id, stored);
        return stored;
    }

    private boolean rutTakenByOther(String rut, long currentId) {
        for (Student existing : students.values()) {
            if (existing.id().value() != currentId && existing.rut().value().equals(rut)) {
                return true;
            }
        }
        return false;
    }

    private static <T> List<T> slice(List<T> items, Page page) {
        if (!page.bounded()) {
            return items;
        }
        if (page.beyondRange() || page.offset() >= items.size()) {
            return List.of();
        }
        int start = (int) page.offset();
        int end = (int) Math.min((long) items.size(), page.offset() + Math.min(page.size(), Integer.MAX_VALUE));
        return items.subList(start, end);
    }

    private void maybeFail() {
        if (nextFailure != null) {
            RuntimeException failure = nextFailure;
            nextFailure = null;
            throw failure;
        }
    }
}
